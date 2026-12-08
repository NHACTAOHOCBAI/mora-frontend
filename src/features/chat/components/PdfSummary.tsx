import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/api-error";
import { getDocumentSummary, refreshDocumentSummary } from "../services/document-api";

export function PdfSummary({ documentId, onSelect, onClose, id }: {
  documentId: number;
  onSelect: (page: number) => void;
  onClose: () => void;
  id: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["document-summary", documentId] as const;
  const summary = useQuery({
    queryKey,
    queryFn: () => getDocumentSummary(documentId),
    staleTime: 60_000,
    refetchInterval: (query) => query.state.data?.status === "PENDING" ? 2500 : false,
  });
  const refresh = useMutation({
    mutationFn: () => refreshDocumentSummary(documentId),
    onSuccess: async (result) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, result);
    },
  });
  const data = summary.data;

  return (
    <aside id={id} aria-label="Tóm tắt PDF"
      className="absolute inset-y-0 left-0 z-10 flex w-[min(22rem,88%)] shrink-0 flex-col border-r border-border bg-card shadow-md @2xl/pdf:relative @2xl/pdf:w-64 @2xl/pdf:shadow-none">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <span className="text-sm font-semibold">Tóm tắt</span>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" className="size-7"
            onClick={() => refresh.mutate()} disabled={refresh.isPending || data?.status === "PENDING"}
            title="Tải lại tóm tắt" aria-label="Tải lại tóm tắt">
            <RotateCw className={refresh.isPending ? "size-4 animate-spin" : "size-4"} aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Đóng tóm tắt">
            <X className="size-4" />
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 select-text overflow-y-auto p-3 text-sm">
        {refresh.isError && <p role="alert" className="text-muted-foreground">{getErrorMessage(refresh.error)}</p>}
        {summary.isError ? (
          <p className="text-muted-foreground">Không thể tải bản tóm tắt.</p>
        ) : (summary.isPending || data?.status === "PENDING") && (
          <p role="status" className="text-muted-foreground">Đang tạo bản tóm tắt…</p>
        )}
        {data?.status === "FAILED" && <p className="text-muted-foreground">Không thể tạo bản tóm tắt cho tài liệu này.</p>}
        {data?.status === "UNAVAILABLE" && <p className="text-muted-foreground">Tài liệu này chưa có bản tóm tắt.</p>}
        {data?.status === "READY" && (
          <>
            <p className="break-words leading-relaxed">{data.overview}</p>
            <ul className="mt-4 list-disc space-y-3 pl-4">
              {data.keyPoints.map((point, index) => (
                <li key={index} className="break-words">
                  <p>{point.text}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {point.pageNumbers.map((page) => (
                      <Button key={page} type="button" variant="secondary" size="sm"
                        className="h-6 px-2 text-xs" onClick={() => onSelect(page)}>
                        Trang {page}
                      </Button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
