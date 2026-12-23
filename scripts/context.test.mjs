import { test } from "node:test";
import { registerHooks } from "node:module";
import assert from "node:assert/strict";
registerHooks({ resolve: (name, context, next) => {
  if (name === "@getpaseo/plugin") return { url: "data:text/javascript,export const defineRpc=x=>x", shortCircuit: true };
  return next(name.startsWith("../shared/") && !name.endsWith(".ts") ? name + ".ts" : name, context);
} });
const { readContext, short, windowOf } = await import("../shared/context.ts");
const { contextReader, run } = await import("../server/context.ts");

const report = `## Context Usage

**Model:** claude-opus-5-6
**Tokens:** 280.5k / 1m (28%)

### Estimated usage by category

| Category | Tokens | Percentage |
|----------|--------|------------|
| System prompt | 12.3k | 1.2% |
| MCP tools | 710 | 0.1% |
| MCP tools (deferred) | 135.6k | 13.6% |
| Messages | 223.9k | 22.4% |
| Free space | 686.5k | 68.7% |
| Autocompact buffer | 33k | 3.3% |

### MCP Tools

| Tool | Server | Tokens |
|------|--------|--------|
| a | 5k | 155 |
`;
const session = "37f63e96-0275-44a3-bca4-fbc9f46783ff";
const host = agent => ({ agents: { ref: () => ({ refresh: async () => ({ agent }) }) } });

test("The report turns into what is in the window, largest first", () => {
  assert.deepEqual(readContext(report), { used: 280500, max: 1000000, free: 686500, rows: [
    { name: "Messages", tokens: 223900 }, { name: "System prompt", tokens: 12300 }, { name: "MCP tools", tokens: 710 }] });
  assert.equal(readContext("Unknown command: /context"), null);
});
test("Claude's smaller window wins over the window of the model", () => {
  const detail = { ...readContext(report), used: 68000, max: 400000 }, host = { used: 70000, max: 1000000 };
  assert.deepEqual(windowOf(host, detail, true), { used: 68000, max: 400000 });
  assert.deepEqual(windowOf(host, detail, false), { used: 70000, max: 400000 });
  assert.equal(windowOf(host, null, false), host);
  assert.equal(windowOf(null, undefined, true), null);
});
test("Numbers stay short", () => {
  assert.deepEqual([710, 9800, 280500, 999600, 1000000].map(short), ["710", "9.8k", "281k", "1M", "1M"]);
});
test("Only a Claude chat is asked, once at a time, and with checked values", async () => {
  const calls = [];
  const read = contextReader(async (args, cwd) => { calls.push([args.join(" "), cwd]); return JSON.stringify({ result: report }); });
  assert.equal(await read(host({ persistence: { provider: "codex", sessionId: session } }), "a"), null);
  assert.equal(await read(host({ persistence: { provider: "claude", sessionId: "x & calc" } }), "a"), null);
  const chat = host({ cwd: "/work", model: "claude-opus-5-6[1m]", persistence: { provider: "claude", sessionId: session } });
  const [first, second] = await Promise.all([read(chat, "b"), read(chat, "b")]);
  assert.equal(first, second);
  assert.equal(calls.length, 1);
  assert.match(calls[0][0], /--no-session-persistence .*--model claude-opus-5-6\[1m\]$/);
  await read(host({ cwd: "/work", model: "a & calc", persistence: { provider: "claude", sessionId: session } }), "c");
  assert.doesNotMatch(calls[1][0], /calc|--model/);
});
test("A command that hangs is stopped", async () => {
  await assert.rejects(run(["-e", process.platform === "win32" ? "\"setTimeout(()=>{},9000)\"" : "setTimeout(()=>{},9000)"], process.cwd(), 300, "node"), /too long/);
});
