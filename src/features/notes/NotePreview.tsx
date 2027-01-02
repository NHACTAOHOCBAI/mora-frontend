import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { notesApi, type SpaceNote } from "./notes-api";

async function excerpt(spaceId: number, noteId: number, signal: AbortSignal) {
  const Y = await import("yjs");
  const doc = new Y.Doc();
  try {
    let cursor = 0;
    for (;;) {
      const page = await notesApi.read(spaceId, noteId, cursor, signal);
      for (const update of page.updates) {
        Y.applyUpdate(doc, Uint8Array.from(atob(update.data), c => c.charCodeAt(0)));
        cursor = update.revision;
      }
      if (!page.hasMore) break;
    }
    function render(node: import("yjs").XmlFragment | import("yjs").XmlElement): ReactNode {
      return node.toArray().map((child, index) => {
        if (child instanceof Y.XmlText) {
          return child.toDelta().map(({ insert, attributes }: {
            insert: string; attributes?: { bold?: unknown; link?: { href?: string } };
          }, offset: number) => {
            if (typeof insert !== "string") return null;
            const content = attributes?.bold ? <strong>{insert}</strong> : insert;
            const href = attributes?.link?.href;
            return <Fragment key={offset}>
              {typeof href === "string" && /^(https?:|mailto:)/i.test(href)
                ? <a href={href} target="_blank" rel="noreferrer" className="text-primary underline">{content}</a>
                : content}
            </Fragment>;
          });
        }
        if (!(child instanceof Y.XmlElement)) return null;
        const content = render(child);
        switch (child.nodeName) {
          case "heading": return Number(child.getAttribute("level")) === 2
            ? <h2 key={index} className="text-lg font-semibold">{content}</h2>
            : <h3 key={index} className="font-semibold">{content}</h3>;
          case "bulletList": return <ul key={index} className="list-disc pl-6">{content}</ul>;
          case "orderedList": return <ol key={index} className="list-decimal pl-6">{content}</ol>;
          case "listItem": return <li key={index}>{content}</li>;
          case "hardBreak": return <br key={index} />;
          default: return <p key={index}>{content}</p>;
        }
      });
    }
    const root = doc.getXmlFragment("default");
    return root.toString().replace(/<[^>]*>/g, "").trim() ? render(root) : "";
  } finally {
    doc.destroy();
  }
}

export function NotePreview({ spaceId, note, full = false }: { spaceId: number; note: SpaceNote; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(full);
  const [long, setLong] = useState(false);
  const [visible, setVisible] = useState(full);
  useEffect(() => {
    if (full) return;
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [full]);
  const preview = useQuery({
    queryKey: ["note-preview", spaceId, note.id, note.updatedAt],
    queryFn: ({ signal }) => excerpt(spaceId, note.id, signal), enabled: visible, structuralSharing: false, staleTime: 0, refetchOnWindowFocus: false, retry: false,
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || expanded) return;
    const observer = new ResizeObserver(() => setLong(element.scrollHeight > element.clientHeight + 1));
    observer.observe(element);
    return () => observer.disconnect();
  }, [preview.data, expanded]);
  return <div className="min-w-0 text-sm">
    <div ref={ref} className={`min-h-px whitespace-pre-wrap break-words ${expanded ? "block" : "line-clamp-2"}`}>
      {preview.isError ? "Chưa tải được ghi chú." : preview.data === "" ? "Chưa có nội dung." : preview.data}
    </div>
    {long && <button type="button" aria-expanded={expanded} className="text-xs font-medium text-primary hover:underline"
      onClick={() => setExpanded(!expanded)}>{expanded ? "Thu gọn" : "Đọc thêm"}</button>}
  </div>;
}
