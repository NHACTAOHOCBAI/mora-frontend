import { Link } from "react-router-dom";
import { BookOpen, MessageSquare, NotebookPen, PanelLeft, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NoteCountBadge } from "@/features/notes/NoteCountBadge";

type Props = {
  spaceId: number;
  spaceName?: string;
  active: "chat" | "study" | "notes" | "settings";
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
};

export function SpaceHeader({ spaceId, spaceName, active, isSidebarCollapsed, onToggleSidebar }: Props) {
  const base = `/space/${spaceId}`;
  const tabs = [
    { key: "chat", label: "Hỏi đáp", icon: MessageSquare, to: base },
    { key: "study", label: "Ôn tập", icon: BookOpen, to: base + "?view=study" },
    { key: "notes", label: "Ghi chú", icon: NotebookPen, to: base + "/notes" },
  ];
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-b border-border bg-card px-3 md:flex-nowrap md:px-6">
      <div className="flex h-14 min-w-0 flex-1 items-center gap-2 [@media(max-height:400px)]:h-10">
          <Button
            variant="ghost"
            size="icon"
            id="space-documents-toggle"
            aria-label="Đóng/mở tài liệu"
            aria-expanded={!isSidebarCollapsed}
            aria-controls="space-documents-sidebar"
            onClick={onToggleSidebar}
          >
            <PanelLeft className="size-4" />
          </Button>
          <div className="min-w-0 truncate text-sm">
            <Link to="/app" className="text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Không gian học tập</Link>
            <span className="mx-2 text-muted-foreground" aria-hidden="true">/</span>
            <h1 className="inline font-semibold" title={spaceName || "Đang tải..."}>{spaceName || "Đang tải..."}</h1>
          </div>
          <Link to={base + "/settings"} aria-label="Cài đặt không gian học tập" title="Cài đặt không gian học tập"
            className="ml-auto aria-[current=page]:bg-muted aria-[current=page]:text-primary inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <Settings className="size-4" aria-hidden="true" />
          </Link>
      </div>
      <nav aria-label="Không gian học" className="order-3 grid h-11 w-full grid-cols-3 md:order-none md:flex md:w-auto">
        {tabs.map(({ key, label, icon: Icon, to }) => (
          <Link key={key} to={to} aria-current={active === key ? "page" : undefined}
            className="relative inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-sm text-sm font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:text-primary focus-visible:outline-2 focus-visible:outline-ring sm:gap-2 md:px-3 lg:px-4">
            <Icon className="size-4" aria-hidden="true" />
            {label}
            {key === "notes" && <NoteCountBadge spaceId={spaceId} />}
            {active === key && <span aria-hidden="true" className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />}
          </Link>
        ))}
      </nav>
    </div>
  );
}
