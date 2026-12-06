import { apiClient } from "@/services/api-client";

export type TraceState = "running" | "done" | "skipped" | "recovered" | "failed" | "branch";
export type TraceRun = {
  requestId: string;
  question: string;
  status: "running" | "completed" | "failed" | "interrupted";
  startedAt: string;
  finishedAt?: string;
};
export type TraceEvent = {
  sequence: number;
  stepId: string;
  instanceId: string;
  parentId?: string;
  state: TraceState;
  target?: string;
  targetInstanceId?: string;
  round?: number;
  taskIndex?: number;
  attempt?: number;
  at: number;
  durationMs?: number;
  data: Record<string, unknown>;
};
export type TraceOverview = { enabled: boolean; canManage: boolean; runs: TraceRun[] };
export type TraceDetail = {
  run: TraceRun;
  events: TraceEvent[];
  completeness?: "complete" | "missing" | "truncated" | "unknown";
};

const path = (spaceId: number) => `/spaces/${spaceId}/ai-traces`;

export async function getTraceOverview(spaceId: number, signal?: AbortSignal) {
  return (await apiClient.get<TraceOverview>(path(spaceId), { signal })).data;
}

export async function getTrace(spaceId: number, requestId: string, signal?: AbortSignal) {
  return (await apiClient.get<TraceDetail>(`${path(spaceId)}/${requestId}`, { signal })).data;
}

export async function setTraceEnabled(spaceId: number, enabled: boolean) {
  return (await apiClient.put(`${path(spaceId)}/settings`, { enabled })).data;
}

export async function confirmTraceReceipt(spaceId: number, requestId: string, via: "websocket" | "history") {
  await apiClient.post(`${path(spaceId)}/${requestId}/receipt`, { via });
}
