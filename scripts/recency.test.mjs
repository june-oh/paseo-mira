import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultDays, isRecent, parseDays } from "../client/recency.ts";

const now = Date.parse("2026-12-20T02:00:00Z");
test("default uses a rolling 72 hours", () => {
  assert.equal(defaultDays, 3);
  assert.ok(isRecent("2026-12-17T02:00:01Z", defaultDays, now));
  assert.equal(isRecent("2026-12-17T02:00:00Z", defaultDays, now), false);
});
test("changing the period restores color", () => {
  const at = "2026-12-16T02:00:00Z";
  assert.equal(isRecent(at, 3, now), false);
  assert.ok(isRecent(at, 7, now));
});
test("unknown dates keep their color", () => assert.ok(isRecent("", 3, now)));
test("setting accepts positive whole days", () => {
  for (const invalid of [null, "", "-1", "0", "2.5", "abc", "3651"]) assert.equal(parseDays(invalid), null);
  assert.equal(parseDays("7"), 7);
});
