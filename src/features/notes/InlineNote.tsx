import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Y from "yjs";
import { Button } from "@/components/ui/button";
import { AppApiError, getErrorMessage } from "@/lib/api-error";
import { decode, encode, updateId } from "./note-session";
import { notesApi, type NoteChange, type NoteSourceRequest } from "./notes-api";
import { useNoteGuard } from "./source-note-context";

const Editor = lazy(() => import("./NoteEditor").then(module => ({ default: module.RichNoteEditor })));

async function loadDraft(spaceId: number, noteId: number | undefined, signal: AbortSignal) {
  const doc = new Y.Doc();
  let revision = 0;
  let title = "";
  if (noteId) {
    for (;;) {
      const snapshot = await notesApi.read(spaceId, noteId, revision, signal);
      if (!snapshot.canWrite) throw new Error("Bạn chỉ có quyền đọc.");
      title = snapshot.note.title;
      for (const update of snapshot.updates) {
        Y.applyUpdate(doc, decode(update.data));
        revision = update.revision;
      }
      if (!snapshot.hasMore) break;
    }
  }
  return { doc, revision, title, vector: Y.encodeStateVector(doc) };
}

interface Props {
  spaceId: number;
  initialId?: number;
  source?: NoteSourceRequest;
  onSaved: () => void;
  onCancel: () => void;
}

export default function InlineNote(props: Props) {
  const [instance] = useState(updateId);
  const draft = useQuery({
    queryKey: ["note-draft", instance], gcTime: 0, staleTime: Infinity, retry: false,
    queryFn: ({ signal }) => loadDraft(props.spaceId, props.initialId, signal),
  });
  if (draft.isError) return <div role="alert">{getErrorMessage(draft.error)}
    <Button onClick={() => void draft.refetch()}>Thử lại</Button><Button onClick={props.onCancel}>Hủy</Button>
  </div>;
  if (!draft.data) return <p role="status">Đang mở ghi chú…</p>;
  return <Draft {...props} draft={draft.data} />;
}

function Draft({ spaceId, initialId, source, onSaved, onCancel, draft }: Props & {
  draft: Awaited<ReturnType<typeof loadDraft>>;
}) {
  const client = useQueryClient();
  const guardRef = useNoteGuard();
  const [title, setTitle] = useState(draft.title);
  const [text, setText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const change = useRef<NoteChange | undefined>(undefined);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => () => { guardRef.current = "clean"; }, [guardRef]);

  function markDirty() {
    guardRef.current = "dirty";
    setDirty(true);
    change.current = undefined;
  }

  async function save() {
    if (guardRef.current === "saving") return;
    guardRef.current = "saving";
    setSaving(true);
    setError("");
    try {
      change.current ??= {
        updateId: updateId(), revision: draft.revision,
        data: encode(Y.encodeStateAsUpdate(draft.doc, draft.vector)),
        title: source ? undefined : title.trim(),
      };
      if (initialId) await notesApi.append(spaceId, initialId, change.current);
      else if (source) await notesApi.open(spaceId, source, change.current);
      guardRef.current = "clean";
      void client.invalidateQueries({ queryKey: ["space-notes", spaceId] });
      void client.invalidateQueries({ queryKey: ["note-preview", spaceId] });
      onSaved();
    } catch (cause) {
      guardRef.current = "dirty";
      if (cause instanceof AppApiError && cause.status === 409) setConflict(true);
      else setError(getErrorMessage(cause));
      setSaving(false);
    }
  }

  return <div className="flex min-h-0 min-w-0 flex-col gap-2" ref={editor}>
    {!source && <input aria-label="Tiêu đề ghi chú" className="rounded border p-2 font-semibold"
      maxLength={160} disabled={saving} value={title} onChange={event => { markDirty(); setTitle(event.target.value); }} />}
    <Suspense fallback={<p>Đang mở trình soạn…</p>}>
      <Editor doc={draft.doc} canWrite={!saving} compact={!!source} onText={value => { markDirty(); setText(value); }} />
    </Suspense>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {conflict && <div role="alert" className="text-sm">
      <p>Ghi chú đã được thành viên khác cập nhật. Hãy sao chép bản nháp trước khi tải bản mới nhất.</p>
      <Button variant="outline" onClick={async () => {
        try {
          await navigator.clipboard.writeText(editor.current?.querySelector<HTMLElement>(".tiptap")?.innerText ?? text);
          setError("Đã sao chép bản nháp.");
        } catch { setError("Hãy chọn và sao chép nội dung thủ công."); }
      }}>Sao chép bản nháp</Button>
      <Button onClick={() => {
        if (!window.confirm("Bỏ bản nháp và tải ghi chú mới nhất?")) return;
        guardRef.current = "clean";
        void client.invalidateQueries({ queryKey: ["space-notes", spaceId] });
        void client.invalidateQueries({ queryKey: ["note-preview", spaceId] });
        onSaved();
      }}>Tải bản mới nhất</Button>
    </div>}
    <div className="flex justify-end gap-2">
      <Button variant="outline" disabled={saving} onClick={() => { guardRef.current = "clean"; onCancel(); }}>Hủy</Button>
      <Button disabled={saving || conflict || !dirty || (!initialId && !text.trim()) || (!source && !title.trim())}
        onClick={() => void save()}>{saving ? "Đang lưu…" : "Lưu"}</Button>
    </div>
  </div>;
}
