import { rankedModels } from "./shared/routing";
import { canName, categoryTitle, initialTitle } from "./server/title";
import { contextTitlesEnabled, renameNewAgent } from "./server/classify";
import { questions } from "./shared/questions";
import { messageTimes, questionTracker } from "./server/questions";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { classifyMissing, classifyOne, classifySettings, listChatModels, listModels, routeChat } from "./shared/classify";
import { type PaseoApi, chooseChat, classify, suggestTitle, listProviders, mergeBrands, resolveModel } from "./server/classify";

export default function contribute(server: PluginServerContext) {
	const settings = server.registerSettings(classifySettings);
	const read = async () => {
		const state = await settings.read();
		return state.status === "ready" ? state.values : { auto: false, aiTitle: false, autoTitle: false, provider: "", model: "" };
	};
	const running = new Set<string>();

	// Reserve before the first await. Bulk, turn hooks and explicit writes share the same guard.
	async function classifyWorkspace(paseo: PaseoApi, id: string, mode: "auto" | "batch" | "preview") {
		if (running.has(id)) return null;
		running.add(id);
		try {
			const config = await read();
			if (mode === "auto" && !config.auto) return null;
			const handle = paseo.workspaces.ref(id);
			const before = handle.current() ?? await handle.refresh();
			if (!before || (mode !== "preview" && !eligible(before.metadata))) return null;
			const original = signature(before.metadata);
			const choice = await resolveModel(paseo, config);
			const found = await classify(paseo, id, choice);
			const result = { category: found.category, brand: mergeBrands(found.brand, before.metadata?.brand), model: choice.label };
			if (mode === "preview") return result;

			const latest = await read();
			if ((mode === "auto" && !latest.auto) || latest.provider !== config.provider || latest.model !== config.model) return null;
			const current = await handle.refresh();
			if (!current || !eligible(current.metadata) || original !== signature(current.metadata)) return null;
			await handle.setMetadata({ category: result.category, brand: result.brand, classifiedBy: choice.model });
			return result;
		} finally {
			running.delete(id);
		}
	}

	server.handle(listChatModels, async (_input, { paseo }) => {
		const providers = await listProviders(paseo, "chat");
		return providers.flatMap(p => p.models.map(m => ({
			provider: p.id, model: m.id, label: p.label + " · " + m.label,
		})));
	});
	server.handle(listModels, async (_input, { paseo }) => {
		const providers = await listProviders(paseo);
		const ranked = rankedModels(providers);
		return { providers, ranked, lightest: ranked[0] ?? null };
	});
	server.handle(routeChat, async (input, {paseo}) => {
		const selected = await resolveModel(paseo, await read());
		if (selected.provider !== input.provider || selected.model !== input.model) throw new Error("RADAR_noModel");
		return chooseChat(paseo, selected, input);
	});
	server.handle(classifyOne, async ({ workspaceId, apply }, { paseo }) => {
		const result = await classifyWorkspace(paseo, workspaceId, apply ? "batch" : "preview");
		if (!result) throw new Error("RADAR_unavailable");
		return result;
	});
	server.handle(classifyMissing, async (_input, { paseo }) => {
		const list = await paseo.workspaces.list();
		let done = 0, failed = 0, skipped = 0;
		for (const ws of list.entries) {
			try {
				if (await classifyWorkspace(paseo, ws.id, "batch")) done++;
				else skipped++;
			} catch { failed++; }
		}
		return { done, failed, skipped };
	});

	server.handle(questions, async (_, { paseo, push, signal }) => {
		const pending = questionTracker();
		const list = await paseo.agents.list({ subscribe: {} });
		const release = () => { void list.subscription.release().catch(() => {}); };
		if (signal.aborted) { release(); return; }
		const sent = messageTimes();
		const track = (agent: (typeof list.entries)[number]["agent"]) => {
			const requestsChanged = pending.update(agent.id, agent.pendingPermissions);
			const timeChanged = sent.update(agent.id, agent.background || agent.archivedAt ? null : agent.lastUserMessageAt);
			return requestsChanged || timeChanged;
		};
		for (const { agent } of list.entries) track(agent);
		const send = () => { void push({pending: pending.snapshot(), sent: sent.snapshot()}).catch(() => {}); };
		const stop = paseo.agents.subscribe(update => {
			if (update.subscriptionId && update.subscriptionId !== list.subscriptionId) return;
			if (update.kind === "upsert") {
				if (track(update.agent)) send();
			} else {
				const removed = sent.update(update.agentId, null);
				if (pending.update(update.agentId, []) || removed) send();
			}
		});
		send();
		return () => { stop(); release(); };
	});
	// Only consider creations seen by this plugin, never backfill existing conversations.
	const tabs = new Set<string>();
	const workspaces = new Set<string>();
	const cleanup = [
		server.addHook("workspace.create.after", async ({ workspace }) => {
			if (!workspace.untrusted) workspaces.add(workspace.id);
		}),
		server.addHook("workspace.archive.after", async ({ workspace }) => { workspaces.delete(workspace.id); }),
		server.addHook("agent.create.after", async ({ agent }) => {
			if (!agent.background && !agent.parentAgentId) tabs.add(agent.id);
		}),
		server.addHook("agent.close.after", async ({ agent }) => { tabs.delete(agent.id); }),
	];
	async function nameOnce(paseo: PaseoApi, id: string, workspaceId: string, turnId: string | null, tab: boolean, workspace: boolean) {
		if ((!tab && !workspace) || !turnId || !(await read()).autoTitle || await contextTitlesEnabled()) return;
		const ref = paseo.agents.ref(id);
		const history = await ref.timeline.refetch({ direction: "tail", limit: 1, wholeTurns: true, projection: "canonical" });
		const request = history.entries.find(entry => entry.turnId === turnId && entry.item.type === "user_message")?.item;
		if (request?.type !== "user_message") return;
		const result = initialTitle(request.text);
		const settings = await read();
		if (!result || !settings.autoTitle) return;
		if (settings.aiTitle && canName((await ref.refresh())?.agent.title, result.provisional)) {
			try {
				const choice = await resolveModel(paseo, settings);
				result.title = await suggestTitle(paseo, workspaceId, choice, result.provisional) ?? result.title;
			} catch { /* Keep the local title if the selected model is unavailable. */ }
			const latest = await read();
			if (!latest.autoTitle || !latest.aiTitle || latest.provider !== settings.provider || latest.model !== settings.model || await contextTitlesEnabled()) return;
		}
		const handle = paseo.workspaces.ref(workspaceId);
		const ws = await handle.refresh();
		if (!ws || ws.archivingAt || ws.background) return;
		const title = categoryTitle(result.title, ws.metadata?.category, result.provisional);
		const current = (await ref.refresh())?.agent;
		if (!current || current.archivedAt || current.activeTurn || current.workspaceId !== workspaceId) return;
		if (tab && canName(current.title, result.provisional) && current.title !== title) {
			await renameNewAgent(id, title);
		}
		if (workspace) {
			const latest = await handle.refresh();
			if (latest && !latest.archivingAt && !latest.background && canName(latest.title, result.provisional) && latest.title !== title)
				await handle.setTitle(title);
		}
	}
	const stop = server.addHook("agent.turn.after", async ({ agent, outcome, turnId }, { paseo }) => {
		if (outcome.kind !== "completed" || agent.background || agent.parentAgentId || !agent.workspaceId) return;
		// Claim the first turn before classification can yield to another turn.
		const tab = tabs.delete(agent.id);
		const workspace = workspaces.delete(agent.workspaceId);
		try {
			await classifyWorkspace(paseo, agent.workspaceId, "auto");
		} catch (error) {
			console.warn("[workspace-radar] Auto classification failed", error);
		}
		try {
			await nameOnce(paseo, agent.id, agent.workspaceId, turnId, tab, workspace);
		} catch {
			console.warn("[mira] Skipped automatic naming. Could not verify the title or host.");
		}
	});
	return () => { stop(); for (const remove of cleanup) remove(); };
}

type Metadata = Readonly<Record<string, unknown>> | null | undefined;
function eligible(meta: Metadata) {
	return meta?.classifiedBy !== "manual" && !(Array.isArray(meta?.category) && meta.category.length);
}

function signature(meta: Metadata) {
	return JSON.stringify([meta?.category, meta?.brand, meta?.icon, meta?.classifiedBy]);
}
