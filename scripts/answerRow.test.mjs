import { test } from "node:test";
import assert from "node:assert/strict";
import { rowFor } from "../shared/answerRow.ts";

const entry = (turnId, seq, type, more = {}) => ({ turnId, seqStart: seq, seqEnd: seq + 1, item: { type, ...more } });
test("The row points at the end of the answer and at the message before it", () => {
  const entries = [entry("old", 1, "user_message"), entry("t", 5, "user_message"), entry("t", 7, "tool_call"), entry("t", 9, "assistant_message")];
  assert.deepEqual(rowFor("t", { epoch: "e", entries }), { epoch: "e", end: 10, prompt: 5 });
  assert.deepEqual(rowFor("t", { epoch: "e", entries: entries.slice(3) }), { epoch: "e", end: 10, prompt: null });
});
test("No row without an answer, for another turn, or twice", () => {
  assert.equal(rowFor("t", { epoch: "e", entries: [entry("t", 5, "user_message")] }), null);
  assert.equal(rowFor("t", { epoch: "e", entries: [entry("u", 5, "assistant_message")] }), null);
  assert.equal(rowFor(null, { epoch: "e", entries: [entry(null, 5, "assistant_message")] }), null);
  assert.equal(rowFor("t", { epoch: "e", entries: [entry("t", 5, "assistant_message"), entry("t", 9, "plugin", { kind: "answer-actions" })] }), null);
});
