import { test } from "node:test";
import assert from "node:assert/strict";
import { isCold, lastCache } from "../server/cache.ts";

const MIN = 60_000, start = Date.parse("2026-12-25T00:00:00Z");
const line = (minute, wrote, more = {}) => JSON.stringify({ type: "assistant", timestamp: new Date(start + minute * MIN).toISOString(), message: { model: "claude-sonnet-5-6", usage: { cache_creation: wrote } }, ...more });
const hour = { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 90 }, five = { ephemeral_5m_input_tokens: 90, ephemeral_1h_input_tokens: 0 }, none = { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 };
const chat = { provider: "claude", status: "idle", lastUserMessageAt: new Date(start).toISOString(), persistence: { provider: "claude", sessionId: "7c7af777-0000-4000-8000-000000000000" } };

test("The log tells the time of the last request and how long it is kept", () => {
  assert.deepEqual(lastCache([line(0, five), line(3, hour)]), { at: start + 3 * MIN, kept: 60 * MIN });
  // A request that only read the cache starts the same time again.
  assert.deepEqual(lastCache([line(0, five), line(3, none)]), { at: start + 3 * MIN, kept: 5 * MIN });
  assert.deepEqual(lastCache([line(0, hour), line(9, five, { isSidechain: true }), "{broken \"usage\"", '{"type":"user"}']), { at: start, kept: 60 * MIN });
  assert.equal(lastCache([]), null);
});
test("A chat is cold only after its own cache time", async () => {
  const at = (minute, lines, more = {}) => isCold({ ...chat, ...more }, start + minute * MIN, async () => lines);
  assert.equal(await at(59, [line(0, hour)]), false);
  assert.equal(await at(61, [line(0, hour)]), true);
  assert.equal(await at(6, [line(0, five)]), true);
  assert.equal(await at(600, [line(0, hour)], { status: "running" }), false);
  // No log: the last activity and the usual time of the provider.
  assert.equal(await at(61, null), true);
  assert.equal(await at(59, null), false);
  assert.equal(await isCold({ provider: "other", status: "idle", lastUserMessageAt: null }, start), false);
});
