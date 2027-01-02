import type { ApiResponse } from "@/features/chat/types";
import { apiClient } from "@/services/api-client";

export type NoteSourceRequest = { messageId: number } | { documentId: number; pageNumber: number };

export interface NoteSource {
  messageId: number | null;
  documentId: number | null;
  pageNumber: number | null;
  label: string | null;
  available: boolean;
}

export interface SpaceNote {
  source: NoteSource | null;
  id: number;
  title: string;
  updatedAt: string;
  canDelete: boolean;
}

interface NotesWorkspace {
  spaceName: string;
  canWrite: boolean;
  notes: SpaceNote[];
}

export interface NoteChange {
  revision: number;
  title?: string;
  updateId: string;
  data: string;
}

interface NoteSnapshot {
  note: SpaceNote;
  canWrite: boolean;
  updates: (NoteChange & { revision: number })[];
  hasMore: boolean;
}

const path = (spaceId: number) => `/spaces/${spaceId}/notes`;

export const notesApi = {
  async list(spaceId: number, signal?: AbortSignal) {
    const response = await apiClient.get<ApiResponse<NotesWorkspace>>(path(spaceId), { signal });
    return response.data.result;
  },
  async open(spaceId: number, source: NoteSourceRequest, initialUpdate: NoteChange) {
    const response = await apiClient.post<ApiResponse<SpaceNote>>(path(spaceId), { ...source, initialUpdate });
    return response.data.result;
  },
  async read(spaceId: number, noteId: number, after: number, signal: AbortSignal) {
    const response = await apiClient.get<ApiResponse<NoteSnapshot>>(`${path(spaceId)}/${noteId}`, {
      params: { after }, signal, timeout: 10000,
    });
    return response.data.result;
  },
  async remove(spaceId: number, noteId: number) {
    await apiClient.delete(`${path(spaceId)}/${noteId}`);
  },
  async append(spaceId: number, noteId: number, update: NoteChange) {
    await apiClient.post(`${path(spaceId)}/${noteId}/updates`, update, { timeout: 10000 });
  },
};
