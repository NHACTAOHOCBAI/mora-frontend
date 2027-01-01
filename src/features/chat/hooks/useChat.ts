import { useQuery, useMutation, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import {
  getSpaceChatHistory,
  sendSpaceChatMessage,
  sendGroupMessage,
  clearSpaceChatHistory,
  type SendSpaceChatPayload,
  type SendGroupMessagePayload,
} from '../services/chat-api';
import type { Message } from '../types';

export const useSpaceChatHistory = (spaceId: number, options?: Pick<UseQueryOptions<Message[]>, 'enabled'>) => {
  return useQuery<Message[]>({
    queryKey: ['chat-history', 'space', spaceId],
    queryFn: () => getSpaceChatHistory(spaceId),
    enabled: !isNaN(spaceId) && spaceId > 0,
    ...options,
  });
};

export const useSendSpaceChatMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SendSpaceChatPayload) => sendSpaceChatMessage(payload),
    onSettled: (_, __, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['billing-entitlement'] });
      return queryClient.invalidateQueries({ queryKey: ['chat-history', 'space', variables.spaceId] });
    },
  });
};

export const useSendGroupMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SendGroupMessagePayload) => sendGroupMessage(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-history', 'space', variables.spaceId] });
    },
  });
};

export const useClearSpaceChatHistory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (spaceId: number) => clearSpaceChatHistory(spaceId),
    onSuccess: (_, spaceId) => {
      queryClient.setQueryData(['chat-history', 'space', spaceId], []);
    },
  });
};
