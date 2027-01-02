import { apiClient } from "@/services/api-client";
import { formatDate } from "@/lib/date-time";
import { UserPlus, Users, UserMinus, FileCheck2, FileX2, Layers, ClipboardList, Gauge, TriangleAlert } from "lucide-react";

export const icons = {
  PLAN_REQUESTED: [ClipboardList, "text-amber-600"],
  PLAN_APPROVED: [FileCheck2, "text-emerald-600"],
  PLAN_REJECTED: [FileX2, "text-destructive"],
  ADMIN_SPACE_NOTICE: [Users, "text-muted-foreground"],
  ADMIN_DOCUMENT_NOTICE: [FileCheck2, "text-muted-foreground"],
  SPACE_INVITATION: [UserPlus, "text-muted-foreground"],
  SPACE_MEMBER_JOINED: [Users, "text-muted-foreground"],
  SPACE_MEMBER_LEFT: [UserMinus, "text-muted-foreground"],
  SPACE_MEMBER_REMOVED: [UserMinus, "text-muted-foreground"],
  DOCUMENT_READY: [FileCheck2, "text-emerald-600 dark:text-emerald-400"],
  DOCUMENT_FAILED: [FileX2, "text-destructive"],
  FLASHCARD_CREATED: [Layers, "text-muted-foreground"],
  QUIZ_CREATED: [ClipboardList, "text-muted-foreground"],
  AI_QUOTA_WARNING: [Gauge, "text-amber-600 dark:text-amber-400"],
  AI_QUOTA_EXHAUSTED: [TriangleAlert, "text-destructive"],
} as const;

export const categories = {
  ALL: "Tất cả thông báo", SPACE: "Không gian học tập", DOCUMENT: "Tài liệu",
  STUDY: "Bộ ôn tập", QUOTA: "Gói và hạn mức AI",
};

export interface Notice {
  id: number;
  type: keyof typeof icons;
  title: string;
  message: string;
  createdAt: string;
  spaceId?: number;
  spaceName?: string;
  actorName?: string;
  actorAvatarUrl?: string;
  targetId?: number;
  invitationStatus?: string;
  read: boolean;
  available: boolean;
}
export interface NoticePage { items: Notice[]; nextCursor?: string }
export type Change = "read" | "unread" | "delete" | "read-all";

export async function changeNotice({ action, id }: { action: Change; id?: number }) {
  if (action === "delete") {
    await apiClient.delete("/notifications/" + id);
    return;
  }
  const path = action === "read-all" ? action : id + "/" + action;
  return (await apiClient.patch<{ result?: Notice }>("/notifications/" + path)).data.result;
}

export function destination(n: Notice) {
  const base = "/space/" + n.spaceId;
  switch (n.type) {
    case "PLAN_REQUESTED": return "/admin/plan-requests?id=" + n.targetId;
    case "PLAN_APPROVED":
    case "PLAN_REJECTED": return "/plans";
    case "SPACE_INVITATION":
      if (n.invitationStatus === "ACCEPTED" && n.spaceId) return base;
      return n.invitationStatus === "PENDING" ? "/app?invitationId=" + n.targetId : "/app";
    case "SPACE_MEMBER_JOINED":
    case "SPACE_MEMBER_LEFT": return base + "/settings?tab=members";
    case "ADMIN_SPACE_NOTICE":
    case "ADMIN_DOCUMENT_NOTICE":
    case "SPACE_MEMBER_REMOVED": return "/app";
    case "DOCUMENT_READY":
    case "DOCUMENT_FAILED": return base + "?documentId=" + n.targetId;
    case "QUIZ_CREATED":
    case "FLASHCARD_CREATED": return base + "?view=study&studySetId=" + n.targetId;
    default: return "/plans";
  }
}

export function dayGroup(date: Date, now: Date) {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = (day(now) - day(date)) / 86400000;
  return days <= 0 ? "Hôm nay" : days === 1 ? "Hôm qua" : days <= 7 ? "7 ngày qua" : "Trước đó";
}

const relative = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });
export function elapsed(date: Date, now: Date) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), "hour");
  return minutes < 10080 ? relative.format(-Math.floor(minutes / 1440), "day") : formatDate(date);
}
