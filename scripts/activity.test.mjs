import { strict as assert } from "node:assert";
import { test } from "node:test";
import { activityOf } from "../client/activity.ts";

const agent = { status: "running", background: false, parentAgentId: null, requiresAttention: false, attentionReason: null };
for (const [name, changes, expected] of [
  ["running", {}, "running"],
  ["background shell", {status:"idle", backgroundWork:{count:1}}, "waiting"],
  ["no live work", {status:"idle", backgroundWork:{count:0}}, null],
  ["active turn takes precedence", {backgroundWork:{count:2}}, "running"],
  ["hidden helper with shell", {background:true,status:"idle",backgroundWork:{count:1}}, null],
  ["starting", {status: "initializing"}, "running"],
  ["permission overrides running", {requiresAttention:true, attentionReason:"permission"}, "permission"],
  ["error", {status:"error"}, "error"],
  ["error notice", {status:"idle", requiresAttention:true, attentionReason:"error"}, "error"],
  ["completion notice", {status:"idle", requiresAttention:true, attentionReason:"finished"}, "finished"],
  ["cleared notice", {status:"idle", attentionReason:"finished"}, null],
  ["helper", {background:true}, null],
  ["subagent", {parentAgentId:"abc"}, null],
  ["closed", {status:"closed", requiresAttention:true, attentionReason:"error"}, null],
]) test(name, () => assert.equal(activityOf({...agent, ...changes}), expected));
