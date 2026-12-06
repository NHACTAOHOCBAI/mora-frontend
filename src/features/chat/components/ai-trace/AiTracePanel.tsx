import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Maximize2, Minus, PanelBottomClose, PanelBottomOpen, Plus, RotateCcw, Scan, Shrink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/api-error";
import { getTrace, getTraceOverview, setTraceEnabled } from "../../services/ai-trace-api";
import type { TraceEvent, TraceRun, TraceState } from "../../services/ai-trace-api";
import {
  buildGroupFrames, constrainToGroup, edgePoints, groupFrames, initialPositions, nodeHeight, nodeWidth, stateLabels, traceDescriptions, traceEdges, traceLabels,
} from "./trace-graph";
import type { Point } from "./trace-graph";
import { projectTraceEdges, taskDetailOwner, taskStep, traceInstanceIds, traceReason, traceStepVisible, triggeredTraceEdges, visibleTraceEvents } from "./trace-view";
import { branchConditions, branchLabelVisible, placeBranchLabel, reasonLabel } from "./trace-conditions";
const runLabels: Record<TraceRun["status"], string> = {
  running: "Đang chạy", completed: "Hoàn tất", failed: "Thất bại", interrupted: "Gián đoạn",
};
const appearance: Record<TraceState, { dot: string; card: string }> = {
  running: { dot: "●", card: "border-blue-500 bg-blue-50 text-blue-900 shadow-[0_0_15px_#60a5fa70] dark:bg-blue-950 dark:text-blue-100" },
  done: { dot: "✓", card: "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" },
  skipped: { dot: "–", card: "border-dashed border-muted-foreground/60 bg-muted text-muted-foreground" },
  recovered: { dot: "↪", card: "border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-100" },
  failed: { dot: "!", card: "border-red-500 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100" },
  branch: { dot: "→", card: "border-blue-500 bg-background text-foreground" },
};

function formatDuration(value: number) {
  return value < 1000 ? `${value} ms` : `${(value / 1000).toFixed(1)} s`;
}

const taskPositions = (() => {
  const entries = Object.entries(initialPositions).filter(([id]) => taskStep(id) === id);
  const rows = [...new Set(entries.map(([, point]) => point.y))].sort((a, b) => a - b);
  let y = 48;
  const placedRows = new Map(rows.map((row, index) => {
    if (index > 0) y += row - rows[index - 1] > 81 ? 160 : 112;
    return [row, y];
  }));
  return Object.fromEntries(entries.map(([id, point]) => [
    id, { x: Math.round(point.x * 1.18), y: placedRows.get(point.y)! },
  ]));
})();
const taskFrames = buildGroupFrames(taskPositions);
const taskEdges = [...projectTraceEdges(traceEdges).values()].map(({ from, to }) => [from, to] as const);

function stepLabel(step: string, compact: boolean) {
  return compact && step === "router" ? "Định tuyến câu hỏi" : traceLabels[step] ?? step;
}

