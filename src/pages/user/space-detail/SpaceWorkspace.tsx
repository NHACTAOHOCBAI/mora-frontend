import type { ReactNode } from "react";
import { SpaceHeader } from "./SpaceHeader";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { PdfViewer } from "@/features/chat/components/PdfViewer";
import type { SpaceResponse } from "@/features/chat/types";
import { SpaceSidebar } from "./components/SpaceSidebar";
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
  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-background text-foreground transition-colors duration-200">
      <SpaceHeader spaceId={spaceId} spaceName={space?.name} active={active}
        isSidebarCollapsed={isSidebarCollapsed} onToggleSidebar={() => setIsSidebarCollapsed(value => !value)} />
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
