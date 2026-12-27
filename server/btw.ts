import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { isCold } from "./cache";
import { type PaseoApi, listProviders, resolveModel } from "./classify";
import { lightModel, planModel, quickModel, rankedModels } from "../shared/routing";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// The "by the way" chats, in their own workspace. Each question gets a chat of its own, so it does not carry the
// questions before it. Calls run in order, so two questions do not make two workspaces.
// The model picked in settings, or the lightest one. A picked model that is gone falls back to the lightest.
export async function btwChoice(paseo: PaseoApi, picked: string) {
	const slash = picked.indexOf("/");
	if (slash > 0) {
		try { return await resolveModel(paseo, { provider: picked.slice(0, slash), model: picked.slice(slash + 1) }); }
		catch { /* Use the lightest model below. */ }
	}
	return resolveModel(paseo, { provider: "", model: "" });
}

type Picked = { btwModel: string; btwFree?: boolean };
type Input = { title: string; question: string; fast: boolean; follow: string | null };
export function btwChat(paseo: PaseoApi, picked: Picked, input: Input) {
	const next = pending.catch(() => {}).then(() => ensure(paseo, picked, input));
	pending = next;
	return next;
}

// Skills load in each new chat. Without this, a small question can start one and then wait for an approval.
export const BRIEF = "This chat answers one quick side question. Answer directly and keep it short. Do not load or use skills, even if other instructions say that you must. Use a tool only when the question needs a fact that you cannot know. "
	+ "The user reads the answer in a narrow sidebar. The first line is the answer itself, in one plain sentence. If that is enough, stop there. Otherwise add at most five short sentences or bullets. "
	+ "Write plain Markdown only: no ```ui or ```app blocks, no tables, no headings, no cards, even if other instructions ask for them. Give paths, ids and commands only when the user asks for them.";
const DAY = 24 * 60 * 60 * 1000;
/** Marks a chat that holds one question, so the tidying never touches an older side chat or one of the user's. */
const ONE = "miraOne";

async function ensure(paseo: PaseoApi, { btwModel: picked, btwFree }: Picked, { title, question, fast, follow }: Input) {
	const chats = (await paseo.agents.list()).entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
	const before = follow ? chats.find(agent => agent.id === follow) : undefined;
	if (before) return { agentId: before.id, provider: before.provider, cold: await isCold(before).catch(() => false), fresh: false, label: "" };
	const choice = await btwChoice(paseo, picked);
	const own = rankedModels(await listProviders(paseo)).filter(model => model.provider === choice.provider);
	// A new chat has nothing to go back to, so it starts on the model it keeps.
	const { to } = planModel({ fast, now: { model: "", thinking: null }, quick: quickModel(own), light: lightModel(own), back: null, cold: true, picked: picked ? choice.model : "" });
	const start = to ?? { model: choice.model, thinking: null };
	// Each question is a new chat, so a mode picked in an earlier one does not carry over.
	const mode = btwFree ? await freeMode(paseo, choice.provider) : undefined;
	await mkdir(folder, { recursive: true });
	const spaces = await paseo.workspaces.list();
	const found = spaces.entries.find(ws => ws.metadata?.mira === "btw" || ws.id === chats[0]?.workspaceId || ws.workspaceDirectory === folder);
	const workspace = found ? paseo.workspaces.ref(found.id)
		: await paseo.workspaces.create({ source: { kind: "directory", path: folder }, title });
	await workspace.setMetadata({ mira: "btw" }).catch(() => { /* Older hosts: the open chat still finds the workspace. */ });
	const chat = await workspace.agents.create({
		config: { provider: choice.provider + "/" + start.model, ...(start.thinking ? { thinkingOptionId: start.thinking } : {}), ...(mode ? { modeId: mode } : {}), systemPrompt: BRIEF },
		title: chatTitle(question, title), labels: { mira: "btw", [ONE]: "1" },
	});
	void tidy(paseo, chats.filter(agent => isOld(agent))).catch(() => {});
	return { agentId: chat.id, provider: choice.provider, cold: false, fresh: true, label: own.find(model => model.model === start.model)?.label ?? start.model };
}

/** The mode of a provider that never asks, such as Bypass in Claude. Without one, the chat keeps its normal mode. */
async function freeMode(paseo: PaseoApi, provider: string) {
	const { entries } = await paseo.providers.snapshot();
	return entries.find(entry => entry.provider === provider)?.modes?.find(mode => mode.isUnattended)?.id;
}

export function chatTitle(question: string, title: string) {
	const line = Array.from(question.replace(/\s+/g, " ").trim());
	return "[BTW] " + (line.length > 40 ? line.slice(0, 39).join("") + "…" : line.join("") || title);
}

type Side = { metadata?: Record<string, unknown> | null; id: string; status: string; createdAt: string; updatedAt: string; lastUserMessageAt?: string | null; labels?: Record<string, string> | null };
/** One question from yesterday, or a side chat that went on and then rested for a week. */
export function isOld(agent: Side, now = Date.now()) {
	return agent.labels?.[ONE] === "1" && agent.status !== "running" && agent.status !== "initializing" && now - Date.parse(agent.updatedAt) > (wentOn(agent) ? 7 * DAY : DAY);
}

const wentOn = (agent: Side) => agent.metadata?.miraFollowed === true || Date.parse(agent.lastUserMessageAt ?? agent.createdAt) - Date.parse(agent.createdAt) > 30_000;

async function tidy(paseo: PaseoApi, chats: readonly Side[]) {
	for (const chat of chats.slice(0, 10)) await paseo.agents.ref(chat.id).archive();
}
