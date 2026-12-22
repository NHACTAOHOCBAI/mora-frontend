import type { ApiResponse } from "@/features/chat/types";
import { apiClient } from "@/services/api-client";

export interface SpaceNote {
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
  async create(spaceId: number) {
    const response = await apiClient.post<ApiResponse<SpaceNote>>(path(spaceId));
    return response.data.result;
  },
  async read(spaceId: number, noteId: number, after: number, signal: AbortSignal) {
    const response = await apiClient.get<ApiResponse<NoteSnapshot>>(`${path(spaceId)}/${noteId}`, {
      params: { after }, signal, timeout: 10000,
    });
    return response.data.result;
  },
  async rename(spaceId: number, noteId: number, title: string) {
    const response = await apiClient.patch<ApiResponse<SpaceNote>>(`${path(spaceId)}/${noteId}`, { title });
    return response.data.result;
  },
  async remove(spaceId: number, noteId: number) {
    await apiClient.delete(`${path(spaceId)}/${noteId}`);
  },
  async append(spaceId: number, noteId: number, update: NoteChange, signal: AbortSignal) {
    await apiClient.post(`${path(spaceId)}/${noteId}/updates`, update, { signal, timeout: 10000 });
  },
};
