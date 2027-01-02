import { useEffect } from "react";
import { Client } from "@stomp/stompjs";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/services/api-client";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { changeNotice, type NoticePage } from "./notifications";

export function useNotificationSocket() {
  const { user, token } = useAuth();
  const uid = user?.id;
  const cache = useQueryClient();
  useEffect(() => {
    if (!uid || !token) return;
    let active = true;
    const refresh = (dashboard = true) => {
      if (!active) return;
      void cache.invalidateQueries({ queryKey: ["notifications", uid] });
      if (dashboard) {
        void cache.invalidateQueries({ queryKey: ["dashboard"] });
        void cache.invalidateQueries({ queryKey: ["library", uid] });
        void cache.invalidateQueries({ queryKey: ["spaces"] });
      }
    };
    const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
    const base = configuredApiUrl.replace(/\/api\/?$/, "");
    const socketBaseUrl = base.startsWith("/") ? window.location.origin : base;
    const ws = new Client({
      brokerURL: socketBaseUrl.replace(/^http/, "ws") + "/ws",
      connectHeaders: { Authorization: "Bearer " + token },
      reconnectDelay: 4000,
      onConnect() {
        if (!active) return;
        ws.subscribe("/user/queue/notifications", frame => {
          const { event } = JSON.parse(frame.body);
          if (event === "PLAN_UPDATED") {
            for (const key of ["admin-upgrades", "billing-entitlement", "upgrade-history", "space", "currentUser"])
              void cache.invalidateQueries({ queryKey: [key] });
          }
          refresh(event === "PLAN_UPDATED" || event === "NOTIFICATION_CREATED" || event === "NOTIFICATION_UPDATED");
        });
        refresh();
      },
    });
    ws.activate();
    const timer = window.setInterval(() => {
      if (!ws.connected && !document.hidden) refresh();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
      void ws.deactivate();
      cache.removeQueries({ queryKey: ["notifications", uid] });
    };
  }, [uid, token, cache]);
}

export function useUnreadCount() {
  const uid = useAuth().user?.id;
  return useQuery({
    queryKey: ["notifications", uid, "count"],
    enabled: !!uid,
    queryFn: async ({ signal }) =>
      (await apiClient.get<{ result: number }>("/notifications/unread-count", { signal })).data.result,
  });
}

export function useNotifications(unreadOnly: boolean, category: string, compact: boolean) {
  const uid = useAuth().user?.id;
  const size = compact ? 8 : 20;
  return useInfiniteQuery({
    queryKey: ["notifications", uid, "list", unreadOnly, category, size],
    initialPageParam: undefined as string | undefined,
    enabled: !!uid,
    queryFn: async ({ pageParam, signal }) =>
      (await apiClient.get<{ result: NoticePage }>("/notifications", {
        params: { unreadOnly, category, size, cursor: pageParam }, signal,
      })).data.result,
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
}

type Pages = InfiniteData<NoticePage>;
export function useNotificationActions() {
  const uid = useAuth().user?.id;
  const cache = useQueryClient();
  const root = ["notifications", uid];
  const countKey = [...root, "count"];
  return useMutation({
    mutationFn: changeNotice,
    onMutate: async ({ id, action }) => {
      await cache.cancelQueries({ queryKey: root });
      const previous = cache.getQueriesData<Pages>({ queryKey: [...root, "list"] });
      const count = cache.getQueryData<number>(countKey);
      const all = action === "read-all";
      const read = action !== "unread";
      let delta = 0;
      for (const [key, data] of previous) {
        if (!data) continue;
        cache.setQueryData<Pages>(key, {
          ...data,
          pages: data.pages.map(page => ({
            ...page,
            items: page.items.flatMap(n => {
              if (!all && id !== n.id) return [n];
              if (read !== n.read) delta = read ? -1 : 1;
              if (action === "delete" || (key[3] && read)) return [];
              return [{ ...n, read }];
            }),
          })),
        });
      }
      if (count !== undefined) cache.setQueryData(countKey, all ? 0 : Math.max(0, count + delta));
      return { previous, count };
    },
    onSuccess: (_, { action }) => {
      if (action === "delete") toast.success("Đã xóa thông báo.");
    },
    onError: (_error, _variables, context) => {
      if (cache.getQueryState(countKey)) {
        for (const [key, value] of context?.previous ?? []) cache.setQueryData(key, value);
        cache.setQueryData(countKey, context?.count);
      }
      toast.error("Không thể cập nhật thông báo. Vui lòng thử lại.");
    },
    onSettled: () => { void cache.invalidateQueries({ queryKey: root }); },
  });
}
