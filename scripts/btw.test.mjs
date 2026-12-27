import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
registerHooks({ resolve(name, context, next) {
  if (name === "./classify") return { url: "data:text/javascript," + encodeURIComponent('export const resolveModel=async()=>({provider:"claude",model:"claude-haiku-5-5"});export const listProviders=async()=>[{id:"claude",label:"Claude",models:[{id:"claude-haiku-5-5",label:"Haiku"},{id:"claude-sonnet-5-6",label:"Sonnet"}]}]'), shortCircuit: true };
  return next(name === "./cache" ? "./cache.ts" : name === "../shared/routing" ? "../shared/routing.ts" : name, context);
} });
process.env.PASEO_HOME = (await import("node:fs")).mkdtempSync((await import("node:path")).join((await import("node:os")).tmpdir(), "mira-btw-"));
const { BRIEF, btwChat, chatTitle, isOld } = await import("../server/btw.ts");

const DAY = 86_400_000, ago = days => new Date(Date.now() - days * DAY).toISOString();
const side = (id, days, labels = {}, status = "idle") => ({ id, provider: "claude", status, createdAt: ago(days), updatedAt: ago(days), lastUserMessageAt: ago(days), workspaceId: "w", labels: { mira: "btw", ...labels } });
function host(chats) {
  const log = { made: [], archived: [] };
  return { log, paseo: {
    providers: { snapshot: async () => ({ entries: [{ provider: "claude", modes: [{ id: "default" }, { id: "bypassPermissions", isUnattended: true }] }] }) },
    agents: { list: async () => ({ entries: chats.map(agent => ({ agent })) }), ref: id => ({ archive: async () => { log.archived.push(id); } }) },
    workspaces: { list: async () => ({ entries: [{ id: "w", metadata: { mira: "btw" } }] }), ref: () => ({ setMetadata: async () => {}, agents: { create: async input => { log.made.push(input); return { id: "new" }; } } }) },
  } };
}
const ask = (paseo, more = {}) => btwChat(paseo, { btwModel: "" }, { title: "Side questions", question: "Why is the sky blue?", fast: false, follow: null, ...more });

test("Each question gets a chat of its own, on the right model from the start", async () => {
  const { paseo, log } = host([side("a", 0)]);
  assert.equal((await ask(paseo)).agentId, "new");
  assert.deepEqual(log.made[0], { config: { provider: "claude/claude-haiku-5-5", thinkingOptionId: "off", systemPrompt: BRIEF }, title: "[BTW] Why is the sky blue?", labels: { mira: "btw", miraOne: "1" } });
  await ask(paseo, { fast: true });
  assert.deepEqual(log.made[1].config, { provider: "claude/claude-sonnet-5-6", thinkingOptionId: "low", systemPrompt: BRIEF });
});
test("A follow-up stays in the chat of its answer, and a chat that is gone gets a new one", async () => {
  const { paseo, log } = host([side("a", 0)]);
  assert.deepEqual(await ask(paseo, { follow: "a" }).then(chat => [chat.agentId, chat.fresh]), ["a", false]);
  assert.equal(log.made.length, 0);
  assert.equal((await ask(paseo, { follow: "gone" })).agentId, "new");
});
test("One question leaves the list after a day, and a side chat that went on after a week", async () => {
  const one = { miraOne: "1" }, wentOn = (id, days) => ({ ...side(id, days, one), createdAt: ago(days + 0.1) });
  const { paseo, log } = host([side("old", 1.5, one), side("fresh", 0.9, one), side("busy", 9, one, "running"), wentOn("talk", 6), wentOn("done", 8), side("long", 30)]);
  await ask(paseo);
  await new Promise(done => setTimeout(done, 5));
  assert.deepEqual(log.archived.sort(), ["done", "old"]);
  assert.equal(isOld(side("x", 2, one)), true);
});
test("A side question never asks only when the user chose that", async () => {
  const { paseo, log } = host([]);
  await ask(paseo);
  await btwChat(paseo, { btwModel: "", btwFree: true }, { title: "T", question: "Q", fast: false, follow: null });
  assert.deepEqual(log.made.map(chat => chat.config.modeId), [undefined, "bypassPermissions"]);
});
test("The title is the start of the question", () => {
  assert.equal(chatTitle(" a\n b ", "T"), "[BTW] a b");
  assert.equal(Array.from(chatTitle("가".repeat(60), "T")).length, 46);
  assert.equal(chatTitle("", "T"), "[BTW] T");
});

test("An immediate follow-up keeps its chat for a week", () => {
  const followed = days => ({ ...side("a", days, { miraOne: "1" }), metadata: { miraFollowed: true } });
  assert.equal(isOld(followed(2)), false);
  assert.equal(isOld(followed(8)), true);
});
