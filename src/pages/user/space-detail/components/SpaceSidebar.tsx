import { Link } from "react-router-dom";
import { defaultPdfBytes, pdfUsage } from "@/features/billing/pdf-limits";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-mobile";
import React, { useRef, useEffect, useState } from "react";
import { FileText, Info, Upload, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popconfirm } from "@/components/ui/popconfirm";
import type { SpaceSidebarProps } from "../types";
import {
  useUploadDocument,
  useRetryDocument,
  useDeleteDocument,
} from "@/features/chat/hooks/useDocument";
import { toast } from "sonner";
import { AppApiError, getErrorMessage } from "@/lib/api-error";
import { uploadPdfs } from "@/features/chat/upload-pdfs";
import { cn } from "@/lib/utils";

export const SpaceSidebar: React.FC<SpaceSidebarProps> = ({
  space,
  isSpaceLoading,
  isSidebarCollapsed,
  setIsSidebarCollapsed,
  selectedDocumentId,
  onSelectDocument,
  currentUserId,
  isAdmin,
}) => {
  const isDesktop = useIsDesktop();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInProgressRef = useRef(false);
  const [progress, setProgress] = useState<string | null>(null);
  const retryInProgressRef = useRef(false);
  const [retryError, setRetryError] = useState<{ documentId: number; message: string } | null>(null);
  const uploadMutation = useUploadDocument();
  const retryMutation = useRetryDocument();
  const deleteMutation = useDeleteDocument();

  const processingDocsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!space?.documents) return;

    space.documents.forEach((doc) => {
      const isProcessing =
        doc.status === "UPLOADING" ||
        doc.status === "PARSING" ||
        doc.status === "INDEXING";
      const isReady = doc.status === "READY";
      const isFailed = doc.status === "FAILED";

      if (isProcessing) {
        processingDocsRef.current.add(doc.id);
      } else if (isReady && processingDocsRef.current.has(doc.id)) {
        toast.success(`Tài liệu "${doc.name}" đã sẵn sàng`);
        processingDocsRef.current.delete(doc.id);
      } else if (isFailed && processingDocsRef.current.has(doc.id)) {
        toast.error(`Xử lý tài liệu "${doc.name}" thất bại`);
        processingDocsRef.current.delete(doc.id);
      }
    });
  }, [space?.documents]);

  const isOwner = space?.currentUserRole === "OWNER";
  const canUpload = !!space && (isAdmin || isOwner || space.currentUserRole === "EDITOR");

  const count = space?.documents?.length ?? 0;
  const limit = space?.maxDocumentsPerSpace;
  const maxBytes = space?.maxDocumentSizeBytes ?? defaultPdfBytes;
  const { full, warning, percent } = pdfUsage(count, limit);
  const handleFileUpload = async (files: File[]) => {
    if (full || !files.length || !space || !canUpload || uploadInProgressRef.current) return;

    uploadInProgressRef.current = true;
    try {
      const available = limit == null ? Infinity : limit - count;
      const { uploaded, skipped } = await uploadPdfs(files, maxBytes, available, async (file, index, total) => {
        setProgress(`Đang tải ${index}/${total}`);
        try {
          const doc = await uploadMutation.mutateAsync({ spaceId: space.id, file });
          processingDocsRef.current.add(doc.id);
        } catch (error) {
          return { error: getErrorMessage(error), full: error instanceof AppApiError && error.code === 1054 };
        }
      });
      const title = `Đã tải lên ${uploaded}/${files.length} tài liệu`;
      if (skipped.length) {
        const notify = uploaded ? toast.warning : toast.error;
        notify(title, {
          duration: 10000,
          description: <ul className="max-h-40 overflow-y-auto wrap-anywhere">
            {skipped.map((message, index) => <li key={index}>{message}</li>)}
          </ul>,
        });
      } else {
        toast.info(title, { description: "Hệ thống đang xử lý tài liệu." });
      }
    } finally {
      setProgress(null);
      uploadInProgressRef.current = false;
    }
  };

  const retryDocument = async (documentId: number) => {
    if (!space || !canUpload || retryInProgressRef.current) return;
    retryInProgressRef.current = true;
    setRetryError(null);
    try {
      await retryMutation.mutateAsync({ id: documentId, spaceId: space.id });
    } catch (error) {
      setRetryError({ documentId, message: getErrorMessage(error) });
    } finally {
      retryInProgressRef.current = false;
    }
  };

  const deleteDocument = async (docId: number) => {
    if (!space) return;
    await deleteMutation.mutateAsync({ id: docId, spaceId: space.id });
    toast.success("Xóa tài liệu thành công");
    if (selectedDocumentId === docId) {
      onSelectDocument(null);
    }
  };

  const content = (
    <div className="flex h-full min-h-0 w-full flex-col bg-card">
    <div className="flex items-center justify-between px-4 py-5">
      <h2 className="text-sm font-medium">
        Tài liệu{" "}
        <span className="ml-2 text-muted-foreground">
          {count}{limit != null && `/${limit}`}
        </span>
      </h2>
    </div>
    <div className="px-3 space-y-2" onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        void handleFileUpload(Array.from(event.dataTransfer.files));
      }}>
      {limit != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className={cn("h-full rounded-full bg-primary", warning && "bg-amber-500", full && "bg-destructive")}
            style={{ width: `${percent}%` }} />
        </div>
      )}
      {warning && limit != null && (
        <div role="status" className="text-xs leading-relaxed text-muted-foreground">
          {!full ? `Còn chỗ cho ${limit - count} PDF.` : <>
            {count > limit ? "Đã vượt hạn mức PDF. Tài liệu cũ vẫn được giữ." : "Đã đạt hạn mức PDF."}{" "}
            {isOwner && !isAdmin ? <>
              Xóa bớt tài liệu để tải thêm.{" "}
              {limit < 20 && <Link to="/plans" className="font-medium text-primary underline">Nâng cấp gói</Link>}
            </> : "Liên hệ chủ Space để giải phóng chỗ."}
          </>}
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        multiple
        className="hidden"
        disabled={!canUpload || full || !!progress}
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void handleFileUpload(files);
        }}
      />
      {canUpload && (
        <Button
          variant="outline"
          className="w-full bg-muted/50"
          disabled={full || !!progress}
          aria-live="polite"
          onClick={() => fileInputRef.current?.click()}
        >
          {progress ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Upload className="size-4" />
          )}
          {progress ?? "Tải PDF lên"}
        </Button>
      )}
      <p className="text-xs text-muted-foreground mt-2 px-1">
        PDF · tối đa {maxBytes / 1048576} MB/tệp
      </p>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto p-3 mt-3 space-y-2">
      {isSpaceLoading ? (
        <Loader2 className="size-5 animate-spin mx-auto" />
      ) : !space?.documents?.length ? (
        <p className="text-xs text-muted-foreground p-3">
          Chưa có tài liệu. Tải PDF lên để bắt đầu.
        </p>
      ) : (
        space.documents.map((doc) => {
          const failed = doc.status === "FAILED";
          const canRetry = canUpload && !!doc.storageUrl?.trim() && doc.contentType?.toLowerCase() === "application/pdf";
          const processing = !failed && doc.status !== "READY";
          return (
            <div
              key={doc.id}
              className={`flex items-start gap-2 p-2 rounded-lg ${selectedDocumentId === doc.id ? "bg-primary/10" : "hover:bg-muted/60"}`}
            >
              <div className="min-w-0 flex-1">
                <button
                  className="flex w-full min-w-0 items-start gap-3 text-left rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                  disabled={failed}
                  onClick={() => {
                    if (doc.status === "READY") {
                      onSelectDocument(
                        selectedDocumentId === doc.id ? null : doc,
                      );
                      if (!isDesktop) setIsSidebarCollapsed(true);
                    } else
                      toast.info("Tài liệu đang xử lý, vui lòng đợi");
                  }}
                >
                  <span className="flex size-8 shrink-0 self-start items-center justify-center rounded-lg bg-primary/5 text-primary">
                    {processing ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <FileText className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0 text-sm">
                    <span className="line-clamp-2 break-words">
                      {doc.name}
                    </span>
                    {!failed && (
                      <span className="mt-1 block wrap-anywhere text-xs text-muted-foreground">
                        {processing ? "Đang xử lý..." : doc.uploadedByName}
                      </span>
                    )}
                  </span>
                </button>
                {failed && (
                  <div className="pl-11">
                    <div className="flex flex-wrap items-center gap-x-1 text-xs">
                      <span className="text-muted-foreground">Lỗi xử lý</span>
                      <Tooltip>
                        <TooltipTrigger
                          aria-label={`Hướng dẫn xử lý lỗi PDF: ${doc.name}`}
                          render={<Button variant="ghost" size="icon" className="size-6 text-muted-foreground" />}
                        >
                          <Info className="size-3.5" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-60">
                          {canRetry
                            ? "Mora sẽ xử lý lại tệp PDF gốc. Nếu vẫn lỗi, hãy kiểm tra tệp."
                            : canUpload
                              ? "Tệp gốc không khả dụng để xử lý lại. Hãy dùng nút Tải PDF lên để gửi tệp từ thiết bị."
                              : "Nhờ chủ Space hoặc người có quyền chỉnh sửa kiểm tra PDF."}
                        </TooltipContent>
                      </Tooltip>
                      {canRetry && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-1.5 text-xs text-primary"
                          disabled={retryMutation.isPending}
                          aria-label={`Xử lý lại PDF: ${doc.name}`}
                          onClick={() => void retryDocument(doc.id)}
                        >
                          {retryMutation.isPending && retryMutation.variables?.id === doc.id ? "Đang gửi…" : "Xử lý lại"}
                        </Button>
                      )}
                    </div>
                    {canRetry && retryError?.documentId === doc.id && (
                      <p role="alert" className="wrap-anywhere text-xs text-destructive">
                        Chưa thể xử lý lại. {retryError.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
              {(isAdmin || isOwner || doc.uploadedById === currentUserId) && (
                <Popconfirm
                  title="Xóa tài liệu?"
                  description={`“${doc.name}” sẽ bị xóa vĩnh viễn.`}
                  confirmLabel="Xóa tài liệu"
                  pending={deleteMutation.isPending}
                  onConfirm={() => deleteDocument(doc.id)}
                  trigger={<Button variant="ghost" size="icon" className="size-7 shrink-0 text-muted-foreground hover:text-destructive" title="Xóa tài liệu" disabled={processing || deleteMutation.isPending} onClick={(event) => event.stopPropagation()}><Trash2 className="size-3.5" /></Button>}
                />
              )}
            </div>
          );
        })
      )}
    </div>
    </div>
  );

  return isDesktop ? (
    <aside
      id="space-documents-sidebar"
      aria-label="Danh sách tài liệu"
      aria-hidden={isSidebarCollapsed}
      inert={isSidebarCollapsed}
      className={cn(
        "shrink-0 overflow-hidden transition-[width] duration-300 motion-reduce:transition-none",
        isSidebarCollapsed ? "w-0" : "w-[280px] border-r",
      )}
    >
      <div className="h-full w-[280px]">{content}</div>
    </aside>
  ) : (
    <Sheet open={!isSidebarCollapsed} onOpenChange={(open) => setIsSidebarCollapsed(!open)}>
      <SheetContent
        id="space-documents-sidebar"
        side="left"
        className="gap-0"
        finalFocus={() => document.getElementById("space-documents-toggle")}
      >
        <SheetTitle className="sr-only">Danh sách tài liệu</SheetTitle>
        {content}
      </SheetContent>
    </Sheet>
  );
};
