import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
registerHooks({ resolve(name, context, next) {
  if (name === "./classify") return { url: "data:text/javascript," + encodeURIComponent('export const resolveModel=async()=>({provider:"claude",model:"claude-haiku-5-5"});export const listProviders=async()=>[{id:"claude",label:"Claude",models:[{id:"claude-haiku-5-5",label:"Haiku"},{id:"claude-sonnet-5-6",label:"Sonnet"}]}]'), shortCircuit: true };
  return next(name === "./cache" ? "./cache.ts" : name === "../shared/routing" ? "../shared/routing.ts" : name, context);
} });
process.env.PASEO_HOME = (await import("node:fs")).mkdtempSync((await import("node:path")).join((await import("node:os")).tmpdir(), "mira-btw-"));
const { BRIEF, btwChat, chatTitle, isOld, tidy } = await import("../server/btw.ts");

const DAY = 86_400_000, ago = days => new Date(Date.now() - days * DAY).toISOString();
const side = (id, days, labels = {}, status = "idle") => ({ id, provider: "claude", status, createdAt: ago(days), updatedAt: ago(days), lastUserMessageAt: ago(days), workspaceId: "w", labels: { mira: "btw", ...labels } });
function host(chats) {
  const log = { made: [], archived: [] };
  return { log, paseo: {
    providers: { snapshot: async () => ({ entries: [{ provider: "claude", modes: [{ id: "default" }, { id: "bypassPermissions", isUnattended: true }] }] }) },
    agents: { list: async () => ({ entries: chats.map(agent => ({ agent })) }), ref: id => ({
      setMetadata: async patch => { chats.find(a => a.id === id).metadata = patch; },
      refresh: async () => ({agent: chats.find(a => a.id === id)}),
      timeline: { refetch: async () => ({hasOlder:false,hasNewer:false,entries:Array.from({length:chats.find(a => a.id === id).questions ?? 1},()=>({item:{type:"user_message"}}))}) },
      archive: async () => { log.archived.push(id); } }) },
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
test("Only a single question can be archived after 12 hours", async () => {
  const one = { miraOne: "1" }, wentOn = (id, days) => ({ ...side(id, days, one), createdAt: ago(days + 0.1), questions: 2 });
  const { paseo, log } = host([side("old", 1.5, one), side("fresh", 0.49, one), side("busy", 9, one, "running"), wentOn("talk", 6), wentOn("done", 8), side("long", 30)]);
  await ask(paseo);
  await new Promise(done => setTimeout(done, 5));
  assert.deepEqual(log.archived.sort(), ["old"]);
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

test("An immediate follow-up keeps its chat indefinitely", () => {
  const followed = days => ({ ...side("a", days, { miraOne: "1" }), metadata: { miraFollowed: true } });
  assert.equal(isOld(followed(2)), false);
  assert.equal(isOld(followed(365)), false);
});

test("do not auto-archive an old side chat with unfinished work", () => {
  const old = side("busy", 9, {miraOne:"1"});
  assert.equal(isOld({...old, waitingOn:1, backgroundWork:{count:0}}), false);
  assert.equal(isOld({...old, backgroundWork:{count:1}}), false);
  assert.equal(isOld({...old, waitingOn:0}), true);
});

test("cleanup checks beyond the first ten while protecting follow-ups", async () => {
  const list = Array.from({length: 13}, (_, i) => ({ ...side(String(i), 0.51, {miraOne:"1"}), questions:i === 11 ? 2 : 1 }));
  const {paseo, log} = host(list);
  assert.equal(await tidy(paseo, list), 12);
  assert.equal(log.archived.includes("11"), false);
  assert.equal(log.archived.includes("12"), true);
});

test("12 hours since the most recent activity, including a pending request", () => {
  const chat = side("one", 2, {miraOne:"1"});
  const now = Date.parse(chat.updatedAt) + DAY / 2;
  assert.equal(isOld(chat, now - 1), false);
  assert.equal(isOld(chat, now), true);
  assert.equal(isOld({...chat, lastUserMessageAt:ago(0)}, now), false);
  assert.equal(isOld({...chat, pendingPermissions:[{}]}, now), false);
  assert.equal(isOld({...chat, waitingOn:0, backgroundWork:{count:1}}, now), false);
  assert.equal(isOld({...chat, status:"initializing"}, now), false);
});

test("a follow-up is protected before the answer comes back", async () => {
  const chat = side("again", 30, {miraOne:"1"});
  const {paseo} = host([chat]);
  await ask(paseo, {follow:chat.id});
  assert.equal(chat.metadata.miraFollowed, true);
  assert.equal(isOld(chat), false);
});

test("skip incomplete history, quick follow-ups and jobs started during cleanup", async () => {
  const chats = ["partial","quick","busy","missing","one"].map(id=>side(id, 3, {miraOne:"1"}));
  const {paseo, log} = host(chats);
  const ref = paseo.agents.ref;
  const checked = Promise.withResolvers();
  paseo.agents.ref = id => {
    const target = ref(id);
    const chat = chats.find(c => c.id === id);
    target.timeline.refetch = async () => {
      if (id === "missing") throw Error("offline");
      if (id === "busy") chat.waitingOn = 1;
      const item = {type:"user_message"};
      return {hasOlder:id === "partial",hasNewer:false,entries:id === "quick" ? [{item},{item}] : [{item}]};
    };
    if (id === "one") target.archive = async () => {log.archived.push(id); checked.resolve();};
    return target;
  };
  await ask(paseo);
  await checked.promise;
  assert.deepEqual(log.archived, ["one"]);
});

test("working in the original session protects it from expiry", () => {
  assert.equal(isOld({...side("work", 21, {miraOne:"1"}), metadata:{miraWork:true}}), false);
  assert.doesNotMatch(BRIEF, /at most|do not load|do not use/i);
});
