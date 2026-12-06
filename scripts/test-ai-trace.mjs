import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { traceDescriptions, traceEdges, traceLabels } from "../src/features/chat/components/ai-trace/trace-graph.ts";
import { branchConditions, branchLabelVisible, placeBranchLabel, reasonLabel } from "../src/features/chat/components/ai-trace/trace-conditions.ts";
import { projectTraceEdges, taskStep, traceStepVisible, triggeredTraceEdges, visibleTraceEvents } from "../src/features/chat/components/ai-trace/trace-view.ts";

test("a transition only confirms the matching target instance", () => {
  const events = [
    { sequence: 10, stepId: "search", instanceId: "search:1", state: "branch",
      target: "keywords", targetInstanceId: "keywords:1", round: 1 },
    { sequence: 11, stepId: "search", instanceId: "search:2", state: "branch",
      target: "keywords", targetInstanceId: "keywords:2", round: 1 },
    { sequence: 12, stepId: "keywords", instanceId: "keywords:2", state: "running", round: 1 },
    { sequence: 13, stepId: "round_start", instanceId: "round_start:1", state: "done", round: 2 },
  ];
  const key = "search:keywords";
  assert.equal(triggeredTraceEdges(events, "search:1").get(key).confirmed, false);
  assert.equal(triggeredTraceEdges(events, "search:2").get(key).confirmed, true);
  assert.equal(triggeredTraceEdges(visibleTraceEvents(events, 11, 1), null).get(key).confirmed, false);
  assert.deepEqual(visibleTraceEvents(events, null, 2).map(event => event.sequence), [13]);
  assert.equal(triggeredTraceEdges([{ ...events[0], targetInstanceId: undefined }, events[2]], null)
    .get(key).confirmed, false);
});

test("task diagram projects wrappers while keeping routing decisions and retry loops", () => {
  const edges = projectTraceEdges(traceEdges);
  for (const edge of ["scope:runtime_config", "router:route_fallback", "router:plan_scope",
    "router:general", "general:usage", "search:embedding", "search:keywords", "page_scope:read",
    "verify:synthesis", "follow_up:search", "evaluate:usage", "publish:receipt"]) {
    assert.ok(edges.has(edge), edge);
  }
  assert.equal(taskStep("route_model"), "router");
  assert.equal(taskStep("legacy"), null);
  assert.ok([...edges.values()].every(edge => taskStep(edge.from) === edge.from && taskStep(edge.to) === edge.to));
});

test("a projected path requires observations for the exact intermediate and final instances", () => {
  const events = [
    { sequence: 1, stepId: "verify", instanceId: "verify:1", state: "branch", target: "retry", targetInstanceId: "retry:1" },
    { sequence: 2, stepId: "retry", instanceId: "retry:2", state: "done" },
    { sequence: 3, stepId: "retry", instanceId: "retry:2", state: "branch", target: "synthesis", targetInstanceId: "synthesis:2" },
    { sequence: 4, stepId: "synthesis", instanceId: "synthesis:2", state: "running" },
    { sequence: 5, stepId: "retry", instanceId: "retry:1", state: "done" },
    { sequence: 6, stepId: "retry", instanceId: "retry:1", state: "branch", target: "synthesis",
      targetInstanceId: "synthesis:3", data: { reason: "invalid_citations" } },
    { sequence: 7, stepId: "synthesis", instanceId: "synthesis:3", state: "running" },
  ];
  const edge = "verify:synthesis";
  const at = (cursor) => projectTraceEdges(traceEdges, visibleTraceEvents(events, cursor, null)).get(edge);
  assert.equal(at(4), undefined);
  assert.equal(at(6).confirmed, false);
  assert.equal(at(7).confirmed, true);
  assert.equal(at(7).choices[0].reason, "invalid_citations");
  const old = events.map(({ targetInstanceId, ...event }) => event);
  assert.equal(projectTraceEdges(traceEdges, old).get(edge).confirmed, false);
  assert.ok(projectTraceEdges(traceEdges, old).get(edge).choices.every(choice => !choice.reason));
});

