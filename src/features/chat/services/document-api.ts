import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '../types';

export interface DocumentResponse {
  id: number;
  name: string;
  storageUrl: string;
  fileSize: number;
  contentType: string;
  status: 'UPLOADING' | 'PARSING' | 'INDEXING' | 'READY' | 'FAILED';
  spaceId: number;
  uploadedById?: number;
  uploadedByName?: string;
  createdAt: string;
}

export interface DocumentOutlineItem {
  title: string;
  pageNumber: number;
  level: number;
}

export interface DocumentOutline {
  status: "PENDING" | "READY" | "UNAVAILABLE" | "FAILED";
  source: "BOOKMARK" | "HEADING" | "AI" | null;
  items: DocumentOutlineItem[];
}

export const getDocumentOutline = async (id: number): Promise<DocumentOutline> => {
  const response = await apiClient.get<ApiResponse<DocumentOutline>>(`/documents/${id}/outline`);
  return response.data.result;
};

export const refreshDocumentOutline = async (id: number): Promise<DocumentOutline> => {
  const response = await apiClient.post<ApiResponse<DocumentOutline>>(`/documents/${id}/outline/refresh`);
  return response.data.result;
};

export interface DocumentSummary {
  status: "PENDING" | "READY" | "UNAVAILABLE" | "FAILED";
  overview: string | null;
  keyPoints: { text: string; pageNumbers: number[] }[];
}

export const getDocumentSummary = async (id: number): Promise<DocumentSummary> => {
  const response = await apiClient.get<ApiResponse<DocumentSummary>>(`/documents/${id}/summary`);
  return response.data.result;
};

export const refreshDocumentSummary = async (id: number): Promise<DocumentSummary> => {
  const response = await apiClient.post<ApiResponse<DocumentSummary>>(`/documents/${id}/summary/refresh`);
  return response.data.result;
};

export const uploadDocument = async (spaceId: number, file: File): Promise<DocumentResponse> => {
  const formData = new FormData();
  formData.append('spaceId', spaceId.toString());
  formData.append('file', file);
  
  const response = await apiClient.post<ApiResponse<DocumentResponse>>('/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.result;
};

export const retryDocument = async (id: number): Promise<void> => {
  await apiClient.post<ApiResponse<void>>(`/documents/${id}/retry`);
};

export const deleteDocument = async (id: number): Promise<void> => {
  await apiClient.delete<ApiResponse<void>>(`/documents/${id}`);
};
