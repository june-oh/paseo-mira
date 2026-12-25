import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { isCold } from "./cache";
import { type PaseoApi, resolveModel } from "./classify";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// The "by the way" chats, in their own workspace. There is one, and more only while questions overlap. Calls run in order so two taps make one chat.
// The model picked in settings, or the lightest one. A picked model that is gone falls back to the lightest.
export async function btwChoice(paseo: PaseoApi, picked: string) {
	const slash = picked.indexOf("/");
	if (slash > 0) {
		try { return await resolveModel(paseo, { provider: picked.slice(0, slash), model: picked.slice(slash + 1) }); }
		catch { /* Use the lightest model below. */ }
	}
	return resolveModel(paseo, { provider: "", model: "" });
}

type Picked = { btwModel: string };
export function btwChat(paseo: PaseoApi, picked: Picked, title: string, fresh: boolean, busy: readonly string[] = []) {
	const next = pending.catch(() => {}).then(() => ensure(paseo, picked, title, fresh, busy));
	pending = next;
	return next;
}

async function ensure(paseo: PaseoApi, { btwModel: picked }: Picked, title: string, fresh: boolean, busy: readonly string[]) {
	const agents = await paseo.agents.list();
	const chats = agents.entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
	// A chat that still answers cannot take the next question, so that one goes to another chat. The chat that
	// answered last comes first, because the next question is often about that answer.
	const free = chats.filter(agent => !busy.includes(agent.id) && agent.status !== "running" && agent.status !== "initializing");
	const open = free[0];
	const choice = await btwChoice(paseo, picked);
	// Reuse the open chat. The box changes the model inside it, so only another provider picked in
	// settings starts a new one. The rabbit never does.
	const changed = open && picked && open.provider !== choice.provider;
	if (open && !fresh && !changed) return { agentId: open.id, createdAt: open.createdAt, provider: open.provider, previousId: null, cold: await isCold(open).catch(() => false) };
	await mkdir(folder, { recursive: true });
	const spaces = await paseo.workspaces.list();
	const found = spaces.entries.find(ws => ws.metadata?.mira === "btw" || ws.id === chats[0]?.workspaceId || ws.workspaceDirectory === folder);
	const workspace = found ? paseo.workspaces.ref(found.id)
		: await paseo.workspaces.create({ source: { kind: "directory", path: folder }, title });
	await workspace.setMetadata({ mira: "btw" }).catch(() => { /* Older hosts: the open chat still finds the workspace. */ });
	const chat = await workspace.agents.create({
		config: { provider: choice.provider + "/" + choice.model },
		title: "[BTW] " + title, labels: { mira: "btw" },
	});
	if (changed && !fresh) await paseo.agents.ref(open.id).archive().catch(() => {});
	return { agentId: chat.id, createdAt: new Date().toISOString(), provider: choice.provider, previousId: chats[0]?.id ?? null, cold: false };
}
