import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronRight, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/api-error";
import { getDocumentOutline, refreshDocumentOutline, type DocumentOutlineItem } from "../services/document-api";

type OutlineNode = DocumentOutlineItem & { id: number; children: OutlineNode[] };

function buildTree(items: DocumentOutlineItem[]): OutlineNode[] {
  const roots: OutlineNode[] = [];
  const parents: OutlineNode[] = [];
  items.forEach((item, id) => {
    const node = { ...item, id, children: [] };
    while (parents.length && parents[parents.length - 1].level >= item.level) parents.pop();
    (parents[parents.length - 1]?.children ?? roots).push(node);
    parents.push(node);
  });
  return roots;
}

function OutlineList({ nodes, activePage, onSelect }: {
  nodes: OutlineNode[];
  activePage: number;
  onSelect: (page: number) => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  return (
    <ul className="space-y-1">
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;
        const expanded = !collapsed.has(node.id);
        return (
          <li key={node.id}>
            <div className="flex items-start">
              {hasChildren ? (
                <button
                  type="button"
                  aria-label={`Mục con của ${node.title}`}
                  aria-expanded={expanded}
                  className="mt-1 grid size-5 shrink-0 place-items-center rounded hover:bg-muted"
                  onClick={() => setCollapsed((previous) => {
                    const next = new Set(previous);
                    if (next.has(node.id)) next.delete(node.id);
                    else next.add(node.id);
                    return next;
                  })}
                >
                  <ChevronRight className={expanded ? "size-3 rotate-90" : "size-3"} aria-hidden />
                </button>
              ) : (
                <span className="w-5 shrink-0" aria-hidden="true" />
              )}
              <button
                type="button"
                aria-current={activePage === node.pageNumber ? "location" : undefined}
                onClick={() => onSelect(node.pageNumber)}
                className="flex min-w-0 flex-1 items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted aria-[current=location]:bg-primary/10 aria-[current=location]:text-primary"
              >
                <span className="break-words min-w-0">{node.title}</span>
                <span className="shrink-0 text-muted-foreground">{node.pageNumber}</span>
              </button>
            </div>
            {hasChildren && expanded && (
              <div className="mb-2 ml-3 mt-1.5 border-l border-border pl-1">
                <OutlineList nodes={node.children} activePage={activePage} onSelect={onSelect} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function PdfOutline({ documentId, activePage, onSelect, onClose, id }: {
  documentId: number;
  activePage: number;
  onSelect: (page: number) => void;
  onClose: () => void;
  id: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["document-outline", documentId] as const;
  const outline = useQuery({
    queryKey,
    queryFn: () => getDocumentOutline(documentId),
    staleTime: 60_000,
    refetchInterval: (query) => query.state.data?.status === "PENDING" ? 2500 : false,
  });
  const refresh = useMutation({
    mutationFn: () => refreshDocumentOutline(documentId),
    onSuccess: async (result) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, result);
    },
  });
  return (
    <nav id={id} aria-label="Mục lục PDF"
      className="absolute inset-y-0 left-0 z-10 flex w-[min(18rem,88%)] shrink-0 flex-col border-r border-border bg-card shadow-md @2xl/pdf:relative @2xl/pdf:w-56 @2xl/pdf:shadow-none">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <span className="text-sm font-semibold">Mục lục</span>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" className="size-7"
            onClick={() => refresh.mutate()} disabled={refresh.isPending || outline.data?.status === "PENDING"}
            title="Tải lại mục lục" aria-label="Tải lại mục lục">
            <RotateCw className={refresh.isPending ? "size-4 animate-spin" : "size-4"} aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Đóng mục lục">
            <X className="size-4" />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {(outline.isPending || outline.data?.status === "PENDING") && (
          <p role="status" className="p-2 text-xs text-muted-foreground">Đang tạo mục lục…</p>
        )}
        {refresh.isError && <p role="alert" className="p-2 text-xs text-muted-foreground">{getErrorMessage(refresh.error)}</p>}
        {outline.isError && <p className="p-2 text-xs text-muted-foreground">Không thể tải mục lục.</p>}
        {outline.data?.status === "FAILED" && (
          <p className="p-2 text-xs text-muted-foreground">Không thể tạo mục lục cho tài liệu này.</p>
        )}
        {outline.data?.status === "UNAVAILABLE" && (
          <p className="p-2 text-xs text-muted-foreground">Tài liệu này chưa có mục lục.</p>
        )}
        {outline.data?.status === "READY" && (
          <>
            {outline.data.source === "AI" && (
              <p className="px-2 pb-2 text-xs text-muted-foreground">Mục lục do Mora tạo</p>
            )}
            <OutlineList nodes={buildTree(outline.data.items)} activePage={activePage} onSelect={onSelect} />
          </>
        )}
      </div>
    </nav>
  );
}
