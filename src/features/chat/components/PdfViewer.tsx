import { createPortal } from "react-dom";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useSourceNotes } from "@/features/notes/source-notes";
import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Loader2,
  Maximize2,
  Bookmark, Ellipsis, X,
  ListTree,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PdfOutline } from './PdfOutline';
import { PdfSummary } from './PdfSummary';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';


import { BookmarkPanel, FavoriteButton } from "@/features/library/ReadingTools";
import { useReading, useReadingProgress } from "@/features/library/library";
import { AppApiError } from "@/lib/api-error";
import { useAuth } from "@/features/auth/hooks/useAuth";

// Set up PDF worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;


interface PdfViewerProps {
  name: string;
  onClose: () => void;
  showBookmarks?: boolean;
  documentId: number;
  url: string;
  currentPage: number;
  onPageChange?: (page: number) => void;
}

export function PdfViewer(props: PdfViewerProps) {
  const state = useReading(props.documentId);
  const { user } = useAuth();
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const unavailable = state.error instanceof AppApiError && [403, 404].includes(state.error.status ?? 0) && user?.role !== "ROLE_ADMIN";
  return <div className="flex h-full min-h-0 flex-col">
    <header className="flex h-12 shrink-0 items-center gap-1 border-b px-3">
      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={props.name}>{props.name}</span>
      <div ref={setActions} className="flex shrink-0 items-center" />
      <Button variant="ghost" size="icon" aria-label="Đóng PDF và quay lại" onClick={props.onClose}><X /></Button>
    </header>
    {unavailable ? <p className="p-5 text-sm text-muted-foreground">Tài liệu đã bị xóa hoặc bạn không còn quyền xem.</p>
      : state.isPending || !actions ? <div className="grid flex-1 place-items-center"><Loader2 className="size-5 animate-spin" /></div>
      : <Reader {...props} actions={actions} favorite={state.data?.favorite} resume={state.data?.lastReadPage ?? 1} />}
  </div>;
}

