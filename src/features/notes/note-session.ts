import * as Y from "yjs";
import { AppApiError, getErrorMessage } from "@/lib/api-error";
import { notesApi, type NoteChange, type SpaceNote } from "./notes-api";

const remoteOrigin = Symbol("shared-note");
const maxEncodedUpdate = 524288;
const saveDelay = 500;
const maxSaveDelay = 2000;

function encode(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }
  return btoa(binary);
}

function decode(data: string) {
  return Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
}

function updateId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type Phase = "loading" | "saving" | "saved" | "offline" | "error" | "blocked";

interface SessionState {
  note?: SpaceNote;
  canWrite: boolean;
  hasPending: boolean;
  phase: Phase;
  message?: string;
}

export class NoteSession {
  readonly doc = new Y.Doc();
  private view: SessionState = { canWrite: false, hasPending: false, phase: "loading" };
  private listeners = new Set<() => void>();
  private pending = new Map<string, NoteChange>();
  private volatile = new Set<string>();
  private cursor = 0;
  private timer?: number;
  private saveDeadline?: number;
  private readonly unbatched = new Set<string>();
  private sendReady = false;
  private pullRequested = false;
  private readonly sentIds = new Set<string>();
  private poll?: number;
  private controller?: AbortController;
  private busy = false;
  private requested = false;
  private readonly prefix: string;
  private readonly spaceId: number;
  private readonly noteId: number;

