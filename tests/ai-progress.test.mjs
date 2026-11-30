import test from "node:test";
import assert from "node:assert/strict";
import { applyAiProgress } from "../src/features/chat/ai-progress.ts";

test("tracks concurrent requests independently and ignores late stages after completion", () => {
  const first = { requestId: "first", sequence: 2, stage: "checking" };
  const second = { requestId: "second", sequence: 1, stage: "analyzing" };
  let state = applyAiProgress({}, first, 100);
  state = applyAiProgress(state, second, 120);
  state = applyAiProgress(state, { ...first, sequence: 1, stage: "analyzing", question: "Why?" }, 130);
  assert.equal(state.first.stage, "checking");
  assert.equal(state.first.question, "Why?");
  assert.equal(state.first.expiresAt, 100);
  assert.strictEqual(applyAiProgress(state, first, 130), state);
  state = applyAiProgress(state, { ...first, sequence: 3, stage: "completed" }, 140);
  assert.equal(state.second.stage, "analyzing");
  assert.strictEqual(applyAiProgress(state, { ...first, sequence: 4 }, 150), state);
});
