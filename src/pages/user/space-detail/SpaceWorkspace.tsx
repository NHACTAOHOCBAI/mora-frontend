import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookOpen, MessageSquare, NotebookPen, PanelLeft, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { PdfViewer } from "@/features/chat/components/PdfViewer";
import type { SpaceResponse } from "@/features/chat/types";
import { SpaceSidebar } from "./components/SpaceSidebar";
import { NoteCountBadge } from "@/features/notes/NoteCountBadge";
import type { useSpacePanels } from "./useSpacePanels";

type Props = {
  spaceId: number;
  space?: SpaceResponse;
  isSpaceLoading: boolean;
  active: "chat" | "study" | "notes";
  panels: ReturnType<typeof useSpacePanels>;
  children: ReactNode;
};

export function SpaceWorkspace({ spaceId, space, isSpaceLoading, active, panels, children }: Props) {
  const { user: currentUser } = useAuth();
  const { isSidebarCollapsed, setIsSidebarCollapsed, selectedDocument, setSelectedDocument,
    citationPage, setCitationPage, showBookmarks, setShowBookmarks } = panels;
  const base = `/space/${spaceId}`;
  const tabs = [
    { key: "chat", label: "Hỏi đáp", icon: MessageSquare, to: base },
    { key: "study", label: "Ôn tập", icon: BookOpen, to: base + "?view=study" },
    { key: "notes", label: "Ghi chú", icon: NotebookPen, to: base + "/notes" },
    { key: "settings", label: "Cài đặt", icon: Settings, to: base + "/settings" },
  ];
  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-background text-foreground transition-colors duration-200">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-b border-border bg-card px-3 md:flex-nowrap md:px-6">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2 [@media(max-height:400px)]:h-10">
            <Button
              variant="ghost"
              size="icon"
              id="space-documents-toggle"
              aria-label="Đóng/mở tài liệu"
              aria-expanded={!isSidebarCollapsed}
              aria-controls="space-documents-sidebar"
              onClick={() => setIsSidebarCollapsed((v) => !v)}
            >
              <PanelLeft className="size-4" />
            </Button>
            <div className="min-w-0 truncate text-sm">
              <Link to="/app" className="text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Không gian học tập</Link>
              <span className="mx-2 text-muted-foreground" aria-hidden="true">/</span>
              <h1 className="inline font-semibold" title={space?.name || "Đang tải..."}>{space?.name || "Đang tải..."}</h1>
            </div>
        </div>
        <nav aria-label="Không gian học" className="order-3 flex h-11 w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {tabs.map(({ key, label, icon: Icon, to }) => (
            <Link key={key} to={to} aria-current={active === key ? "page" : undefined}
              className="relative inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-3 text-sm font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:text-primary focus-visible:outline-2 focus-visible:outline-ring lg:px-4">
              <Icon className="size-4" aria-hidden="true" />
              {label}
              {key === "notes" && <NoteCountBadge spaceId={spaceId} />}
              {active === key && <span aria-hidden="true" className="absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-primary" />}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex flex-1 min-h-0 relative">
        {/* 1. Left Sidebar */}
        <SpaceSidebar
          key={spaceId}
          isAdmin={currentUser?.role === "ROLE_ADMIN"}
          space={space}
          isSpaceLoading={isSpaceLoading}
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
          selectedDocumentId={selectedDocument?.id || null}
          onSelectDocument={doc => { setShowBookmarks(false); setCitationPage(0); setSelectedDocument(doc); }}
          currentUserId={currentUser?.id}
        />

        <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden bg-muted/50 p-2 sm:p-3 lg:p-5 gap-3 xl:gap-5">
          <section
            className={`flex-1 min-w-0 min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card max-w-[1200px] mx-auto @container ${selectedDocument ? "hidden lg:flex" : "flex"}`}
          >
            {children}
          </section>

          {selectedDocument && (
            <section className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between gap-3 p-3 border-b border-border">
                <span className="min-w-0 truncate text-sm">
                  {selectedDocument.name}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Đóng PDF và quay lại"
                  onClick={() => setSelectedDocument(null)}
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="flex-1 min-h-0">
                <PdfViewer
                  key={selectedDocument.id}
                  documentId={selectedDocument.id}
                  url={selectedDocument.storageUrl}
                  showBookmarks={showBookmarks}
                  currentPage={citationPage}
                  onPageChange={setCitationPage}
                />
              </div>
            </section>
          )}
        </div>
      </div>

    </div>
  );
}
