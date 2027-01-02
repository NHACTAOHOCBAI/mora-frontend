import type { PlanTier } from './services/billing-api';

export const planName: Record<PlanTier, string> = { FREE: 'Free', PRO: 'Pro', TEAM: 'Team' };
export const defaultPdfBytes = 15 * 1024 * 1024;
export function pdfCount(space: { documentCount?: number; maxDocumentsPerSpace?: number | null }) {
  const limit = space.maxDocumentsPerSpace;
  const count = space.documentCount ?? 0;
  return limit == null ? String(count) : `${count}/${limit}`;
}

export function pdfUsage(count: number, limit?: number | null) {
  return {
    full: limit != null && count >= limit,
    warning: limit != null && count >= limit * 0.8,
    percent: limit ? Math.min(100, count / limit * 100) : 0,
  };
}
