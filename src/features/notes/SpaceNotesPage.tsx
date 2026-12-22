import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, MessageSquare, NotebookPen, Plus, Search, Settings, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popconfirm } from "@/components/ui/popconfirm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useSpaceSocket } from "@/features/chat/hooks/useSpaceSocket";
import { getErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { notesApi } from "./notes-api";
import { NoteSession } from "./note-session";

const NoteEditor = lazy(() => import("./NoteEditor").then((module) => ({ default: module.NoteEditor })));

const queryKey = (spaceId: number) => ["space-notes", spaceId];
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const navStyle = "relative inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 lg:px-4";
const phases = {
  loading: "Đang tải ghi chú…",
  saving: null,
  saved: null,
  offline: "Mất kết nối",
  error: "Chưa thể đồng bộ",
  blocked: "Không thể tiếp tục chỉnh sửa",
};

function NoteTitle({ title, onRename }: { title: string; onRename: (title: string) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const rename = useMutation({ mutationFn: onRename });
  const submit = async () => {
    if (saving.current || draft === null) return;
    const nextTitle = draft.trim();
    if (!nextTitle || nextTitle === title) {
      setDraft(null);
      return;
    }
    saving.current = true;
    setError("");
    try {
      await rename.mutateAsync(nextTitle);
      setDraft(null);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      saving.current = false;
    }
  };

  return (
    draft === null ? (
      <h2 className="text-xl font-semibold">
        <button type="button" title="Đổi tên ghi chú" aria-label={`Đổi tên ghi chú: ${title}`}
          className="max-w-full cursor-text rounded-sm text-left break-words hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => { setError(""); setDraft(title); }}>
          {title}
        </button>
      </h2>
    ) : (
      <>
        <Input aria-label="Tiêu đề ghi chú" aria-invalid={!!error} autoFocus maxLength={160}
          className="h-7 px-1 text-xl font-semibold md:text-xl" value={draft} readOnly={rename.isPending}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => { setError(""); setDraft(event.target.value); }}
          onBlur={() => void submit()}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              void submit();
            } else if (event.key === "Escape" && !saving.current) {
              event.preventDefault();
              setDraft(null);
            }
          }}
        />
        {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
      </>
    )
  );
}

function OpenNote({ session, spaceId, noteId, base }: {
  session: NoteSession; spaceId: number; noteId: number; base: string;
}) {
  const view = useSyncExternalStore(session.subscribe, session.snapshot);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const note = view.note;
  const status = view.phase === "saved" && !view.canWrite ? "Chỉ đọc" : phases[view.phase];

  useEffect(() => session.start(), [session]);

  return (
    <section className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-muted/20 px-3 py-4 sm:px-6 lg:px-10" aria-label="Nội dung ghi chú">
      <div className="mx-auto flex h-full max-w-4xl flex-col gap-3">
        <Link to={base} className="inline-flex shrink-0 self-start items-center gap-2 rounded-sm px-1 py-2 text-sm text-muted-foreground hover:text-foreground md:hidden">
          <ArrowLeft className="size-4" aria-hidden="true" /> Về danh sách
        </Link>
        {note && (
          <header className="flex shrink-0 flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {view.canWrite && view.phase !== "blocked" ? (
                <NoteTitle key={note.id} title={note.title} onRename={async (title) => {
                  await session.rename(title);
                  void queryClient.invalidateQueries({ queryKey: queryKey(spaceId) });
                }} />
              ) : <h2 className="break-words text-xl font-semibold">{note.title}</h2>}
              {status && <p role="status" className="mt-1 text-xs text-muted-foreground">{status}</p>}
            </div>
            {view.phase !== "blocked" && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Sao chép liên kết ghi chú" title="Sao chép liên kết" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    toast.success("Đã sao chép liên kết.");
                  } catch {
                    toast.error("Hãy sao chép liên kết từ thanh địa chỉ.");
                  }
                }}><Share2 aria-hidden="true" /></Button>
                {note.canDelete && view.canWrite && (
                  <Popconfirm title="Xóa ghi chú?" description={`“${note.title}” sẽ bị xóa khỏi Space.`}
                    confirmLabel="Xóa ghi chú" onConfirm={async () => {
                      await notesApi.remove(spaceId, noteId);
                      void queryClient.invalidateQueries({ queryKey: queryKey(spaceId) });
                      navigate(base, { replace: true });
                    }}
                    trigger={<Button variant="ghost" size="icon" aria-label="Xóa ghi chú" title="Xóa ghi chú"><Trash2 aria-hidden="true" /></Button>}
                  />
                )}
              </div>
            )}
          </header>
        )}
        {!note && view.phase === "loading" && <p role="status" className="text-sm text-muted-foreground">{phases.loading}</p>}
        {(view.message || view.phase === "offline" || view.phase === "error") && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border bg-card p-3 text-sm">
            <p role="status">{view.message ?? "Mora sẽ đồng bộ lại khi có kết nối."}</p>
            <Button type="button" variant="outline" size="sm" onClick={session.retry}>Thử lại</Button>
          </div>
        )}
        {note && (
          <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Đang mở trình soạn…</p>}>
            <NoteEditor session={session} autofocus={location.state?.createdNoteId === noteId} />
          </Suspense>
        )}
      </div>
    </section>
  );
}

