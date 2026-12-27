import { test } from "node:test";
import assert from "node:assert/strict";
import { checkOff, noticeOf, noticeTracker } from "../server/seen.ts";
import { activityOf, splitMade } from "../client/activity.ts";

const chat = (id, at, reason = "finished") => ({ id, requiresAttention: Boolean(at), attentionReason: at ? reason : null, attentionTimestamp: at });

test("a checked chat stays checked until it completes again", () => {
  const marks = checkOff({}, [chat("a", "t1"), chat("b", "t1")], [{ id: "a", at: "t1" }]);
  assert.deepEqual(marks, { a: "t1" });
  const notices = noticeTracker();
  notices.update("a", noticeOf(chat("a", "t1"))); notices.update("b", "t1");
  assert.deepEqual(notices.seen(marks), ["a"]);
  assert.equal(notices.update("a", "t2"), true);
  assert.deepEqual(notices.seen(marks), []);
});

test("marks of gone notices are dropped, and errors cannot be checked off", () => {
  assert.deepEqual(checkOff({ old: "t0", keep: "t1", again: "t1" }, [chat("keep", "t1"), chat("again", "t2"), chat("bad", "t1", "error")], [{id:"bad",at:"t1"}]), { keep: "t1" });
});

test("only the completion notice hides behind a check", () => {
  const agent = { status: "idle", background: false, parentAgentId: null, requiresAttention: true, attentionReason: "finished", backgroundWork: { count: 0 } };
  assert.equal(activityOf(agent, "seen"), null);
  assert.equal(activityOf({ ...agent, status: "running" }, "seen"), "running");
  assert.equal(activityOf({ ...agent, attentionReason: "error" }, "seen"), "error");
  assert.equal(activityOf({ ...agent, attentionReason: "permission" }, "seen"), "permission");
});

test("tabs that nobody wrote in go to their own group", () => {
  const { own, made } = splitMade([{ key: "w", items: [{ id: "a" }, { id: "b" }] }, { key: "v", items: [{ id: "c" }] }], id => id === "a");
  assert.deepEqual(own, [{ key: "w", items: [{ id: "a" }] }]);
  assert.deepEqual(made.map(group => group.items.map(item => item.id)), [["b"], ["c"]]);
});

test("a delayed check or a retry cannot clear a newer completion", () => {
  const notices = noticeTracker();
  notices.update("a", "old");
  const tap = notices.snapshot();
  notices.update("a", "new");
  const agents = [chat("a", "new"), chat("b", "same")];
  const marks = checkOff({ b: "same" }, agents, tap);
  assert.deepEqual(marks, { b: "same" });
  assert.deepEqual(notices.seen(checkOff(marks, agents, tap)), []);
  assert.deepEqual(checkOff(marks, agents, notices.snapshot()), { a: "new", b: "same" });
});