function TraceGraph({ compact, overview, events, allEvents, selected, selectedInstance, onSelect, missingEvents, expanded, onExpand, detailsOpen, detailsId, onToggleDetails }: {
  events: TraceEvent[];
  allEvents: TraceEvent[];
  compact: boolean;
  overview: boolean;
  selected: string | null;
  selectedInstance: string | null;
  onSelect: (step: string) => void;
  missingEvents: boolean;
  expanded: boolean;
  onExpand: () => void;
  detailsOpen: boolean;
  detailsId: string;
  onToggleDetails: () => void;
}) {
  const defaults = compact ? taskPositions : initialPositions;
  const frames = compact ? taskFrames : groupFrames;
  const staticEdges = compact ? taskEdges : traceEdges;
  const [layouts, setLayouts] = useState<{ tasks?: Record<string, Point>; technical?: Record<string, Point> }>({});
  const [zooms, setZooms] = useState<{ tasks?: number | null; technical?: number | null }>({});
  const mode = compact ? "tasks" : "technical";
  const positions = layouts[mode] ?? defaults;
  const zoom = zooms[mode] ?? null;
  const setZoom = (value: number | null) => setZooms(previous => ({ ...previous, [mode]: value }));
  const [viewportSize, setViewportSize] = useState({ width: 600, height: 450 });
  const [onlyRun, setOnlyRun] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const wheelAnchor = useRef<{ point: Point; cursor: Point; zoom: number } | null>(null);
  const marker = useId();
  const moved = useRef(false);
  const drag = useRef<{ pointer: number; x: number; y: number; origin: Point; scale: number; node?: string } | null>(null);
  const width = Math.max(...frames.map(frame => frame.right)) + 70;
  const height = Math.max(...frames.map(frame => frame.bottom)) + 12;
  const autoScale = Math.min(1, viewportSize.width / width);
  const scale = zoom ?? (compact && viewportSize.width >= 900 ? Math.max(0.74, autoScale) : autoScale);
  const active = new Map<string, Map<string, TraceEvent>>();
  const related = traceInstanceIds(events, selectedInstance);
  const routerInstances = new Set(events.filter(event => event.stepId === "router" && event.state !== "branch"
    && (!related || related.has(event.instanceId))).map(event => event.instanceId));
  const taskTransitions = compact ? projectTraceEdges(traceEdges, events, selectedInstance) : null;
  const traversed = taskTransitions ?? triggeredTraceEdges(events, selectedInstance);
  for (const event of events) {
    if (event.state === "branch" || (related && !related.has(event.instanceId))) continue;
    const id = compact ? taskStep(event.stepId) : event.stepId;
    if (!id || (compact && event.stepId === "route_model" && event.parentId && routerInstances.has(event.parentId))) continue;
    const instances = active.get(id) ?? new Map<string, TraceEvent>();
    instances.set(event.instanceId, event);
    active.set(id, instances);
  }
  const edges = new Map<string, readonly [string, string]>();
  if (!onlyRun || !events.length) {
    for (const edge of staticEdges) edges.set(edge.join(":"), edge);
  }
  for (const [key, edge] of traversed) {
    if ((!onlyRun || edge.confirmed) && positions[edge.from] && positions[edge.to]) {
      edges.set(key, [edge.from, edge.to]);
    }
  }
  const paths = useMemo(() => {
    const layout = new Map<string, Point[]>();
    for (const [from, to] of staticEdges) layout.set(`${from}:${to}`, edgePoints(from, to, positions));
    return layout;
  }, [positions, staticEdges]);
  const branchLabels = [];
  if (taskTransitions) {
    const obstacles = Object.values(positions).map(point => ({ ...point, width: nodeWidth, height: nodeHeight }));
    const labelEdges = [...edges].filter(([key, [from]]) =>
      branchLabelVisible(key, from, selected, overview, taskTransitions.has(key)));
    for (const [key, [from, to]] of labelEdges) {
      if (branchLabels.length >= 6) break;
      const condition = branchConditions.get(key);
      const transition = taskTransitions.get(key);
      if (!condition) continue;
      const reasons = new Set(transition?.choices.map(choice => choice.reason));
      const reason = reasons.size === 1 ? reasons.values().next().value : undefined;
      const label = reason ? reasonLabel(reason) : condition;
      const text = label.length <= 36 ? label : condition;
      const position = placeBranchLabel(paths.get(key) ?? edgePoints(from, to, positions), text, obstacles, width, height);
      if (!position) continue;
      obstacles.push(position);
      branchLabels.push({ key, text, position });
    }
  }

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setViewportSize({ width: Math.max(1, element.clientWidth), height: Math.max(1, element.clientHeight) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey || !canvas.current || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (drag.current) return;

      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1);
      const basis = wheelAnchor.current?.zoom ?? scale;
      const next = Math.min(1.7, Math.max(Math.min(0.08, basis),
        basis * Math.exp(-Math.max(-150, Math.min(150, pixels)) * 0.0018)));
      if (next === basis) return;
      const board = canvas.current.getBoundingClientRect();
      const bounds = element.getBoundingClientRect();
      wheelAnchor.current = {
        point: { x: (event.clientX - board.left) / scale, y: (event.clientY - board.top) / scale },
        cursor: { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
        zoom: next,
      };
      setZooms(previous => ({ ...previous, [mode]: next }));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [scale, mode]);

  useLayoutEffect(() => {
    const anchor = wheelAnchor.current;
    const element = viewport.current;
    if (!anchor || !element || !canvas.current) return;
    wheelAnchor.current = null;
    const board = canvas.current.getBoundingClientRect();
    const bounds = element.getBoundingClientRect();
    element.scrollBy(
      board.left - bounds.left + anchor.point.x * scale - anchor.cursor.x,
      board.top - bounds.top + anchor.point.y * scale - anchor.cursor.y,
    );
  }, [scale]);

  useLayoutEffect(() => {
    drag.current = null;
    wheelAnchor.current = null;
    viewport.current?.scrollTo(0, 0);
  }, [mode]);

  function startDrag(event: PointerEvent<HTMLElement>, node?: string) {
    if (event.button !== 0 && event.button !== 1) return;
    if (event.button === 1 || event.ctrlKey) {
      event.preventDefault();
      node = undefined;
    } else if (!node) return;
    event.stopPropagation();
    moved.current = false;
    const element = viewport.current!;
    const origin = node ? positions[node] : { x: element.scrollLeft, y: element.scrollTop };
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, origin, scale, node };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start && event.ctrlKey && event.pointerType === "mouse" && event.buttons === 0) {
      event.currentTarget.scrollBy(-event.movementX, -event.movementY);
      return;
    }
    if (!start || start.pointer !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    if (!moved.current && start.node) setZoom(start.scale);
    moved.current = true;
    if (start.node) {
      const node = start.node;
      const next = constrainToGroup(node, { x: start.origin.x + dx / start.scale, y: start.origin.y + dy / start.scale }, frames);
      setLayouts(previous => ({ ...previous, [mode]: { ...positions, [node]: next } }));
    } else {
      event.currentTarget.scrollTo(start.origin.x - dx, start.origin.y - dy);
    }
  }

  function fit() {
    setZoom(Math.min(1, viewportSize.width / width, viewportSize.height / height));
    viewport.current?.scrollTo(0, 0);
  }

  return (
    <div className="flex min-h-48 flex-1 flex-col overflow-hidden rounded-lg border bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <Button size="icon-sm" variant="ghost" aria-label="Thu nhỏ sơ đồ" onClick={() => setZoom(Math.max(0.08, scale / 1.25))}><Minus /></Button>
        <Button size="icon-sm" variant="ghost" aria-label="Phóng to sơ đồ" onClick={() => setZoom(Math.min(1.7, scale * 1.25))}><Plus /></Button>
        <Button size="sm" variant="ghost" onClick={fit}><Scan /> Vừa khung</Button>
        <Button size="sm" variant="ghost" onClick={() => { setLayouts(previous => ({ ...previous, [mode]: defaults })); setZoom(null); viewport.current?.scrollTo(0, 0); }}><RotateCcw /> Đặt lại bố cục</Button>
        <label className="flex items-center gap-1.5 px-2 text-xs">
          <input type="checkbox" checked={onlyRun} disabled={!events.length} onChange={event => setOnlyRun(event.target.checked)} />
          Chỉ hiện đường đã chạy
        </label>
        <Button size="sm" variant="ghost" className="ml-auto" aria-controls={detailsId}
          aria-expanded={detailsOpen} onClick={onToggleDetails}>
          {detailsOpen ? <PanelBottomClose aria-hidden /> : <PanelBottomOpen aria-hidden />}
          {detailsOpen ? "Ẩn chi tiết" : "Hiện chi tiết"}
        </Button>
        <Button size="icon-sm" variant="ghost"
          aria-label={expanded ? "Thoát toàn màn hình" : "Toàn màn hình"}
          onClick={onExpand}>{expanded ? <Shrink /> : <Maximize2 />}</Button>
      </div>
      <div ref={viewport} aria-label="Sơ đồ hệ thống" onPointerDown={event => {
        if (event.pointerType !== "touch") startDrag(event);
      }} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        className="min-h-0 flex-1 overflow-auto bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:14px_14px]">
        <div ref={canvas} className="relative mx-auto overflow-hidden" style={{ width: width * scale, height: height * scale }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
            {frames.map(frame => (
              <div key={frame.title} aria-hidden
                className="pointer-events-none absolute rounded-lg border border-border bg-muted/45"
                style={{ left: frame.left, top: frame.top, width: frame.right - frame.left, height: frame.bottom - frame.top }}>
                <span className="absolute left-2.5 top-1.5 rounded bg-card px-1.5 py-0.5 text-[13px] font-semibold text-foreground">
                  {frame.title}
                </span>
              </div>
            ))}
            <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
              <defs>
                <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
                </marker>
              </defs>
              {[...edges].sort(([a], [b]) => Number(traversed.has(a)) - Number(traversed.has(b))).map(([key, [from, to]]) => {
                const points = paths.get(key) ?? edgePoints(from, to, positions);
                const transition = traversed.get(key);
                const lit = transition?.confirmed ?? false;
                const focused = selected === from || selected === to;
                return <polyline key={key} data-trace-edge={key} data-traversed={lit}
                  points={points.map(p => `${p.x},${p.y}`).join(" ")} fill="none" markerEnd={`url(#${marker})`}
                  strokeWidth={lit ? 2.8 : 1.25} strokeLinejoin="round"
                  className={lit ? "stroke-blue-500" : transition ? "stroke-amber-500"
                    : focused ? "stroke-muted-foreground/65" : selected ? "stroke-muted-foreground/10" : "stroke-muted-foreground/15"}
                  strokeDasharray={transition && !lit ? "5 4" : undefined} />;
              })}
              {branchLabels.map(({ key, text, position }) => (
                <g key={key} data-branch-label={key}>
                  <rect {...position} rx="6" className="fill-violet-100 stroke-violet-400 dark:fill-violet-950 dark:stroke-violet-500" />
                  <text x={position.x + position.width / 2} y={position.y + 14}
                    textAnchor="middle" className="fill-violet-950 text-[11px] font-medium dark:fill-violet-100">{text}</text>
                </g>
              ))}
            </svg>
            {Object.keys(positions).filter(id => traceStepVisible(id, allEvents)).map(id => {
              const label = stepLabel(id, compact);
              const instances = [...(active.get(id)?.values() ?? [])];
              const last = instances.at(-1);
              const state = instances.some(event => event.state === "running") ? "running" : last?.state;
              const status = state ? stateLabels[state] : missingEvents ? "Chưa nhận dữ liệu" : "Chưa chạy";
              const inclusive = ["dispatch", "pipeline", "router", "plan", "search", "read", "hybrid"].includes(id);
              const { x, y } = positions[id];
              return (
                <button key={id} type="button" aria-label={`${label}, ${status}`} aria-pressed={selected === id}
                  onPointerDown={event => startDrag(event, id)} onClick={event => {
                    if (!event.ctrlKey && (event.detail === 0 || !moved.current)) onSelect(id);
                  }}
                  className={`absolute touch-none cursor-grab select-none rounded-md border px-2 py-1 text-left leading-tight active:cursor-grabbing ${state ? appearance[state].card : "border-border bg-card text-muted-foreground hover:border-muted-foreground/60"} ${selected === id ? "ring-2 ring-primary/65" : ""}`}
                  style={{ left: x, top: y, width: nodeWidth, height: nodeHeight }}>
                  <span className="block text-[13px] font-semibold">{state && appearance[state].dot} {label}</span>
                  <span className="block text-[10px]">{status}{instances.length > 1 ? ` · ×${instances.length}` : ""}
                    {last?.durationMs != null ? ` · ${formatDuration(last.durationMs)}${inclusive ? " tổng" : ""}` : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const billingResults = new Map<unknown, string>([
  ["WITHIN_QUOTA", "Được phép · Còn hạn mức"],
  ["ADMIN_OWNER_EXEMPT", "Được phép · Chủ Space là admin"],
  ["NO_OWNER", "Được phép · Space không có chủ sở hữu"],
  ["QUOTA_EXCEEDED", "Bị chặn · Đã hết hạn mức"],
]);

function BranchDetail({ events, step, instance }: { events: TraceEvent[]; step: string; instance: string | null }) {
  const source = taskStep(step) ?? taskDetailOwner(step);
  const transitions = projectTraceEdges(traceEdges, events, instance);
  const branches = [...branchConditions].filter(([key]) => key.startsWith(`${source}:`));
  if (!branches.length) return null;
  return (
    <div className="space-y-2 rounded-md border p-2 text-xs">
      <h4 className="font-semibold">Các nhánh có thể đi</h4>
      <ul className="space-y-2">
        {branches.map(([key, condition]) => {
          const target = key.split(":")[1];
          const choices = transitions.get(key)?.choices ?? events
            .filter(event => event.stepId === source && event.target === target && (!instance || event.instanceId === instance))
            .map(event => ({ event, reason: traceReason(event) }));
          return (
            <li key={key}>
              <p className="font-medium">{stepLabel(target, true)} · {condition}</p>
              {choices.map(({ event, reason }) => (
                <p key={`${event.sequence}:${reason ?? ""}`} className="text-muted-foreground">
                  {event.round != null && `Vòng ${event.round} · `}
                  {event.taskIndex != null && `Việc ${event.taskIndex} · `}
                  {event.attempt != null && `Lần ${event.attempt} · `}
                  {reason ? `Lý do ghi trong trace — ${reasonLabel(reason)}` : "Chưa ghi lý do"}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StepDetail({ compact, events, step, instance }: {
  compact: boolean; events: TraceEvent[]; step: string | null; instance: string | null;
}) {
  if (!step) return <p className="text-sm text-muted-foreground">Chọn một ô để xem input, output và thời gian.</p>;
  const instances = new Map<string, TraceEvent[]>();
  const budgetTargets = new Set(events.filter(event => event.stepId === step && event.target === "budget"
    && (!instance || event.instanceId === instance)).map(event => event.targetInstanceId).filter(Boolean));
  for (const event of events.filter(item =>
    (item.stepId === step && (!instance || item.instanceId === instance))
    || (compact && (
      (!instance && taskDetailOwner(item.stepId) === step)
      || (item.stepId === "budget" && budgetTargets.has(item.instanceId))
    )))) {
    instances.set(event.instanceId, [...(instances.get(event.instanceId) ?? []), event]);
  }
  const counts = new Map<string, number>();
  const attempts = Array.from(instances, ([id, entries]) => {
    const event = entries[0];
    const count = (counts.get(event.stepId) ?? 0) + 1;
    counts.set(event.stepId, count);
    return { id, entries, attempt: event.attempt ?? count };
  });
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{stepLabel(step, compact)}</h3>
      {traceDescriptions[step] && <p className="text-sm leading-relaxed text-muted-foreground">{traceDescriptions[step]}</p>}
      {compact && <BranchDetail events={events} step={step} instance={instance} />}
      {!instances.size && <p className="text-sm text-muted-foreground">Chưa có sự kiện cho bước này.</p>}
      {attempts.map(({ id, entries, attempt }) => (
        <article key={id} className="rounded-md border p-2">
          <div className="mb-1 text-xs font-medium">
            {entries[0].stepId !== step && `${traceLabels[entries[0].stepId] ?? entries[0].stepId} · `}
            {entries[0].round ? `Vòng ${entries[0].round} · ` : ""}
            {entries[0].taskIndex ? `Việc ${entries[0].taskIndex} · ` : ""}
            Lần {attempt}
            {entries[0].parentId ? ` · ${traceLabels[entries[0].parentId.split(":")[0]] ?? entries[0].parentId}` : ""}
          </div>
          {entries.map(event => {
            const billingResult = event.stepId === "billing" ? billingResults.get(event.data.allowance) : undefined;
            const hasData = Object.keys(event.data).length > 0;
            const label = billingResult ?? (event.state === "running" && hasData ? "Input"
              : event.state === "done" && hasData ? "Output" : stateLabels[event.state]);
            return (
              <div key={event.sequence} className="border-t py-1.5 text-xs">
                <div className="font-medium">
                  {label}
                  {event.target && ` → ${traceLabels[event.target] ?? event.target}`}
                  {event.durationMs != null && ` · ${formatDuration(event.durationMs)}`}
                </div>
                {hasData && !billingResult && (
                  <pre className="mt-1 select-text whitespace-pre-wrap break-words rounded bg-muted p-2 leading-relaxed">
                    {JSON.stringify(event.data, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </article>
      ))}
    </section>
  );
}

export function AiTracePanel({ spaceId, requestId, onRequest, onClose }: {
  spaceId: number;
  requestId: string | null;
  onRequest: (requestId: string | null) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [compact, setCompact] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const detailsId = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<string | null>(null);
  const [roundFilter, setRoundFilter] = useState<{ id: string | null; round: number } | null>(null);
  const [playback, setPlayback] = useState<{ id: string | null; sequence: number } | null>(null);
  const cursor = playback?.id === requestId ? playback.sequence : null;
  const setCursor = (sequence: number | null) => setPlayback(sequence == null ? null : { id: requestId, sequence });
  const overviewKey = ["ai-traces", spaceId];
  const overview = useQuery({
    queryKey: overviewKey, queryFn: ({ signal }) => getTraceOverview(spaceId, signal), refetchInterval: 1000,
  });
  const config = useMutation({
    mutationFn: (enabled: boolean) => setTraceEnabled(spaceId, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: overviewKey }),
  });
  const detail = useQuery({
    queryKey: ["ai-traces", spaceId, requestId],
    enabled: !!requestId,
    queryFn: ({ signal }) => getTrace(spaceId, requestId!, signal),
    retry: false,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return query.state.errorUpdateCount < 12 ? 1000 : false;
      if (data.run.status === "running") return 1000;
      const waitingForReceipt = data.run.status === "completed" && data.run.finishedAt
        && Date.now() - Date.parse(data.run.finishedAt) < 15_000
        && !data.events.some(event => event.stepId === "receipt");
      return waitingForReceipt ? 1000 : false;
    },
  });
  const allEvents = visibleTraceEvents(detail.data?.events ?? [], null, null);
  const rounds = [...new Set(allEvents.filter(event => event.state !== "branch" && event.round != null)
    .map(event => event.round!))].sort();
  const round = roundFilter?.id === requestId && rounds.includes(roundFilter.round) ? roundFilter.round : null;
  const events = visibleTraceEvents(allEvents, cursor, round);
  const hiddenNotices = compact ? events.filter(event =>
    !taskStep(event.stepId) && (event.state === "failed" || (event.stepId === "budget" && event.state === "done"))
  ) : [];
  const totals = compact ? events.filter(event =>
    ["dispatch", "pipeline"].includes(event.stepId) && event.durationMs != null && event.state !== "branch"
  ) : [];
  const runs = overview.data?.runs ?? [];
  const run = detail.data?.run;
  const pythonEvents = allEvents.filter(event => event.sequence >= 10 && event.sequence < 400);
  const completeness = detail.data?.completeness ?? "unknown";
  const missingEvents = completeness === "missing" || completeness === "truncated"
    || pythonEvents.some((event, index) => event.sequence !== index + 10)
    || run?.status === "interrupted"
    || (run?.status === "completed" && !pythonEvents.some(event => event.stepId === "pipeline" && event.state === "done"));
  const attempts = new Map<string, TraceEvent>();
  for (const event of events) {
    if (["search", "read", "extract", "synthesis"].includes(event.stepId) && event.state !== "branch") {
      attempts.set(event.instanceId, event);
    }
  }

  function choose(id: string | null) {
    setCursor(null);
    setSelected(null);
    setSelectedInstance(null);
    onRequest(id);
  }

  function inspect(event: TraceEvent) {
    setSelected(event.stepId);
    setSelectedInstance(event.instanceId);
    setDetailsOpen(true);
  }

  return (
    <section aria-label="Luồng AI"
      className={`flex min-h-0 min-w-0 flex-col gap-2 overflow-hidden border bg-card p-3 ${expanded ? "fixed inset-0 z-50" : "flex-1 rounded-2xl"}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Luồng AI</h2>
        <div className="flex items-center gap-1">
          {overview.data?.canManage && (
            <Button size="sm" variant="outline" disabled={config.isPending}
              onClick={() => config.mutate(!overview.data?.enabled)}>
              {overview.data.enabled ? "Tắt theo dõi" : "Bật theo dõi"}
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" aria-label="Đóng luồng AI" onClick={onClose}><X /></Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Lượt hỏi" value={requestId ?? ""} onChange={event => choose(event.target.value || null)}
          className="h-8 min-w-0 flex-1 truncate rounded-md border bg-background px-2 text-xs">
          <option value="">Sơ đồ toàn hệ thống</option>
          {requestId && !runs.some(item => item.requestId === requestId) && <option value={requestId}>Lượt đang mở</option>}
          {runs.map(item => <option key={item.requestId} value={item.requestId}>
            {new Date(item.startedAt).toLocaleTimeString("vi-VN")} · {runLabels[item.status]} · {item.question}
          </option>)}
        </select>
        {run && <span className="text-xs text-muted-foreground" role="status">
          {runLabels[run.status]}{run.finishedAt && ` · ${formatDuration(Date.parse(run.finishedAt) - Date.parse(run.startedAt))}`}
        </span>}
        <select aria-label="Chế độ sơ đồ" value={compact ? "tasks" : "technical"}
          className="h-8 rounded-md border bg-background px-2 text-xs"
          onChange={event => setCompact(event.target.value === "tasks")}>
          <option value="tasks">Tác vụ</option>
          <option value="technical">Kỹ thuật</option>
        </select>
      </div>
      {!!totals.length && (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground" aria-label="Thời gian xử lý AI">
          {totals.map(event => (
            <button type="button" key={event.sequence} className="rounded border px-2 py-1 hover:bg-muted"
              onClick={() => inspect(event)}>
              {event.stepId === "dispatch" ? "Gọi dịch vụ AI" : "Trong dịch vụ AI"} · {formatDuration(event.durationMs!)}
            </button>
          ))}
        </div>
      )}
      {!!hiddenNotices.length && (
        <div className="flex flex-wrap gap-2 text-xs" aria-label="Các mốc cần chú ý">
          {hiddenNotices.map(event => (
            <button key={event.sequence} type="button" onClick={() => inspect(event)}
              className={`rounded border px-2 py-1 hover:bg-muted ${event.state === "failed" ? "text-destructive" : "text-muted-foreground"}`}>
              {traceLabels[event.stepId] ?? event.stepId}{event.state === "failed" ? " · Lỗi" : ""}
              {event.round ? ` · Vòng ${event.round}` : ""}
            </button>
          ))}
        </div>
      )}
      {overview.data && !overview.data.enabled && (
        <p className="text-xs text-muted-foreground">Space đang tắt ghi luồng AI cho các lượt mới.</p>
      )}
      {(overview.error || config.error) && <p role="alert" className="text-xs text-destructive">{getErrorMessage(overview.error || config.error)}</p>}
      {detail.error && <p role="status" className="text-xs text-muted-foreground">Chưa có trace cho lượt này hoặc bạn không có quyền xem.</p>}
      {missingEvents && <p className="text-xs text-muted-foreground">
        {completeness === "truncated" ? "Trace đã chạm giới hạn số sự kiện." : "Trace thiếu một số sự kiện."}
      </p>}
      {!missingEvents && run && run.status !== "running" && completeness === "unknown" && (
        <p className="text-xs text-muted-foreground">Chưa xác nhận được độ đầy đủ của trace này.</p>
      )}
      {run?.status === "completed" && !allEvents.some(event => event.stepId === "receipt" && event.state === "done") && (
        <p className="text-xs text-muted-foreground">Chưa xác nhận giao diện đã nhận tin.</p>
      )}
      {!!rounds.length && (
        <label className="flex items-center gap-2 text-xs">Vòng truy xuất
          <select value={round ?? ""} className="rounded-md border bg-background px-2 py-1"
            onChange={event => {
              setRoundFilter(event.target.value ? { id: requestId, round: Number(event.target.value) } : null);
              setSelectedInstance(null);
            }}>
            <option value="">Toàn lượt</option>
            {rounds.map(value => <option key={value} value={value}>Vòng {value}</option>)}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground" aria-label="Chú giải trạng thái">
        {(["running", "done", "skipped", "recovered", "failed"] as const).map(state => (
          <span key={state}><span aria-hidden>{appearance[state].dot} </span>{stateLabels[state]}</span>
        ))}
        <span className="text-amber-700 dark:text-amber-300">Nét đứt · Đã chọn nhánh</span>
        <span className="text-blue-700 dark:text-blue-300">Nét liền xanh · Đã xác nhận bước đích</span>
        {compact && <span className="rounded bg-violet-100 px-1.5 text-violet-900 dark:bg-violet-950 dark:text-violet-100">
          Nhãn tím · Điều kiện rẽ nhánh
        </span>}
      </div>
      <div className="@container/trace flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 @3xl/trace:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
            <TraceGraph compact={compact} overview={!requestId} events={events} allEvents={allEvents}
              selected={compact && selected ? taskStep(selected) ?? taskDetailOwner(selected) ?? null : selected}
              selectedInstance={selectedInstance}
              onSelect={(step) => { setSelected(step); setSelectedInstance(null); setDetailsOpen(true); }}
              missingEvents={missingEvents} expanded={expanded} onExpand={() => setExpanded(!expanded)}
              detailsOpen={detailsOpen} detailsId={detailsId} onToggleDetails={() => setDetailsOpen(open => !open)} />
            {!!attempts.size && (
              <div className="flex shrink-0 gap-1 overflow-x-auto pb-0.5" aria-label="Các lần thực thi">
                {[...attempts.values()].map(event => (
                  <button key={event.instanceId} type="button" aria-pressed={selectedInstance === event.instanceId}
                    className={`shrink-0 rounded-md border px-2 py-1 text-xs ${appearance[event.state].card}`}
                    onClick={() => inspect(event)}>
                    {traceLabels[event.stepId]}{event.round ? ` · Vòng ${event.round}` : ""}
                    {event.taskIndex ? ` · Việc ${event.taskIndex}` : ""}
                    {event.data.group ? ` · Nhóm ${event.data.group}` : ""}
                    {event.attempt ? ` · Lần ${event.attempt}` : ""}
                  </button>
                ))}
              </div>
            )}
            {!!allEvents.length && (
              <div className="flex items-center gap-2">
                <input aria-label="Thời điểm trong luồng" type="range" min={0} max={allEvents.length - 1}
                  value={cursor == null ? allEvents.length - 1 : Math.max(0, allEvents.findIndex(event => event.sequence === cursor))}
                  onChange={event => setCursor(allEvents[Number(event.target.value)].sequence)} className="min-w-0 flex-1 accent-primary" />
                <span className="text-xs tabular-nums text-muted-foreground">{events.length}/{allEvents.length}</span>
                <Button variant="ghost" size="sm" disabled={cursor == null} onClick={() => setCursor(null)}>
                  {run?.status === "running" ? "Trực tiếp" : "Kết quả cuối"}
                </Button>
              </div>
            )}
          </div>
          <div id={detailsId} hidden={!detailsOpen} className="max-h-[34%] min-w-0 shrink-0 overflow-auto rounded-lg border p-3 @3xl/trace:max-h-none @3xl/trace:w-[min(34%,26rem)]">
            <StepDetail compact={compact} events={events} step={selected} instance={selectedInstance} />
            {events.length > 0 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-muted-foreground">Sự kiện theo thứ tự</summary>
                <ol className="mt-1 space-y-1">
                  {events.map(event => (
                    <li key={event.sequence}>
                      <button type="button" className="w-full rounded p-1 text-left hover:bg-muted"
                        onClick={() => { inspect(event); setCursor(event.sequence); }}>
                        {event.sequence} · {traceLabels[event.stepId] ?? event.stepId} · {stateLabels[event.state]}
                        {event.target && ` → ${traceLabels[event.target] ?? event.target}`}
                      </button>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
