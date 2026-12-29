import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { isCold } from "./cache";
import { type PaseoApi, listProviders, resolveModel } from "./classify";
import { lightModel, planModel, quickModel, rankedModels } from "../shared/routing";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// Serialize chat creation so concurrent questions share one workspace.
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

// A short first answer is a preference. Never bind a working session to sidebar rules.
export const BRIEF = "For a simple first question in the narrow sidebar, prefer a short direct answer. For follow-ups, detailed requests, or project work, respond normally with all necessary detail.";
const ARCHIVE_AFTER = 12 * 60 * 60 * 1000;
/** Marks a chat that holds one question, so the tidying never touches an older side chat or one of the user's. */
const ONE = "miraOne";

async function ensure(paseo: PaseoApi, { btwModel: picked, btwFree }: Picked, { title, question, fast, follow }: Input) {
	const chats = (await paseo.agents.list()).entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
	const before = follow ? chats.find(agent => agent.id === follow) : undefined;
	if (before) {
		// Protect the conversation even if the next turn times out or is interrupted.
		if (!before.metadata?.miraFollowed) await paseo.agents.ref(before.id).setMetadata({ miraFollowed: true }).catch(() => {});
		return { agentId: before.id, provider: before.provider, cold: await isCold(before).catch(() => false), fresh: false, label: "" };
	}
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
	void tidy(paseo, chats).catch(() => {});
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

type Side = {
	id: string; status: string; updatedAt: string; lastUserMessageAt?: string | null;
	waitingOn?: number | null; backgroundWork?: { count: number };
	pendingPermissions?: readonly unknown[]; archivedAt?: string | null;
	metadata?: Record<string, unknown> | null; labels?: Record<string, string> | null;
};

/** Only candidates. Verify the actual number of questions before archiving. */
export function isOld(agent: Side, now = Date.now()) {
	if (agent.archivedAt || agent.labels?.mira !== "btw" || agent.labels[ONE] !== "1" || agent.metadata?.miraWork === true || agent.metadata?.miraFollowed === true) return false;
	if (agent.status !== "idle" && agent.status !== "closed") return false;
	if (agent.pendingPermissions?.length || (agent.waitingOn ?? 0) > 0 || (agent.backgroundWork?.count ?? 0) > 0) return false;
	return now - Math.max(Date.parse(agent.updatedAt), Date.parse(agent.lastUserMessageAt ?? agent.updatedAt)) >= ARCHIVE_AFTER;
}

const checking = new Set<string>();
export async function tidy(paseo: PaseoApi, chats: readonly Side[]) {
	let archived = 0;
	const candidates = chats.filter(chat => isOld(chat));
	for (const chat of candidates) {
		if (checking.has(chat.id)) continue;
		checking.add(chat.id);
		try {
			const ref = paseo.agents.ref(chat.id);
			// Older clients did not mark quick follow-ups or messages sent in the full chat.
			const page = await ref.timeline.refetch({ direction: "tail", limit: 128, projection: "canonical" });
			if (page.error || page.hasOlder || page.hasNewer || page.retirements?.length || page.activeSegmentStartSeq) continue;
			if (page.entries.filter(entry => entry.item.type === "user_message").length !== 1) continue;
			const latest = (await ref.refresh())?.agent;
			if (latest && latest.updatedAt === chat.updatedAt && isOld(latest)) {
				await ref.archive();
				archived++;
			}
		} catch { /* Leave the chat alone if the host cannot confirm it is safe to archive. */ }
		finally { checking.delete(chat.id); }
	}
	console.info("[mira] Side chat cleanup: " + archived + " archived out of " + candidates.length + " candidates");
	return archived;
}