function Reader({ documentId, url, currentPage: requested, onPageChange, favorite, resume, showBookmarks, actions }:
  PdfViewerProps & { favorite?: boolean; resume: number; actions: HTMLDivElement }) {
  const [bookmarksOpen, setBookmarksOpen] = useState(!!showBookmarks);
  const sourceNotes = useSourceNotes();
  const [activePage, setActivePage] = useState<number>(1);
  const [initialPage] = useState(resume);
  const currentPage = requested || initialPage;
  const [panel, setPanel] = useState<"outline" | "summary" | null>(null);
  const outlineOpen = panel === "outline";
  const summaryOpen = panel === "summary";
  const outlineId = useId();
  const summaryId = useId();
  const [numPages, setNumPages] = useState<number | null>(null);

  useReadingProgress(documentId, activePage, favorite === undefined ? null : numPages);
  const [inputPage, setInputPage] = useState<string>('1');
  const [zoomLevel, setZoomLevel] = useState<number>(1.0); // 1.0 = 100% (Fit width)
  const [rotation, setRotation] = useState<number>(0);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReportedPageRef = useRef<number>(currentPage);
  const initialLayoutRef = useRef<ResizeObserver | null>(null);

  const releaseInitialPage = useCallback(() => {
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    isProgrammaticScrollRef.current = false;
    initialLayoutRef.current?.disconnect();
    initialLayoutRef.current = null;
  }, []);

  // Theo dõi kích thước container để tự động Fit-to-Width hoàn hảo
  useEffect(() => {
    if (!containerRef.current) return;

    const updateWidth = () => {
      if (containerRef.current) {
        const newWidth = containerRef.current.clientWidth;
        setContainerWidth(newWidth);
      }
    };

    updateWidth();

    const resizeObserver = new ResizeObserver(() => {
      updateWidth();
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Cuộn mượt đến trang cụ thể (không có hiệu ứng sáng nhấp nháy)
  const scrollToPage = useCallback((targetPage: number, instant = false) => {
    if (!numPages || targetPage < 1 || targetPage > numPages) return;

    const pageElement = pageRefs.current[targetPage];
    if (pageElement && containerRef.current) {
      isProgrammaticScrollRef.current = true;
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);

      const container = containerRef.current;
      container.scrollTo({
        top: container.scrollTop + pageElement.getBoundingClientRect().top - container.getBoundingClientRect().top,
        behavior: instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });

      setActivePage(targetPage);
      setInputPage(targetPage.toString());

      // Đặt timeout để giải phóng cờ programmatic scroll sau khi cuộn xong
      scrollTimeoutRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 700);
    }
  }, [numPages]);

  // Lắng nghe khi props currentPage thay đổi từ bên ngoài (Citation click)
  useEffect(() => {
    if (currentPage && currentPage > 0) {
      if (currentPage !== lastReportedPageRef.current) {
        releaseInitialPage();
        scrollToPage(currentPage);
      }
      lastReportedPageRef.current = currentPage;
    }
  }, [currentPage, scrollToPage, releaseInitialPage]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    const initialPage = Math.min(Math.max(currentPage, 1), numPages);
    lastReportedPageRef.current = initialPage;
    setActivePage(initialPage);
    setInputPage(initialPage.toString());
  };

  useEffect(() => {
    if (!numPages || !containerWidth) return;
    // PDF pages replace placeholders of a different height as they load.
    const target = Math.min(Math.max(lastReportedPageRef.current, 1), numPages);
    scrollToPage(target, true);
    if (target === 1) return;

    const observer = new ResizeObserver(() => {
      if (initialLayoutRef.current === observer) scrollToPage(target, true);
    });
    initialLayoutRef.current = observer;
    for (let page = 1; page <= target; page++) {
      const wrapper = pageRefs.current[page];
      if (wrapper) observer.observe(wrapper);
    }
    return releaseInitialPage;
  }, [containerWidth, numPages, scrollToPage, releaseInitialPage]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !numPages) return;

    let frame = 0;
    const updatePage = () => {
      frame = 0;
      if (initialLayoutRef.current || isProgrammaticScrollRef.current) return;

      // Dùng một mốc cố định để các slide cùng hiện trên màn hình không tranh nhau.
      const marker = container.getBoundingClientRect().top + container.clientHeight / 4;
      const current = lastReportedPageRef.current;
      const maxScroll = container.scrollHeight - container.clientHeight;
      if (maxScroll <= 1) return;

      let page = 1;
      if (container.scrollTop >= maxScroll - 1) {
        page = numPages;
      } else if (container.scrollTop > 1) {
        // Giữ trang hiện tại khi con lăn dao động nhẹ quanh ranh giới hai trang.
        const bounds = pageRefs.current[current]?.getBoundingClientRect();
        if (bounds && bounds.top <= marker + 10 && bounds.bottom >= marker - 10) return;

        let end = numPages;
        while (page < end) {
          const mid = Math.floor((page + end + 1) / 2);
          const element = pageRefs.current[mid];
          if (!element) return;
          if (element.getBoundingClientRect().top <= marker) page = mid;
          else end = mid - 1;
        }
      }

      if (page === current) return;
      lastReportedPageRef.current = page;
      setActivePage(page);
      setInputPage(String(page));
      onPageChange?.(page);
    };

    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(updatePage);
    };
    container.addEventListener('scroll', scheduleUpdate, { passive: true });
    return () => {
      container.removeEventListener('scroll', scheduleUpdate);
      cancelAnimationFrame(frame);
    };
  }, [numPages, onPageChange]);

  useEffect(() => () => {
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (numPages && newPage >= 1 && newPage <= numPages) {
      releaseInitialPage();
      lastReportedPageRef.current = newPage;
      scrollToPage(newPage);
      onPageChange?.(newPage);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const page = parseInt(inputPage, 10);
      if (!isNaN(page) && numPages && page >= 1 && page <= numPages) {
        handlePageChange(page);
      } else {
        setInputPage(activePage.toString());
      }
    }
  };

  const handleInputBlur = () => {
    const page = parseInt(inputPage, 10);
    if (!isNaN(page) && numPages && page >= 1 && page <= numPages) {
      handlePageChange(page);
    } else {
      setInputPage(activePage.toString());
    }
  };

  const handleZoom = (factor: number) => {
    setZoomLevel((prev) => Math.max(0.5, Math.min(2.5, +(prev + factor).toFixed(2))));
  };

  const handleFitWidth = () => {
    setZoomLevel(1.0);
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  // Chiều rộng cơ sở của khung hiển thị
  const basePageWidth = containerWidth > 0 ? containerWidth : undefined;

  const selectReferencedPage = (page: number) => {
    if (numPages && page >= 1 && page <= numPages) {
      handlePageChange(page);
      if (!window.matchMedia("(min-width: 768px)").matches) setPanel(null);
    }
  };

  return (
    <div className="@container/pdf relative flex h-full min-h-0 flex-col overflow-hidden border-l border-border bg-card select-none">
      {createPortal(<>
        {favorite !== undefined && <FavoriteButton id={documentId} favorite={favorite} />}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Tùy chọn tài liệu" render={<Button variant="ghost" size="icon" />}>
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {favorite !== undefined && <DropdownMenuItem disabled={!numPages} onClick={() => setBookmarksOpen(true)}>
              <Bookmark /> Dấu trang
            </DropdownMenuItem>}
            <DropdownMenuItem onClick={handleFitWidth}><Maximize2 /> Vừa chiều rộng</DropdownMenuItem>
            <DropdownMenuItem onClick={handleRotate}><RotateCw /> Xoay trang 90°</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>, actions)}
      {favorite !== undefined && !!numPages && <BookmarkPanel id={documentId} page={activePage}
        open={bookmarksOpen} setOpen={setBookmarksOpen} jump={selectReferencedPage} />}
      <div role="group" aria-label="Công cụ đọc PDF"
        className="z-10 flex h-11 shrink-0 items-center justify-between overflow-x-auto border-b bg-card @[21rem]/pdf:px-1 @sm/pdf:px-3">
        <div className="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Mục lục" title="Mục lục"
            className="h-7 gap-1 px-1 text-xs aria-expanded:bg-muted"
            aria-expanded={outlineOpen}
            aria-controls={outlineOpen ? outlineId : undefined}
            onClick={() => setPanel(outlineOpen ? null : "outline")}
          >
            <ListTree className="size-4" aria-hidden />
            <span className="hidden @[34rem]/pdf:inline">Mục lục</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Tóm tắt" title="Tóm tắt"
            className="h-7 gap-1 px-1 text-xs aria-expanded:bg-muted"
            aria-expanded={summaryOpen}
            aria-controls={summaryOpen ? summaryId : undefined}
            onClick={() => setPanel(summaryOpen ? null : "summary")}
          >
            <FileText className="size-4" aria-hidden />
            <span className="hidden @[34rem]/pdf:inline">Tóm tắt</span>
          </Button>
        </div>
        <div className="flex shrink-0 items-center tabular-nums">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handlePageChange(activePage - 1)}
            disabled={activePage <= 1}
            className="cursor-pointer h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 p-0"
            title="Trang trước"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>

          <div className="flex items-center gap-1 type-meta text-muted-foreground">

            <Input
              type="text"
              value={inputPage}
              onChange={(e) => setInputPage(e.target.value)}
              onKeyDown={handleInputKeyDown}
              onBlur={handleInputBlur}
              className="w-9 h-6 text-center text-xs font-medium px-0 py-0 bg-muted/40 border-border/60 text-foreground focus-visible:ring-1 focus-visible:ring-primary rounded-xs shadow-none"
              title="Nhập số trang và nhấn Enter"
            />
            <span className="min-w-[4ch] whitespace-nowrap text-muted-foreground/80">/ {numPages || '?'}</span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => handlePageChange(activePage + 1)}
            disabled={numPages ? activePage >= numPages : true}
            className="cursor-pointer h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 p-0"
            title="Trang tiếp theo"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
          <div className="hidden h-4 w-px bg-border @[21rem]/pdf:mx-1 @[21rem]/pdf:block @sm/pdf:mx-3" />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleZoom(-0.15)}
            disabled={zoomLevel <= 0.5}
            className="cursor-pointer h-7 w-6 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </Button>

          <button
            onClick={handleFitWidth}
            className="text-xs font-mono font-medium w-10 py-0.5 text-center hover:bg-muted rounded cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
            title="Nhấn để vừa chiều rộng (100%)"
          >
            {Math.round(zoomLevel * 100)}%
          </button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleZoom(0.15)}
            disabled={zoomLevel >= 2.5}
            className="cursor-pointer h-7 w-6 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
            title="Phóng to"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </Button>

        </div>
        <div className="flex w-8 shrink-0 justify-end @[34rem]/pdf:w-24">
          {!!numPages && sourceNotes.trigger({ documentId, pageNumber: activePage })}
        </div>
      </div>

      {sourceNotes.openedDocument === documentId && (
        <div className="max-h-[40%] shrink-0 overflow-y-auto border-b px-2 py-1">{sourceNotes.panel(activePage)}</div>
      )}

      {/* PDF Document Container */}
      <div className="relative flex min-h-0 flex-1">
        {outlineOpen && (
          <PdfOutline
            id={outlineId}
            documentId={documentId}
            activePage={activePage}
            onClose={() => setPanel(null)}
            onSelect={selectReferencedPage}
          />
        )}
        {summaryOpen && (
          <PdfSummary
            id={summaryId}
            documentId={documentId}
            onClose={() => setPanel(null)}
            onSelect={selectReferencedPage}
          />
        )}
      <div
        ref={containerRef}
        onWheel={releaseInitialPage}
        onPointerDown={releaseInitialPage}
        onKeyDown={releaseInitialPage}
        className="flex min-h-0 min-w-0 flex-1 flex-col divide-y divide-border/50 overflow-x-auto overflow-y-auto bg-background p-0 scroll-smooth [&_.react-pdf__Page]:!max-w-none [&_.react-pdf__Page__canvas]:!max-w-none [&_.react-pdf__Page__canvas]:!mx-auto"
      >
        <Document
          file={url}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={
            <div className="flex flex-col items-center justify-center gap-3 mt-28">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <span className="text-xs text-muted-foreground font-medium">
                Đang tải tài liệu PDF...
              </span>
            </div>
          }
          error={
            <div className="mx-auto max-w-sm text-center mt-24 p-6 bg-card border border-destructive/30 rounded-xl shadow-sm">
              <p className="text-sm font-semibold text-destructive">Không thể hiển thị tài liệu PDF</p>
              <p className="text-xs text-muted-foreground mt-1">
                Vui lòng kiểm tra lại đường dẫn tài liệu hoặc thử tải lại trang.
              </p>
            </div>
          }
        >
          {numPages &&
            Array.from({ length: numPages }, (_, index) => {
              const pageNum = index + 1;

              return (
                <div
                  key={`page-wrapper-${pageNum}`}
                  id={`pdf-page-${pageNum}`}
                  data-page-number={pageNum}
                  ref={(el) => {
                    pageRefs.current[pageNum] = el;
                  }}
                  className="flex min-w-full w-max justify-center bg-white"
                >
                  <Page
                    pageNumber={pageNum}
                    width={basePageWidth}
                    scale={zoomLevel}
                    rotate={rotation}
                    loading={
                      <div
                        className="flex flex-col items-center justify-center bg-white text-muted-foreground"
                        style={{
                          width: basePageWidth ? `${Math.round(basePageWidth * zoomLevel)}px` : '100%',
                          height: basePageWidth
                            ? `${Math.round(basePageWidth * zoomLevel * 0.75)}px`
                            : '450px',
                        }}
                      >
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground mb-2" />
                        <span className="text-xs font-mono text-muted-foreground">Đang tải trang {pageNum}...</span>
                      </div>
                    }
                    renderTextLayer={true}
                    renderAnnotationLayer={true}
                    className="bg-white block mx-auto"
                  />
                </div>
              );
            })}
        </Document>
      </div>

      </div>
    </div>
  );
};




