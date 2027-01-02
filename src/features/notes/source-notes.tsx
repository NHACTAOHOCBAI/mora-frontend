import { useContext, useMemo } from "react";
import { ArrowRight, NotebookPen, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { notesApi, type NoteSourceRequest, type SpaceNote } from "./notes-api";
import InlineNote from "./InlineNote";
import { NotePreview } from "./NotePreview";

import { SourceNoteContext } from "./source-note-context";

const keyOf = (source: NoteSourceRequest) => "messageId" in source ? `m${source.messageId}` : `d${source.documentId}/${source.pageNumber}`;

export function useSourceNotes() {
  const spaceId = Number(useParams().spaceId);
  const context = useContext(SourceNoteContext);
  if (!context) throw new Error("Missing note workspace");
  const { opened, setOpened, canLeave } = context;
  const workspace = useQuery({
    queryKey: ["space-notes", spaceId], queryFn: ({ signal }) => notesApi.list(spaceId, signal),
    enabled: spaceId > 0, refetchOnWindowFocus: false,
  });
  const bySource = useMemo(() => {
    const map = new Map<string, SpaceNote>();
    for (const note of workspace.data?.notes ?? []) {
      const source = note.source;
      if (source?.messageId) map.set(keyOf({ messageId: source.messageId }), note);
      if (source?.documentId && source.pageNumber) map.set(keyOf({ documentId: source.documentId, pageNumber: source.pageNumber }), note);
    }
    return map;
  }, [workspace.data]);

  function open(source: NoteSourceRequest, editing: boolean) {
    const key = keyOf(source);
    if (!canLeave()) return;
    setOpened({ source, key, editing, noteId: bySource.get(key)?.id });
  }

  function editButton(source: NoteSourceRequest) {
    return workspace.data?.canWrite && <button type="button" aria-label="Sửa ghi chú" title="Sửa ghi chú"
      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => open(source, true)}>
      <Pencil size={14} />
    </button>;
  }

  function trigger(source: NoteSourceRequest) {
    const key = keyOf(source);
    const note = bySource.get(key);
    if (!note && !workspace.data?.canWrite) return null;
    const selected = opened?.key === key;
    const pdf = "pageNumber" in source;
    if (!pdf && (selected || !note)) return null;
    if (!pdf && note) return <div className="my-1 max-w-2xl rounded-md border-l-2 border-primary/30 bg-muted/40 px-3 py-1.5">
      <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-muted-foreground">Ghi chú nhóm</span></div>
      <NotePreview spaceId={spaceId} note={note} />
    </div>;
    return <button type="button" aria-expanded={selected} aria-label="Ghi chú" title={pdf ? `Ghi chú trang ${source.pageNumber}` : "Thêm ghi chú"}
      className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-medium hover:bg-muted"
      onClick={() => selected ? canLeave() && setOpened(undefined) : open(source, !note)}>
      <NotebookPen size={15} /><span className="hidden @[34rem]/pdf:inline">Ghi chú</span>
    </button>;
  }

  function panel(currentPage?: number) {
    if (!opened?.source) return null;
    const { source, key, noteId, editing } = opened;
    const page = "pageNumber" in source ? source.pageNumber : undefined;
    const next = "documentId" in source && currentPage && currentPage !== page
      ? { documentId: source.documentId, pageNumber: currentPage } : null;
    const note = bySource.get(key);
    const heading = page ? `Ghi chú · Trang ${page}` : "Ghi chú nhóm";
    return <section aria-label={heading} className="grid min-h-0 gap-1.5 overflow-y-auto rounded-md border bg-card px-3 py-2 text-foreground select-text">
      <header className="@container flex h-7 min-w-0 items-center gap-1">
        <h3 className="mr-auto truncate text-xs font-semibold" title={heading}>{heading}</h3>
        {next && (workspace.data?.canWrite || bySource.has(keyOf(next))) && (
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2 text-xs"
            aria-label={`Chuyển sang trang ${next.pageNumber}`}
            onClick={() => open(next, !bySource.has(keyOf(next)))}>
            <span className="hidden @sm:inline">Chuyển sang trang {next.pageNumber}</span>
            <span className="@sm:hidden">Trang {next.pageNumber}</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Button>
        )}
        {!editing && note && editButton(source)}
        <button type="button" className="rounded p-1 hover:bg-muted" aria-label="Đóng ghi chú" onClick={() => canLeave() && setOpened(undefined)}><X size={15} /></button>
      </header>
      {editing ? <InlineNote key={key} spaceId={spaceId} source={source} initialId={noteId}
        onCancel={() => setOpened(undefined)} onSaved={() => setOpened(current => current !== opened ? current : page ? { ...current, editing: false } : undefined)} />
        : note && <NotePreview spaceId={spaceId} note={note} />}
    </section>;
  }
  function messageAction(messageId: number) {
    const source = { messageId };
    const existing = bySource.has(keyOf(source));
    if (!workspace.data?.canWrite && !existing) return undefined;
    return {
      label: !workspace.data?.canWrite ? "Xem ghi chú" : existing ? "Sửa ghi chú" : "Thêm ghi chú",
      run: () => open(source, !!workspace.data?.canWrite),
    };
  }
  return { trigger, panel, messageAction, openedKey: opened?.key, openedDocument: opened?.source && "documentId" in opened.source ? opened.source.documentId : undefined };
}
