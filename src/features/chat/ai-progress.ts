import type { AiProgressEvent, PendingAiChat } from "./types";

export function applyAiProgress(
  previous: Record<string, PendingAiChat>,
  event: AiProgressEvent,
  expiresAt: number,
): Record<string, PendingAiChat> {
  const current = previous[event.requestId];
  if (current?.stage === "completed" || current?.stage === "failed") return previous;
  if (current && current.sequence >= event.sequence) {
    // A delayed start can still supply the preview without rolling the stage back.
    if (!event.question || current.question) return previous;
    return { ...previous, [event.requestId]: { ...current, question: event.question, fullName: event.fullName } };
  }
  return {
    ...previous,
    [event.requestId]: { ...current, ...event, expiresAt: current?.expiresAt ?? expiresAt },
  };
}