  constructor(spaceId: number, noteId: number, userId: number) {
    this.spaceId = spaceId;
    this.noteId = noteId;
    this.prefix = `mora.notes.outbox.${userId}.${spaceId}.${noteId}.`;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  snapshot = () => this.view;

  async rename(title: string) {
    const note = await notesApi.rename(this.spaceId, this.noteId, title);
    this.patch({ note });
    this.refresh();
  }

  start = () => {
    this.controller = new AbortController();
    this.restorePending();
    this.doc.on("update", this.queue);
    window.addEventListener("online", this.retry);
    window.addEventListener("offline", this.markOffline);
    window.addEventListener("beforeunload", this.warnIfVolatile);
    this.poll = window.setInterval(() => {
      if (this.view.phase === "error" || this.view.phase === "offline") this.retry();
      else this.refresh();
    }, 5000);
    this.retry();
    return () => {
      this.controller?.abort();
      this.controller = undefined;
      window.clearTimeout(this.timer);
      this.timer = undefined;
      window.clearInterval(this.poll);
      this.doc.off("update", this.queue);
      window.removeEventListener("online", this.retry);
      window.removeEventListener("offline", this.markOffline);
      window.removeEventListener("beforeunload", this.warnIfVolatile);
    };
  };

  refresh = () => {
    this.pullRequested = true;
    this.run();
  };

  retry = () => {
    if (this.pending.size) this.sendReady = true;
    this.refresh();
  };

  onContentChanged = (revision: number, updateId?: string) => {
    if (revision <= this.cursor || (updateId && this.sentIds.has(updateId))) return;
    this.refresh();
  };

  private run() {
    if (!this.controller) return;
    if (this.busy) {
      this.requested = true;
      return;
    }
    void this.sync(this.controller.signal);
  }

  private scheduleSave() {
    const now = performance.now();
    this.saveDeadline ??= now + maxSaveDelay;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      this.sendReady = true;
      this.run();
    }, Math.min(saveDelay, Math.max(0, this.saveDeadline - now)));
  }

  private patch(value: Partial<SessionState>) {
    this.view = { ...this.view, ...value, hasPending: this.pending.size > 0 };
    this.listeners.forEach((listener) => listener());
  }

  private restorePending() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(this.prefix)) continue;
        const data = localStorage.getItem(key);
        const id = key.slice(this.prefix.length);
        if (data) this.pending.set(id, { updateId: id, data });
      }
    } catch {
      // Pending updates can still be sent during this browser session.
    }
  }

  private queue = (bytes: Uint8Array, origin: unknown) => {
    if (origin === remoteOrigin || !this.view.canWrite) return;
    const change = { updateId: updateId(), data: encode(bytes) };
    this.pending.set(change.updateId, change);
    this.unbatched.add(change.updateId);
    try {
      localStorage.setItem(this.prefix + change.updateId, change.data);
      this.volatile.delete(change.updateId);
    } catch {
      this.volatile.add(change.updateId);
    }
    if (!navigator.onLine) {
      this.markOffline();
      return;
    }
    this.patch({
      phase: "saving",
      message: this.volatile.size ? "Bộ nhớ trình duyệt không đủ để giữ các thay đổi chưa gửi." : undefined,
    });
    this.scheduleSave();
  };

  private acknowledge(id: string) {
    if (!this.pending.delete(id)) return;
    this.unbatched.delete(id);
    this.volatile.delete(id);
    try {
      localStorage.removeItem(this.prefix + id);
    } catch {
      // Replaying an acknowledged ID is safe.
    }
  }

  private prepareBatch() {
    let group: NoteChange[] = [];
    let size = 0;
    const mergeGroup = () => {
      if (group.length > 1) {
        const data = encode(Y.mergeUpdates(group.map((change) => decode(change.data))));
        if (data.length <= maxEncodedUpdate) {
          const id = updateId();
          try {
            // Keep the originals until the replacement is durable.
            localStorage.setItem(this.prefix + id, data);
            this.pending.set(id, { updateId: id, data });
            group.forEach((change) => this.acknowledge(change.updateId));
          } catch {
            // Send the original updates if the outbox cannot store the batch.
          }
        }
      }
      group = [];
      size = 0;
    };
    for (const id of this.unbatched) {
      const change = this.pending.get(id);
      if (!change) continue;
      if (size + change.data.length > maxEncodedUpdate) mergeGroup();
      group.push(change);
      size += change.data.length;
    }
    mergeGroup();
    this.unbatched.clear();
    return [...this.pending.values()];
  }

  private warnIfVolatile = (event: BeforeUnloadEvent) => {
    if (this.volatile.size) event.preventDefault();
  };

  private markOffline = () => {
    if (this.view.phase !== "blocked") {
      this.patch({
        phase: "offline",
        message: this.volatile.size ? "Một số thay đổi chỉ còn trong tab này. Hãy sao chép nội dung trước khi rời trang." : undefined,
      });
    }
  };

  private async pull(signal: AbortSignal) {
    let snapshot;
    do {
      snapshot = await notesApi.read(this.spaceId, this.noteId, this.cursor, signal);
      if (signal.aborted) return;
      for (const update of snapshot.updates) {
        try {
          Y.applyUpdate(this.doc, decode(update.data), remoteOrigin);
        } catch {
          // Keep replaying valid updates even if a contributor sent malformed binary data.
          console.warn("Không thể đọc một bản cập nhật ghi chú.", update.revision);
        }
        this.cursor = update.revision;
        this.acknowledge(update.updateId);
      }
    } while (snapshot.hasMore);

    if (!this.view.note) {
      for (const change of this.pending.values()) {
        try {
          Y.applyUpdate(this.doc, decode(change.data), remoteOrigin);
        } catch {
          this.acknowledge(change.updateId);
        }
      }
    }
    this.patch({ note: snapshot.note, canWrite: snapshot.canWrite });
  }

  private async sync(signal: AbortSignal) {
    this.busy = true;
    try {
      if (this.pullRequested || !this.view.note) {
        this.pullRequested = false;
        await this.pull(signal);
      }
      if (signal.aborted) return;
      if (!this.view.canWrite && this.pending.size) {
        this.patch({ phase: "blocked", message: "Bạn đã mất quyền sửa. Hãy sao chép phần đang soạn nếu cần." });
        return;
      }
      const batch = this.sendReady ? this.prepareBatch() : [];
      if (this.sendReady) {
        this.sendReady = false;
        this.saveDeadline = undefined;
        window.clearTimeout(this.timer);
        this.timer = undefined;
      }
      if (batch.length) this.patch({ phase: "saving" });
      for (const change of batch) {
        if (change.data.length > maxEncodedUpdate) {
          this.patch({ phase: "error", message: "Một thay đổi quá lớn để gửi. Hãy sao chép nội dung để lưu lại." });
          return;
        }
        this.sentIds.add(change.updateId);
        if (this.sentIds.size > 64) {
          const oldest = this.sentIds.values().next();
          if (!oldest.done) this.sentIds.delete(oldest.value);
        }
        await notesApi.append(this.spaceId, this.noteId, change, signal);
        if (signal.aborted) return;
        this.acknowledge(change.updateId);
      }
      this.patch({ phase: this.pending.size ? "saving" : "saved", message: undefined });
    } catch (error) {
      if (signal.aborted) return;
      const status = error instanceof AppApiError ? error.status : undefined;
      if (status === 401 || status === 403 || status === 404) {
        this.patch({ phase: "blocked", canWrite: false, message: getErrorMessage(error) });
      } else if (!status) {
        this.markOffline();
      } else {
        this.patch({ phase: "error", message: getErrorMessage(error) });
      }
    } finally {
      this.busy = false;
      if (this.requested) {
        this.requested = false;
        this.run();
      }
    }
  }
}
