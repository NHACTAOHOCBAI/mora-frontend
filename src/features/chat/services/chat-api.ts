import { apiClient } from '@/services/api-client';
import type { Message, Citation, ApiResponse } from '../types';

export const AI_CHAT_TIMEOUT_MS = 610_000;

export interface SendSpaceChatPayload {
  requestId?: string;
  spaceId: number;
  question: string;
  history?: Pick<Message, 'sender' | 'text'>[];
  documentIds?: number[];
}

export interface SendGroupMessagePayload {
  spaceId: number;
  text: string;
}

export const getSpaceChatHistory = async (spaceId: number): Promise<Message[]> => {
  const response = await apiClient.get<ApiResponse<Message[]>>(`/chat/space/${spaceId}`);
  return response.data.result;
};

export interface SpaceChatResponse {
  answerFound: boolean;
  answer: string;
  citations: Citation[];
}

export const sendSpaceChatMessage = async (payload: SendSpaceChatPayload): Promise<SpaceChatResponse> => {
  const response = await apiClient.post<ApiResponse<SpaceChatResponse>>('/chat/space', payload, { timeout: AI_CHAT_TIMEOUT_MS });
  return response.data.result;
};

export const sendGroupMessage = async (payload: SendGroupMessagePayload): Promise<Message> => {
  const response = await apiClient.post<ApiResponse<Message>>('/chat/space/message', payload);
  return response.data.result;
};

export const clearSpaceChatHistory = async (spaceId: number): Promise<void> => {
  await apiClient.delete<ApiResponse<void>>(`/chat/space/${spaceId}`);
};