function NotesWorkspace({ spaceId, noteId, userId }: { spaceId: number; noteId?: number; userId: number }) {
  const base = `/space/${spaceId}/notes`;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const session = useMemo(() => noteId ? new NoteSession(spaceId, noteId, userId) : null, [spaceId, noteId, userId]);
  const workspace = useQuery({
    queryKey: queryKey(spaceId), queryFn: ({ signal }) => notesApi.list(spaceId, signal),
    refetchInterval: 8000, retry: false,
  });
  useSpaceSocket({
    spaceId: workspace.data ? spaceId : undefined,
    notesOnly: true,
    onNotesChanged: (event) => {
      if (!event || event.kind !== "content") void queryClient.invalidateQueries({ queryKey: queryKey(spaceId) });
      if (event?.kind === "content") {
        if (event.noteId === noteId) session?.onContentChanged(event.revision, event.updateId ?? undefined);
      } else if (!event || event.noteId === noteId) {
        session?.refresh();
      }
    },
  });

  const create = useMutation({
    mutationFn: () => notesApi.create(spaceId),
    onSuccess: (note) => {
      void queryClient.invalidateQueries({ queryKey: queryKey(spaceId) });
      navigate(`${base}/${note.id}`, { state: { createdNoteId: note.id } });
    },
    onError: (cause) => toast.error(getErrorMessage(cause)),
  });
  const items = workspace.data?.notes.filter((note) => note.title.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi"))) ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 border-b bg-card px-3 md:flex-nowrap md:px-6">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2 text-sm">
          <Link to="/app" className="shrink-0 text-muted-foreground hover:text-foreground">Không gian học tập</Link>
          <span aria-hidden="true">/</span>
          <h1 className="truncate font-semibold">{workspace.data?.spaceName ?? "Ghi chú"}</h1>
        </div>
        <nav aria-label="Không gian học" className="flex h-11 w-full gap-1 overflow-x-auto md:w-auto">
          <Link className={navStyle} to={`/space/${spaceId}`}><MessageSquare className="size-4" aria-hidden="true" />Hỏi đáp</Link>
          <Link className={navStyle} to={`/space/${spaceId}?view=study`}><BookOpen className="size-4" aria-hidden="true" />Ôn tập</Link>
          <Link className={cn(navStyle, "text-primary hover:text-primary")} to={base} aria-current="page">
            <NotebookPen className="size-4" aria-hidden="true" />
            Ghi chú
            <span aria-hidden="true" className="absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-primary motion-safe:transition-transform motion-safe:duration-200 motion-safe:starting:scale-x-0" />
          </Link>
          <Link className={navStyle} to={`/space/${spaceId}/settings`}><Settings className="size-4" aria-hidden="true" />Cài đặt</Link>
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside aria-label="Danh sách ghi chú" className={cn("flex min-h-0 w-full shrink-0 flex-col border-r bg-card md:w-72", noteId && "hidden md:flex")}>
          <div className="space-y-3 border-b p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Ghi chú</h2>
              {workspace.data?.canWrite && !workspace.isError && (
                <Button type="button" size="sm" disabled={create.isPending} onClick={() => create.mutate()}>
                  <Plus aria-hidden="true" />{create.isPending ? "Đang tạo…" : "Tạo ghi chú"}
                </Button>
              )}
            </div>
            {!!workspace.data?.notes.length && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-muted-foreground" aria-hidden="true" />
                <Input type="search" aria-label="Tìm ghi chú theo tiêu đề" placeholder="Tìm ghi chú" className="pl-8"
                  value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
            )}
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {workspace.isPending && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">Đang tải danh sách…</p>}
            {workspace.isError ? (
              <div className="space-y-2 p-2 text-sm">
                <p role="alert">{getErrorMessage(workspace.error)}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void workspace.refetch()}>Thử lại</Button>
              </div>
            ) : (
              <>
                {workspace.data && !items.length && (
                  <p className="px-2 py-3 text-sm text-muted-foreground">{search.trim() ? "Không tìm thấy ghi chú." : "Space chưa có ghi chú nào."}</p>
                )}
                {items.map((note) => (
                  <Link key={note.id} to={`${base}/${note.id}`} aria-current={noteId === note.id ? "page" : undefined}
                    className={cn("block rounded-lg px-2.5 py-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring", noteId === note.id && "bg-primary/10")}>
                    <span className="block truncate text-sm font-medium">{note.title}</span>
                    <time className="text-xs text-muted-foreground" dateTime={note.updatedAt}>{dateFormat.format(new Date(note.updatedAt))}</time>
                  </Link>
                ))}
              </>
            )}
          </div>
        </aside>
        {session && noteId
          ? <OpenNote key={noteId} session={session} spaceId={spaceId} noteId={noteId} base={base} />
          : <div className="hidden flex-1 place-items-center text-sm text-muted-foreground md:grid">Chọn một ghi chú để mở.</div>}
      </div>
    </div>
  );
}

export default function SpaceNotesPage() {
  const { spaceId: rawSpaceId, noteId: rawNoteId } = useParams();
  const { user } = useAuth();
  const spaceId = Number(rawSpaceId);
  const noteId = rawNoteId === undefined ? undefined : Number(rawNoteId);
  if (!Number.isSafeInteger(spaceId) || spaceId <= 0 || (noteId !== undefined && (!Number.isSafeInteger(noteId) || noteId <= 0))) {
    return <p role="alert" className="p-6">Không tìm thấy ghi chú.</p>;
  }
  return user && <NotesWorkspace key={`${user.id}:${spaceId}`} spaceId={spaceId} noteId={noteId} userId={user.id} />;
}
