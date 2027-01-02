import { useRef, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { NotificationCenter } from "./NotificationCenter";
import { useNotificationSocket, useUnreadCount } from "./useNotifications";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const mobile = useIsMobile();
  useNotificationSocket();
  const count = useUnreadCount().data ?? 0;
  const button = (
    <Button variant="ghost" size="icon" className="relative cursor-pointer max-md:size-11"
      aria-label={"Thông báo, " + count + " chưa đọc"}>
      <Bell className="size-5" />
      {!open && count > 0 && (
        <span key={count} aria-live="polite"
          className="absolute top-0.5 right-0 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-card motion-safe:animate-in motion-safe:zoom-in md:-top-1 md:-right-1">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Button>
  );
  const content = open && <NotificationCenter close={() => setOpen(false)} />;
  if (mobile) return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={button} />
      <SheetContent side="bottom" showCloseButton={false}
        overlayClassName="z-60 bg-black/40 supports-backdrop-filter:backdrop-blur-none"
        className="z-60 max-h-[85dvh] gap-0 overflow-hidden rounded-t-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <SheetTitle className="sr-only">Thông báo</SheetTitle>
        {content}
      </SheetContent>
    </Sheet>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip disabled={open}>
        <TooltipTrigger render={<PopoverTrigger render={button} />} />
        <TooltipContent>Thông báo</TooltipContent>
      </Tooltip>
      <PopoverContent ref={panel} tabIndex={-1} initialFocus={panel} aria-label="Thông báo" align="end" side="bottom"
        className="flex max-h-[min(540px,calc(100dvh-6rem))] w-[400px] flex-col overflow-hidden rounded-2xl border-border p-0 shadow-md">
        {content}
      </PopoverContent>
    </Popover>
  );
}
