import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/services/api-client";
import { getSession } from "@/features/auth/session";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { DocumentResponse } from "@/features/chat/services/document-api";

export interface Reading {
  favorite: boolean;
  lastReadPage?: number;
  lastOpenedAt?: string;
  pageCount?: number;
}
export interface LibraryDoc extends Reading, Omit<DocumentResponse, "storageUrl" | "contentType"> {
  spaceName: string;
  bookmarkCount: number;
  uploadedByMe: boolean;
}
export interface Mark {
  id: number;
  documentId: number;
  documentName: string;
  spaceId: number;
  spaceName: string;
  pageNumber: number;
  label: string;
  createdAt: string;
}
export interface Page<T> { data: T[]; meta: { pagination: { total: number; page: number; limit: number } } }
export const tabs = { ALL: "Tất cả", FAVORITES: "Yêu thích", BOOKMARKS: "Dấu trang", UPLOADED: "Tôi tải lên" };
export const statuses = { ALL: "Mọi trạng thái", READY: "Sẵn sàng", PROCESSING: "Đang xử lý", FAILED: "Thất bại" };
export const sorts = { NEWEST: "Mới tải lên", RECENTLY_OPENED: "Mở gần đây", NAME: "Tên A–Z", SIZE: "Dung lượng lớn nhất" };
export type Tab = keyof typeof tabs;
export const docPath = (id: number) => "/library/documents/" + id;
export const readerUrl = (space: number, doc: number, page?: number, marks = false) =>
  "/space/" + space + "?documentId=" + doc + (page ? "&page=" + page : "") + (marks ? "&panel=bookmarks" : "");

export async function read<T>(path: string, signal: AbortSignal, params?: object) {
  return (await apiClient.get<{ result: T }>(path, { signal, params })).data.result;
}

// A quick close/reopen must wait for the last write for this account and PDF.
const writes = new Map<string, Promise<void>>();

export function useReading(id: number) {
  const uid = useAuth().user?.id;
  return useQuery({
    queryKey: ["library", uid, "state", id],
    queryFn: async ({ signal }) => {
      await writes.get(uid + ":" + id);
      return read<Reading>(docPath(id) + "/state", signal);
    },
    enabled: !!uid, retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false,
  });
}

export function useFavorite(id: number) {
  const cache = useQueryClient();
  const uid = useAuth().user?.id;
  return useMutation({
    mutationFn: (favorite: boolean) => apiClient.put(docPath(id) + "/favorite", { favorite }),
    onError: () => toast.error("Không thể cập nhật yêu thích."),
    onSettled: () => cache.invalidateQueries({ queryKey: ["library", uid] }),
  });
}

export function useBookmarkChange() {
  const cache = useQueryClient();
  const uid = useAuth().user?.id;
  return useMutation({
    mutationFn: (args: { mark: Mark; remove: true } | { mark?: Mark; documentId: number; pageNumber: number; label: string }) => {
      if ("remove" in args) return apiClient.delete("/library/bookmarks/" + args.mark.id);
      if (args.mark) return apiClient.patch("/library/bookmarks/" + args.mark.id, { label: args.label });
      return apiClient.post(docPath(args.documentId) + "/bookmarks", { pageNumber: args.pageNumber, label: args.label });
    },
    onError: () => toast.error("Không thể cập nhật dấu trang. Hãy kiểm tra quyền truy cập và thử lại."),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["library", uid] }),
  });
}

export function useReadingProgress(id: number, page: number, pageCount: number | null) {
  const cache = useQueryClient();
  const uid = useAuth().user?.id;
  const pending = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!pageCount || !uid || page < 1 || page > pageCount) return;
    const revision = getSession().revision;
    const save = () => {
      if (pending.current !== save || getSession().revision !== revision) return;
      pending.current = null;
      const key = uid + ":" + id;
      const write = async () => {
        if (getSession().revision !== revision) return;
        try {
          await apiClient.put(docPath(id) + "/progress", { page, pageCount }, { timeout: 8000 });
          if (getSession().revision !== revision) return;
          for (const kind of ["docs", "recent"]) {
            void cache.invalidateQueries({ queryKey: ["library", uid, kind] });
          }
        } catch {
          // Avoid interrupting a reading session if saving temporarily fails.
        }
      };
      const earlier = writes.get(key);
      const request = earlier ? earlier.then(write) : write();
      writes.set(key, request);
      void request.finally(() => {
        if (writes.get(key) === request) writes.delete(key);
      });
    };
    pending.current = save;
    const timer = window.setTimeout(save, 2000);
    return () => clearTimeout(timer);
  }, [cache, id, page, pageCount, uid]);

  useEffect(() => {
    const flush = () => pending.current?.();
    const onVisibility = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [id, uid]);
}
