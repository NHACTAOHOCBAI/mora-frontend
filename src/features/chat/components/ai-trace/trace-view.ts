import type { TraceEvent } from "../../services/ai-trace-api";

export function visibleTraceEvents(events: TraceEvent[], cursor: number | null, round: number | null) {
  const visible = events.filter(event =>
    event.stepId !== "trace_footer"
    && (cursor == null || event.sequence <= cursor)
    && (round == null || event.round === round));
  // Older traces used a different sequence for the same one-time receipt.
  const firstReceipt = visible.find(event => event.stepId === "receipt" && event.state === "done");
  return visible.filter(event => event.stepId !== "receipt" || event.state !== "done" || event === firstReceipt);
}

export function traceInstanceIds(events: TraceEvent[], selectedInstance: string | null) {
  if (!selectedInstance) return null;
  const related = new Set([selectedInstance]);
  // Events are ordered by sequence, so an observed parent precedes its children.
  for (const event of events) {
    if (event.parentId && related.has(event.parentId)) related.add(event.instanceId);
  }
  return related;
}

export function triggeredTraceEdges(events: TraceEvent[], selectedInstance: string | null) {
  const related = traceInstanceIds(events, selectedInstance);
  const observed = new Set(events.filter(event => event.state !== "branch" && event.state !== "skipped")
    .map(event => `${event.stepId}:${event.instanceId}`));
  const edges = new Map<string, { from: string; to: string; confirmed: boolean }>();
  for (const event of events) {
    if (!event.target) continue;
    if (related && !related.has(event.instanceId) && !related.has(event.targetInstanceId ?? "")) continue;
    const key = `${event.stepId}:${event.target}`;
    const confirmed = !!event.targetInstanceId && observed.has(`${event.target}:${event.targetInstanceId}`);
    edges.set(key, { from: event.stepId, to: event.target, confirmed: confirmed || (edges.get(key)?.confirmed ?? false) });
  }
  return edges;
}


const archivedSteps = new Set(["legacy", "rewrite", "legacy_pages"]);

export function traceStepVisible(step: string, events: readonly TraceEvent[]): boolean {
  return !archivedSteps.has(step) || events.some(event => event.stepId === step || event.target === step);
}

const detailOwners = new Map([
  ["route_model", "router"], ["plan", "plan_scope"], ["hybrid", "search"],
  ["round_start", "follow_up"], ["retry", "synthesis"],
]);
const compactHidden = new Set([
  ...archivedSteps, ...detailOwners.keys(), "dispatch", "pipeline", "budget", "ai_result", "result",
]);

export function taskStep(step: string): string | null {
  if (step === "route_model") return "router";
  return compactHidden.has(step) ? null : step;
}

export function taskDetailOwner(step: string) {
  return detailOwners.get(step);
}

export type TraceChoice = { event: TraceEvent; reason?: string };

export function traceReason(event: TraceEvent) {
  const reason = event.data?.reason ?? event.data?.allowance;
  return typeof reason === "string" && reason.trim() ? reason : undefined;
}

export function projectTraceEdges(
  edges: readonly (readonly [string, string])[],
  events?: TraceEvent[],
  selectedInstance: string | null = null,
) {
  const links = new Map<string, { target: string; fromId?: string; toId?: string; event?: TraceEvent }[]>();
  const add = (from: string, target: string, event?: TraceEvent) => {
    const outgoing = links.get(from) ?? [];
    outgoing.push({ target, fromId: event?.instanceId, toId: event?.targetInstanceId, event });
    links.set(from, outgoing);
  };
  if (events) {
    for (const event of events) if (event.target) add(event.stepId, event.target, event);
  } else {
    for (const [from, to] of edges) add(from, to);
  }
  const observed = new Set(events?.filter(event => event.state !== "branch" && event.state !== "skipped")
    .map(event => `${event.stepId}:${event.instanceId}`));
  const related = events && traceInstanceIds(events, selectedInstance);
  const result = new Map<string, { from: string; to: string; confirmed: boolean; choices: TraceChoice[] }>();
  for (const [source, outgoing] of links) {
    const from = taskStep(source);
    if (!from) continue;
    for (const first of outgoing) {
      const visited = new Set<string>();
      const follow = (link: typeof first, confirmed: boolean, focused: boolean, reason?: string, linked = true) => {
        const { target, toId } = link;
        const key = `${target}:${toId ?? ""}`;
        if (visited.has(key)) return;
        visited.add(key);
        confirmed = confirmed && !!toId && observed.has(key);
        focused = focused || (!!toId && !!related?.has(toId));
        if (linked && !reason && link.event) reason = traceReason(link.event);
        const to = taskStep(target);
        if (to) {
          if (from !== to && (!related || focused)) {
            const edge = `${from}:${to}`;
            const previous = result.get(edge);
            const choices = previous?.choices ?? [];
            if (first.event && !choices.some(choice => choice.event.sequence === first.event?.sequence && choice.reason === reason)) {
              choices.push({ event: first.event, reason });
            }
            result.set(edge, { from, to, confirmed: confirmed || (previous?.confirmed ?? false), choices });
          }
        } else {
          for (const next of links.get(target) ?? []) {
            if (toId && next.fromId !== toId) continue;
            follow(next, confirmed, focused, reason, linked && !!toId);
          }
        }
        visited.delete(key);
      };
      follow(first, true, !!first.fromId && !!related?.has(first.fromId));
    }
  }
  return result;
}
