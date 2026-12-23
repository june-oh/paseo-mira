import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { type PaseoApi, resolveModel } from "./classify";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// One open "by the way" chat in its own workspace. Calls run in order so two taps make one chat.
export function btwChat(paseo: PaseoApi, fresh: boolean) {
	const next = pending.catch(() => {}).then(() => ensure(paseo, fresh));
	pending = next;
	return next;
}

async function ensure(paseo: PaseoApi, fresh: boolean) {
	const agents = await paseo.agents.list();
	const open = agents.entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
	if (open && !fresh) return { agentId: open.id, createdAt: open.createdAt, provider: open.provider, previousId: null };
	await mkdir(folder, { recursive: true });
	const spaces = await paseo.workspaces.list();
	const found = spaces.entries.find(ws => ws.metadata?.mira === "btw" || ws.id === open?.workspaceId || ws.workspaceDirectory === folder);
	const workspace = found ? paseo.workspaces.ref(found.id)
		: await paseo.workspaces.create({ source: { kind: "directory", path: folder }, title: "BTW" });
	await workspace.setMetadata({ mira: "btw" }).catch(() => { /* Older hosts: the open chat still finds the workspace. */ });
	// Side questions always go to the cheapest, fastest model, whatever the shared setting is.
	const choice = await resolveModel(paseo, { provider: "", model: "" });
	const chat = await workspace.agents.create({
		config: { provider: choice.provider + "/" + choice.model },
		title: "[BTW] By the way", labels: { mira: "btw" },
	});
	return { agentId: chat.id, createdAt: new Date().toISOString(), provider: choice.provider, previousId: open?.id ?? null };
}
