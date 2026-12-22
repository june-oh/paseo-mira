import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { type PaseoApi, resolveModel } from "./classify";

const folder = join(process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo"), "mira-btw");
let pending: Promise<unknown> = Promise.resolve();

// One open "by the way" chat in its own workspace. Calls run in order so two taps make one chat.
export function btwChat(paseo: PaseoApi, settings: Parameters<typeof resolveModel>[1], fresh: boolean) {
	const next = pending.catch(() => {}).then(() => ensure(paseo, settings, fresh));
	pending = next;
	return next;
}

async function ensure(paseo: PaseoApi, settings: Parameters<typeof resolveModel>[1], fresh: boolean) {
	const agents = await paseo.agents.list();
	const open = agents.entries.map(entry => entry.agent)
		.filter(agent => agent.labels?.mira === "btw" && !agent.archivedAt)
		.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
	if (open && !fresh) return { agentId: open.id, createdAt: open.createdAt, previousId: null };
	await mkdir(folder, { recursive: true });
	const spaces = await paseo.workspaces.list();
	const found = spaces.entries.find(ws => ws.title === "BTW" || ws.name === "mira-btw");
	const workspace = found ? paseo.workspaces.ref(found.id)
		: await paseo.workspaces.create({ source: { kind: "directory", path: folder }, title: "BTW" });
	const choice = await resolveModel(paseo, settings);
	const chat = await workspace.agents.create({
		config: { provider: choice.provider + "/" + choice.model },
		title: "[BTW] 바이더웨이", labels: { mira: "btw" },
	});
	return { agentId: chat.id, createdAt: new Date().toISOString(), previousId: open?.id ?? null };
}