test("branch reasons stay tied to the task instance and playback time", () => {
  const events = [
    { sequence: 1, stepId: "search", instanceId: "search:1", state: "branch", round: 1, taskIndex: 1,
      target: "keywords", data: { reason: "index_empty" } },
    { sequence: 2, stepId: "search", instanceId: "search:2", state: "branch", round: 2, taskIndex: 2,
      target: "keywords", data: { reason: "index_unavailable" } },
    { sequence: 3, stepId: "search", instanceId: "search:3", state: "branch", round: 2, taskIndex: 3,
      target: "keywords", data: {} },
  ];
  const key = "search:keywords";
  const choices = (items, selected = null) => projectTraceEdges(traceEdges, items, selected).get(key)?.choices ?? [];
  assert.ok(branchConditions.has(key));
  assert.equal(choices(visibleTraceEvents(events, 0, null)).length, 0);
  assert.deepEqual(choices(visibleTraceEvents(events, 1, null)).map(item => item.reason), ["index_empty"]);
  assert.deepEqual(choices(visibleTraceEvents(events, null, 2)).map(item => item.reason), ["index_unavailable", undefined]);
  assert.deepEqual(choices(events, "search:2").map(item => item.reason), ["index_unavailable"]);
  assert.notEqual(reasonLabel("index_empty"), reasonLabel("index_unavailable"));
});

test("branch labels are centered on the longest available segment", () => {
  const path = [{ x: 40, y: 20 }, { x: 40, y: 80 }, { x: 260, y: 80 }];
  const centered = placeBranchLabel(path, "RAG", [], 300, 140);
  assert.deepEqual(centered, { x: 132.5, y: 70, width: 35, height: 20 });
  const fallback = placeBranchLabel(path, "RAG", [{ x: 100, y: 60, width: 100, height: 40 }], 300, 140);
  assert.deepEqual(fallback, { x: 22.5, y: 40, width: 35, height: 20 });
  assert.equal(placeBranchLabel(path, "RAG", [{ x: 0, y: 0, width: 300, height: 140 }], 300, 140), undefined);
});

test("the overview keeps key labels and focusing a step shows its outgoing conditions", () => {
  assert.equal(branchLabelVisible("router:general", "router", null, true, false), true);
  assert.equal(branchLabelVisible("section:clarify", "section", null, true, false), false);
  assert.equal(branchLabelVisible("section:clarify", "section", "section", true, false), true);
  assert.equal(branchLabelVisible("router:general", "router", "section", true, false), false);
  assert.equal(branchLabelVisible("section:clarify", "section", "section", false, false), false);
  assert.equal(branchLabelVisible("section:clarify", "section", "section", false, true), true);
});

test("each diagram edge has two visible endpoints", () => {
  for (const [from, to] of traceEdges) {
    assert.ok(traceLabels[from] && traceLabels[to], `${from} → ${to}`);
  }
});

test("every diagram step has a description", () => {
  for (const step of Object.keys(traceLabels)) assert.ok(traceDescriptions[step]?.trim(), step);
});

test("archived nodes appear only when the selected trace records them", () => {
  const archived = ["legacy", "rewrite", "legacy_pages"];
  const events = [
    { sequence: 1, stepId: "router", state: "branch", target: "legacy" },
    { sequence: 2, stepId: "legacy_pages", state: "done" },
  ];
  assert.deepEqual(archived.filter(step => traceStepVisible(step, [])), []);
  assert.deepEqual(archived.filter(step => traceStepVisible(step, events)), ["legacy", "legacy_pages"]);
  assert.equal(traceStepVisible("plan_fallback", []), true);
  assert.ok(traceEdges.every(edge => edge.every(step => !archived.includes(step))));
  assert.ok(triggeredTraceEdges(events, null).has("router:legacy"));
});

test("a legacy receipt and its duplicate are displayed only once", () => {
  const oldReceipt = { sequence: 409, stepId: "receipt", instanceId: "receipt", state: "done", data: { status: "history" } };
  const duplicate = { ...oldReceipt, sequence: 410 };
  assert.deepEqual(visibleTraceEvents([oldReceipt, duplicate], null, null), [oldReceipt]);
});

const ai = new URL("../../mora-ai/app/", import.meta.url);
test("the diagram includes literal step and edge identifiers emitted by Python", { skip: !existsSync(ai) }, () => {
  const paths = ["services/chat_service.py", "services/evidence_plan.py", "services/retrieval_service.py",
    "services/document_context.py", "api/v1/endpoints/chat.py"];
  const edges = new Set(traceEdges.map(pair => pair.join(":")));
  for (const path of paths) {
    const source = readFileSync(new URL(path, ai), "utf8");
    for (const [, id] of source.matchAll(/\btrace_(?:step|note|call)\(\s*"([^"]+)"/g)) {
      assert.ok(traceLabels[id], `${path}: ${id}`);
    }
    for (const [, from, to] of source.matchAll(/\btrace_branch\(\s*"([^"]+)"\s*,\s*"([^"]+)"/g)) {
      assert.ok(edges.has(`${from}:${to}`), `${path}: ${from} → ${to}`);
    }
  }
});
