import type { PluginServerContext } from "@getpaseo/plugin/server";
import { classifyMissing, classifyOne, classifySettings, listModels } from "./shared/classify";
import { type PaseoApi, classify, lightest, listProviders, mergeBrands, resolveModel } from "./server/classify";

export default function contribute(server: PluginServerContext) {
	const settings = server.registerSettings(classifySettings);
	const read = async () => {
		const state = await settings.read();
		return state.status === "ready" ? state.values : { auto: false, provider: "", model: "" };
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

	server.handle(listModels, async (_input, { paseo }) => {
		const providers = await listProviders(paseo);
		return { providers, lightest: lightest(providers) };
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

	return server.addHook("agent.turn.after", async ({ agent, outcome }, { paseo }) => {
		if (outcome.kind !== "completed" || agent.background || agent.parentAgentId || !agent.workspaceId) return;
		try {
			await classifyWorkspace(paseo, agent.workspaceId, "auto");
		} catch (error) {
			console.warn("[workspace-radar] Auto classification failed", error);
		}
	});
}

type Metadata = Readonly<Record<string, unknown>> | null | undefined;
function eligible(meta: Metadata) {
	return meta?.classifiedBy !== "manual" && !(Array.isArray(meta?.category) && meta.category.length);
}

function signature(meta: Metadata) {
	return JSON.stringify([meta?.category, meta?.brand, meta?.icon, meta?.classifiedBy]);
}
