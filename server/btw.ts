import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { type PaseoApi, listProviders, resolveModel } from "./classify";
import { quickModel, rankedModels } from "../shared/routing";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// One open "by the way" chat in its own workspace. Calls run in order so two taps make one chat.
// The model picked in settings, or the lightest one. A picked model that is gone falls back to the lightest.
export async function btwChoice(paseo: PaseoApi, picked: string) {
	const slash = picked.indexOf("/");
	if (slash > 0) {
		try { return await resolveModel(paseo, { provider: picked.slice(0, slash), model: picked.slice(slash + 1) }); }
		catch { /* Use the lightest model below. */ }
	}
	return resolveModel(paseo, { provider: "", model: "" });
}

type Picked = { btwModel: string; btwFast: boolean };
export function btwChat(paseo: PaseoApi, picked: Picked, title: string, fresh: boolean) {
	const next = pending.catch(() => {}).then(() => ensure(paseo, picked, title, fresh));
	pending = next;
	return next;
}

async function ensure(paseo: PaseoApi, { btwModel: picked, btwFast }: Picked, title: string, fresh: boolean) {
	const agents = await paseo.agents.list();
	const open = agents.entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
	const quick = btwFast ? quickModel(rankedModels(await listProviders(paseo))) : null;
	const choice = quick ?? await btwChoice(paseo, picked);
	// Reuse the open chat. Only a model picked in settings that differs from it starts another one.
	// The box switches models inside the open chat, so "faster" needs a new one only for another provider.
	const changed = open && (quick ? open.provider !== choice.provider
		: picked && (open.provider !== choice.provider || open.model !== choice.model));
	if (open && !fresh && !changed) return { agentId: open.id, createdAt: open.createdAt, provider: open.provider, previousId: null };
	await mkdir(folder, { recursive: true });
	const spaces = await paseo.workspaces.list();
	const found = spaces.entries.find(ws => ws.metadata?.mira === "btw" || ws.id === open?.workspaceId || ws.workspaceDirectory === folder);
	const workspace = found ? paseo.workspaces.ref(found.id)
		: await paseo.workspaces.create({ source: { kind: "directory", path: folder }, title });
	await workspace.setMetadata({ mira: "btw" }).catch(() => { /* Older hosts: the open chat still finds the workspace. */ });
	const chat = await workspace.agents.create({
		config: { provider: choice.provider + "/" + choice.model, ...(quick?.thinking ? { thinkingOptionId: quick.thinking } : {}) },
		title: "[BTW] " + title, labels: { mira: "btw" },
	});
	if (changed && !fresh) await paseo.agents.ref(open.id).archive().catch(() => {});
	return { agentId: chat.id, createdAt: new Date().toISOString(), provider: choice.provider, previousId: open?.id ?? null };
}
