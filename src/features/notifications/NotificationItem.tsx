import { useNavigate } from "react-router-dom";
import { Ellipsis, Folder, Loader2, Mail, MailOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRespondToMemberInvitation } from "@/features/chat/hooks/useSpace";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn, toAlias } from "@/lib/utils";
import { formatDateTime, formatTime } from "@/lib/date-time";
import { dayGroup, destination, elapsed, icons, type Notice } from "./notifications";
import { useNotificationActions } from "./useNotifications";

type Props = { n: Notice; now: Date; close?: () => void };

function compactSummary(n: Notice) {
  if (!n.available) return;
  switch (n.type) {
    case "SPACE_MEMBER_JOINED":
    case "SPACE_MEMBER_LEFT":
    case "PLAN_REQUESTED":
      return { title: n.message.replace(/\.$/, "") };
    case "PLAN_APPROVED":
    case "PLAN_REJECTED": {
      const plan = n.message.match(/^Yêu cầu nâng lên (.+?) đã /)?.[1];
      if (!plan) return;
      return n.type === "PLAN_APPROVED"
        ? { title: `Đã duyệt nâng lên ${plan}`, detail: "Gói mới đã có hiệu lực" }
        : { title: `Đã từ chối nâng lên ${plan}`, detail: "Xem lý do trong lịch sử yêu cầu" };
    }
  }
}

export function NotificationItem({ n, now, close }: Props) {
  const [Icon, color] = icons[n.type];
  const date = new Date(n.createdAt);
  const compact = !!close;
  const summary = compact ? compactSummary(n) : undefined;
  const change = useNotificationActions();
  const invitation = useRespondToMemberInvitation();
  const navigate = useNavigate();
  const pending = change.isPending || invitation.isPending;
  const accepted = n.invitationStatus === "ACCEPTED" && !!n.spaceId;
  const timestamp = <time dateTime={n.createdAt} title={formatDateTime(date, { dateStyle: "short", timeStyle: "medium" })}
    className="type-meta shrink-0 text-muted-foreground">{dayGroup(date, now) === "Hôm qua"
      ? formatTime(date)
      : elapsed(date, now)}</time>;

  function open() {
    // An optimistic update can unmount the row while filtering unread items.
    void change.mutateAsync({ action: "read", id: n.id }).then(fresh => {
      if (!fresh?.available || (accepted && !fresh.spaceId)) {
        toast.info("Nội dung đã bị xóa hoặc bạn không còn quyền xem.");
        return;
      }
      close?.();
      navigate(destination(fresh));
    }, () => undefined);
  }

  function respond(action: "accept" | "decline") {
    if (!n.targetId) return;
    invitation.mutate({ id: n.targetId, action }, {
      onSuccess: () => toast.success(action === "accept" ? "Đã tham gia Space" : "Đã từ chối lời mời"),
      onError: () => toast.error("Không thể xử lý lời mời. Vui lòng kiểm tra lại."),
    });
  }

  return (
    <article className={cn("group/notice relative flex items-start gap-1 transition-colors hover:bg-muted/60 motion-reduce:transition-none",
      compact ? "px-4 py-3 focus-within:bg-muted/60" : "p-4 sm:px-5", !compact && !n.read && "bg-primary/[0.035]")}>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={open} disabled={pending}
          className="flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-ring">
          {n.actorName && n.available ? (
            <Avatar className="size-9">
              {n.actorAvatarUrl && <AvatarImage src={n.actorAvatarUrl} alt="" />}
              <AvatarFallback className="text-xs font-medium">{toAlias(n.actorName)}</AvatarFallback>
            </Avatar>
          ) : (
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-muted", n.available ? color : "text-muted-foreground")}>
              <Icon className="size-[18px]" aria-hidden />
            </span>
          )}
          <span className="min-w-0 flex-1 space-y-1">
            <span className="flex items-center gap-2">
              <span className={cn("type-body min-w-0 flex-1 wrap-anywhere", n.read ? "font-medium" : "font-semibold", !n.available && "text-muted-foreground")}>
                {summary?.title ?? n.title}
              </span>
              {!compact && <span className="hidden sm:inline">{timestamp}</span>}
              {!n.read && <span className="size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Chưa đọc</span></span>}
            </span>
            {!summary && <span className={cn("type-body block wrap-anywhere text-muted-foreground", compact && "line-clamp-2")}>
              {accepted ? "Đã tham gia" : n.message}
            </span>}
            <span className={cn("type-meta flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground",
              !compact && !n.spaceName && "sm:hidden")}>
              {summary?.detail && <span>{summary.detail}</span>}
              {n.spaceName && <span className="inline-flex min-w-0 items-center gap-1">
                <Folder className="size-3.5 shrink-0" /><span className="truncate">{n.spaceName}</span>
              </span>}
              <span className={compact ? "inline-flex shrink-0 items-center gap-2" : "sm:hidden"}>
                {compact && (n.spaceName || summary?.detail) && <span aria-hidden>·</span>}
                {timestamp}
              </span>
            </span>
          </span>
        </button>
        {n.invitationStatus === "PENDING" && <div className="mt-2 ml-12 flex flex-wrap gap-2 max-[360px]:ml-0">
          <Button size="sm" className="max-md:min-h-11" disabled={pending} onClick={() => respond("accept")}>Chấp nhận</Button>
          <Button size="sm" className="max-md:min-h-11" variant="outline" disabled={pending} onClick={() => respond("decline")}>Từ chối</Button>
        </div>}
        {accepted && <Button variant="link" size="sm" className="ml-12 px-0 max-md:min-h-11" disabled={pending} onClick={open}>Mở Space</Button>}
      </div>
      {!compact && <DropdownMenu>
        <DropdownMenuTrigger disabled={pending} aria-label={"Tùy chọn " + n.title}
          render={<Button variant="ghost" size="icon" className={cn("-mt-1.5 -mr-1 max-md:size-11",
            !pending && "md:[@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/notice:opacity-100 group-focus-within/notice:opacity-100 aria-expanded:opacity-100")} />}>
          {pending ? <Loader2 className="animate-spin" /> : <Ellipsis />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="max-md:min-h-11" onClick={() => change.mutate({ id: n.id, action: n.read ? "unread" : "read" })}>
            {n.read ? <Mail /> : <MailOpen />}{n.read ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}
          </DropdownMenuItem>
          <DropdownMenuItem className="text-destructive max-md:min-h-11" onClick={() => change.mutate({ id: n.id, action: "delete" })}>
            <Trash2 /> Xóa thông báo
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>}
    </article>
  );
}
