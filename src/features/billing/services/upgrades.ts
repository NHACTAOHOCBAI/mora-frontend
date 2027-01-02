import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { formatDateTime } from '@/lib/date-time';
import type { PlanTier } from './billing-api';

export const labels = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', CANCELLED: 'Đã hủy' };
export type Status = keyof typeof labels;
export interface Upgrade {
  id: number; userId: number; name: string; email: string;
  currentPlan: PlanTier; requestedPlan: PlanTier; status: Status;
  createdAt: string; reviewedBy?: string; reviewedAt?: string;
  rejectionReason?: string; cancelledAt?: string;
}
type Results = { items: Upgrade[]; total: number };
const own = '/billing/upgrade-requests';
const admin = '/admin/plan-requests';
async function get<T>(path: string, params?: object): Promise<T> {
  return (await apiClient.get<{ result: T }>(path, { params })).data.result;
}
export const upgrades = {
  submit: (plan: PlanTier) => apiClient.post(own, { plan }),
  cancel: (id: number) => apiClient.delete(own + '/' + id),
  mine: () => get<Results>(own),
  list: (params: object) => get<Results>(admin, params),
  detail: (id: number) => get<Upgrade>(admin + '/' + id),
  review: ({ id, reason }: { id: number; reason?: string }) =>
    reason === undefined ? apiClient.post(admin + '/' + id + '/approve') :
      apiClient.post(admin + '/' + id + '/reject', { reason }),
};
export function useUpgradeStats() {
  return useQuery({ queryKey: ['admin-upgrades', 'stats'], queryFn: () => get<Record<Status, number>>(admin + '/stats'), refetchInterval: 15000 });
}
export const dateTime = (date: string) => formatDateTime(date, { dateStyle: 'short', timeStyle: 'medium' });
