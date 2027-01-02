import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadDocument, retryDocument, deleteDocument } from '../services/document-api';

export const useUploadDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ spaceId, file }: { spaceId: number; file: File }) =>
      uploadDocument(spaceId, file),
    onSettled: (_, __, variables) => {
      queryClient.invalidateQueries({ queryKey: ['space', variables.spaceId] });
      queryClient.invalidateQueries({ queryKey: ['spaces'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
};

export const useRetryDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; spaceId: number }) => retryDocument(id),
    onSettled: (_, __, { spaceId }) => queryClient.invalidateQueries({ queryKey: ['space', spaceId] }),
  });
};

export const useDeleteDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; spaceId: number }) => deleteDocument(id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['space', variables.spaceId] });
      queryClient.invalidateQueries({ queryKey: ['spaces'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
};
