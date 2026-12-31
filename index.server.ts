import { requestIndex, startsWithRequest } from "./server/agentRequests";
import { archiveChildBatch, archiveConnection, cleanerIndex } from "./server/archiveChildBatch";
import { cleanerSettings, archiveChildren, cleanerOrigins } from "./shared/cleaner";
import { rankedModels } from "./shared/routing";
import { canName, categoryTitle, chatTopics, givenTitle, initialTitle, isTagged, needsWiderTitle } from "./server/title";

const DAY = 24 * 60 * 60 * 1000;
import { contextTitlesEnabled, renameNewAgent } from "./server/classify";
import { questions } from "./shared/questions";
import { messageTimes, questionTracker } from "./server/questions";
import { helperTracker, waitingTracker } from "./server/helpers";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { classifyMissing, classifyOne, classifySettings, listChatModels, listModels, retitleChat, retitleRaw, retitleWorkspace, routeChat, btwOpen, btwContext, btwNewSpace, btwRename } from "./shared/classify";
import { newSideWorkspace } from "./server/newSideWorkspace";
import { sideDraft } from "./shared/sideDraft";
import { btwChat, tidy } from "./server/btw";
import { pinSettings, previousChatSettings } from "./shared/classify";
import { seenMarks, seenSettings } from "./shared/seen";
import { checkOff, noticeOf, noticeTracker } from "./server/seen";
import { replyPrompt } from "./shared/followup";
import { lastAnswer } from "./shared/reply";
import { answerItem, replySearch } from "./shared/replySource";
import { ANSWER_ROW, rowFor } from "./shared/answerRow";
import { undoer } from "./server/undo";
import { undoPeek, undoRun } from "./shared/undo";
import { contextReader } from "./server/context";
import { contextDetail } from "./shared/context";
import { dictation } from "./server/dictate";
import { dictateEnd, dictatePush } from "./shared/dictate";
import { type PaseoApi, chooseChat, classify, suggestIcon, suggestTitle, suggestWorkspaceTitle, listProviders, mergeBrands, resolveModel } from "./server/classify";

export default function contribute(server: PluginServerContext) {
	const settings = server.registerSettings(classifySettings);
	server.registerSettings(pinSettings);
	server.registerSettings(previousChatSettings);
	server.registerSettings(cleanerSettings);
	let pool:ReturnType<typeof archiveConnection>|undefined;
	let index: ReturnType<typeof cleanerIndex> | undefined;
	const origins = (paseo:PaseoApi) => (index ??= cleanerIndex())(paseo);
	server.handle(cleanerOrigins, async (_, {paseo}) => Array.from(await origins(paseo), ([id,sender])=>({id,sender})));
	server.handle(archiveChildren, ({rows},{paseo}) => archiveChildBatch(pool ??= archiveConnection(),paseo,rows,origins));
	const seenStore = server.registerSettings(seenSettings);
	// Paseo has no public call that clears its own notice, and metadata on a chat would move that chat up the list.
	let marks: Record<string, string> = {};
	const seenListeners = new Set<() => void>();
	const marksReady = seenStore.read().then(state => { if (state.status === "ready") marks = state.values.chats; }).catch(() => {});
	seenStore.subscribe(state => {
		if (state.status !== "ready") return;
		marks = state.values.chats;
		for (const listener of seenListeners) listener();
	});
	const read = async () => {
		const state = await settings.read();
		return state.status === "ready" ? state.values : { auto: false, answerButtons: false, aiTitle: false, autoTitle: false, provider: "", model: "", btwModel: "", btwFree: false, btwFast: false };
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
		// Then the chats in use lately, four at a time. This outlasts one request, so the answer does not wait for it.
		const since = Date.now() - 14 * DAY;
		const queue = (await paseo.agents.list()).entries.map(entry => entry.agent).filter(agent => !agent.archivedAt && !agent.background
			&& !(agent as {parentAgentId?: string | null}).parentAgentId && agent.workspaceId && Date.parse(agent.updatedAt ?? "") >= since).slice(0, 60);
		const next = async (): Promise<void> => {
			const agent = queue.shift();
			if (!agent) return;
			await markChat(paseo, agent.id, true).catch(() => console.warn("[mira] Skipped a chat icon."));
			return next();
		};
		void Promise.all([next(), next(), next(), next()]);
		return { done, failed, skipped };
	});

	// Pick an icon once per chat. A picked one stays, whether the model or the user chose it.
	const marking = new Set<string>();
	async function markChat(paseo: PaseoApi, id: string, force: boolean) {
		if (marking.has(id)) return false;
		marking.add(id);
		try {
			const settings = await read();
			if (!force && !settings.auto) return false;
			const ref = paseo.agents.ref(id);
			const before = (await ref.refresh())?.agent;
			if (!before?.workspaceId || !before.title || before.archivedAt || before.background || before.labels?.mira || before.metadata?.miraIcon) return false;
			// The only chat in a workspace shows the workspace's icon, so it needs none of its own.
			const mates = (await paseo.agents.list()).entries.filter(({ agent }) => agent.workspaceId === before.workspaceId
				&& !agent.archivedAt && !agent.background && !(agent as {parentAgentId?: string | null}).parentAgentId);
			if (mates.length < 2) return false;
			const text = await firstRequest(paseo, id);
			// initialTitle returns nothing for a request that may hold a secret. The title alone goes out then.
			const icon = await suggestIcon(paseo, before.workspaceId, await resolveModel(paseo, settings), before.title, text ? initialTitle(text)?.request ?? null : null);
			const latest = (await ref.refresh())?.agent;
			if (!icon || !latest || latest.metadata?.miraIcon) return false;
			await ref.setMetadata({ miraIcon: icon });
			return true;
		} finally {
			marking.delete(id);
		}
	}

	// One watch for the whole plugin, so closing the list does not lose track of helpers.
	const helpers = helperTracker();
	const helperListeners = new Set<() => void>();
	let helperWatch: ReturnType<PaseoApi["observeEvents"]> | null = null;
	function watchHelpers(paseo: PaseoApi) {
		if (helperWatch) return;
		let watch: ReturnType<PaseoApi["observeEvents"]>;
		try { watch = helperWatch = paseo.observeEvents(["agent.provider_subagents.update"]); }
		catch { return; /* The rest of Mira works without it. */ }
		const changed = () => { for (const listener of helperListeners) listener(); };
		const failed = () => {
			if (helperWatch !== watch) return;
			helperWatch = null;
			void watch.release().catch(() => {});
			if (helpers.reset()) changed();
		};
		watch.subscribe({
			snapshot: () => { if (helpers.reset()) changed(); },
			update: message => { if (message.type === "agent.provider_subagents.update" && helpers.update(message.payload)) changed(); },
			error: failed,
		});
		watch.ready.catch(failed);
	}

	server.handle(seenMarks, async ({ checks }, { paseo }) => {
		await marksReady;
		return { chats: checkOff(marks, (await paseo.agents.list()).entries.map(entry => entry.agent), checks) };
	});

	let checkedSideChats = false;
	const requestedAt = new Map<string,string>();
	server.handle(questions, async (_, { paseo, push, signal }) => {
		await marksReady;
		const pending = questionTracker();
		const waiting = waitingTracker();
		const list = await paseo.agents.list({ subscribe: {} });
		const release = () => { void list.subscription.release().catch(() => {}); };
		if (signal.aborted) { release(); return; }
		const sent = messageTimes();
		const notices = noticeTracker();
		const requests = requestIndex(async id => {
			const page = await paseo.agents.ref(id).timeline.refetch({direction:"after", limit:1, projection:"canonical"});
			return startsWithRequest(id, page);
		}, () => send(), signal, requestedAt);
		const track = (agent: (typeof list.entries)[number]["agent"]) => {
			const requestsChanged = pending.update(agent.id, agent.pendingPermissions);
			const timeChanged = sent.update(agent.id, agent.background || agent.archivedAt ? null : agent.lastUserMessageAt);
			const noticeChanged = notices.update(agent.id, agent.background || agent.archivedAt ? null : noticeOf(agent));
			const waitChanged = waiting.update(agent.id, agent.background || agent.archivedAt ? 0 : agent.waitingOn);
			return requests.track(agent) || requestsChanged || timeChanged || noticeChanged || waitChanged;
		};
		for (const { agent } of list.entries) track(agent);
		const send = () => { void push({pending: pending.snapshot(), ...waiting.snapshot(helpers.snapshot()), seen: notices.seen(marks), notices: notices.snapshot(), sent: sent.snapshot(), requested: requests.snapshot()}).catch(() => {}); };
		const stop = paseo.agents.subscribe(update => {
			if (update.subscriptionId && update.subscriptionId !== list.subscriptionId) return;
			if (update.kind === "upsert") {
				if (track(update.agent)) send();
			} else {
				const removed = sent.update(update.agentId, null);
				const ungrouped = requests.remove(update.agentId);
				const cleared = notices.update(update.agentId, null);
				const stopped = waiting.update(update.agentId, null);
				if (pending.update(update.agentId, []) || ungrouped || removed || cleared || stopped) send();
			}
		});
		helperListeners.add(send);
		seenListeners.add(send);
		watchHelpers(paseo);
		send();
		if (!checkedSideChats) {
			checkedSideChats = true;
			void tidy(paseo, list.entries.map(entry => entry.agent)).catch(() => { checkedSideChats = false; });
		}
		return () => { helperListeners.delete(send); seenListeners.delete(send); stop(); release(); };
	});
	// Name a chat while its title is still the raw first line. No in-memory claim, so a reload
	// or a busy turn only delays naming. Automatic naming looks only at chats from the last day.
	const checked = new Set<string>();
	// Chats that got their early look since the plugin started.
	const early = new Set<string>();
	async function firstRequest(paseo: PaseoApi, id: string) {
		const page = await paseo.agents.ref(id).timeline.refetch({ direction: "tail", limit: 0, projection: "canonical" });
		const item = page.entries.find(entry => entry.item.type === "user_message")?.item;
		return item?.type === "user_message" ? item.text : null;
	}
	// Returns false when a running turn should get another try.
	async function nameChat(paseo: PaseoApi, id: string, force: boolean): Promise<string | false | null> {
		const settings = await read();
		if (!force && (!settings.autoTitle || await contextTitlesEnabled())) return null;
		const ref = paseo.agents.ref(id);
		const before = (await ref.refresh())?.agent;
		if (!before || before.archivedAt || before.background || (before as {parentAgentId?: string | null}).parentAgentId || !before.workspaceId) return null;
		if (!force && isTagged(before.title ?? "")) return null;
		if (!force && Date.now() - Date.parse(before.createdAt ?? "") > DAY) return null;
		const text = await firstRequest(paseo, id);
		const result = text ? initialTitle(text) : null;
		if (!result) { if (force) throw new Error("RADAR_noTitle"); return null; }
		if (!force && !canName(before.title, result.provisional)) return null;
		let title = result.title;
		if (force || settings.aiTitle) {
			try {
				const choice = await resolveModel(paseo, settings);
				title = await suggestTitle(paseo, before.workspaceId, choice, result.request) ?? title;
			} catch (error) { if (!title) throw error; /* Keep the local title if the model is unavailable. */ }
			const latest = await read();
			if (!force && (!latest.autoTitle || await contextTitlesEnabled())) return null;
		}
		if (!title) return null;
		const workspaceId = before.workspaceId;
		const handle = paseo.workspaces.ref(workspaceId);
		const ws = await handle.refresh();
		if (!ws || ws.archivingAt || ws.background) return null;
		const named = categoryTitle(title, ws.metadata?.category, result.request);
		const current = (await ref.refresh())?.agent;
		if (!current || current.archivedAt || current.workspaceId !== workspaceId) return null;
		if (!force && current.activeTurn) return false;
		if (force ? current.title !== named : canName(current.title, result.provisional) && current.title !== named)
			await renameNewAgent(id, named);
		// Name the workspace only when this chat created it, and only over its raw first line.
		const latest = await handle.refresh();
		const together = Math.abs(Date.parse(latest?.createdAt ?? "") - Date.parse(current.createdAt ?? "")) < 120_000;
		if (latest && together && !latest.archivingAt && !latest.background && canName(latest.title, result.provisional) && latest.title !== named)
			await giveTitle(handle, named, [id]);
		return named;
	}

	// Remember the title and its chats, so a title the user typed is never replaced later.
	async function giveTitle(handle: ReturnType<PaseoApi["workspaces"]["ref"]>, title: string, chats: string[]) {
		await handle.setTitle(title);
		await handle.setMetadata({ miraTitle: { title, chats } }).catch(() => { /* Older hosts: the title just stays as it is. */ });
	}

	// One title that fits every chat in the workspace.
	const naming = new Set<string>();
	const tried = new Map<string, string>();
	async function nameWorkspace(paseo: PaseoApi, id: string, force: boolean) {
		if (naming.has(id)) return null;
		naming.add(id);
		try {
			const settings = await read();
			if (!force && !(settings.autoTitle && settings.aiTitle)) return null;
			const handle = paseo.workspaces.ref(id);
			const before = await handle.refresh();
			if (!before || before.archivingAt || before.background) return null;
			const given = givenTitle(before.metadata?.miraTitle);
			if (!force && given?.title !== before.title) return null;
			const chats = (await paseo.agents.list()).entries.map(entry => entry.agent).filter(agent => agent.workspaceId === id
				&& !agent.archivedAt && !agent.background && !(agent as {parentAgentId?: string | null}).parentAgentId);
			const ids = chats.map(agent => agent.id).sort();
			if (!force && (!needsWiderTitle(before.title, given, ids) || tried.get(id) === ids.join() || await contextTitlesEnabled())) return null;
			tried.set(id, ids.join());
			const { topics, tag } = chatTopics(chats.sort((a, b) => Date.parse(b.updatedAt ?? "") - Date.parse(a.updatedAt ?? "")).map(agent => agent.title));
			if (!topics.length) return null;
			const name = topics.length === 1 && Array.from(topics[0]).length <= 32 ? topics[0]
				: await suggestWorkspaceTitle(paseo, id, await resolveModel(paseo, settings), topics);
			if (!name) return null;
			// Mixed chats take the category of the shared name. The saved one describes only the first chat.
			const title = tag ? "[" + tag + "] " + name : categoryTitle(name, null);
			const latest = await handle.refresh();
			if (!latest || latest.archivingAt || latest.title !== before.title) return null;
			await giveTitle(handle, title, ids);
			return title;
		} finally {
			naming.delete(id);
		}
	}
	server.handle(retitleWorkspace, async ({ workspaceId }, { paseo }) => {
		const title = await nameWorkspace(paseo, workspaceId, true);
		if (!title) throw new Error("RADAR_noWorkspaceTitle");
		return { title };
	});
	const readChat = contextReader();
	server.handle(contextDetail, ({ agentId }, { paseo }) => readChat(paseo, agentId));
	const undo = undoer();
	server.handle(replySearch, async ({ query }, { paseo }) => {
		const word = query.trim().toLowerCase();
		const chats = (await paseo.agents.list()).entries.map(entry => entry.agent)
			.filter(agent => !agent.archivedAt && !agent.background && !(agent as { parentAgentId?: string | null }).parentAgentId && (agent.title ?? "").toLowerCase().includes(word))
			.sort((a, b) => Date.parse(b.updatedAt ?? "") - Date.parse(a.updatedAt ?? "")).slice(0, 8);
		const items = await Promise.all(chats.map(async agent => {
			const page = await paseo.agents.ref(agent.id).timeline.refetch({ direction: "tail", limit: 40, projection: "projected" }).catch(() => null);
			const text = page && lastAnswer(page.entries);
			return text ? answerItem(text, agent.title || "…", agent.id) : null;
		}));
		return { items: items.filter(item => item !== null) };
	});
	server.handle(undoPeek, ({ agentId, seq }) => undo.peek(agentId, seq));
	server.handle(undoRun, ({ agentId, messageId, mode, seq, later }) => undo.run(agentId, messageId, mode, later, seq));
	const speech = dictation();
	server.handle(dictatePush, async ({ id, seq, audio }) => { await speech.push(id, seq, audio); return { ok: true }; });
	server.handle(dictateEnd, async ({ id, last, keep }) => ({ text: await speech.end(id, last, keep) }));
	server.handle(btwRename, async ({ agentId, title }, { paseo }) => {
		const source = (await paseo.agents.ref(agentId).refresh())?.agent;
		if (!source || source.archivedAt || source.labels?.mira !== "btw") throw Error("Unavailable");
		await renameNewAgent(source.id, title);
		return { title };
	});
	server.handle(btwNewSpace, async ({ agentId, title }, { paseo }) => {
		const source = (await paseo.agents.ref(agentId).refresh())?.agent;
		if (!source || source.archivedAt || source.labels?.mira !== "btw") throw Error("Unavailable");
		return newSideWorkspace(title, async path => {
			const ws = await paseo.workspaces.create({source:{kind:"directory",path},title});
			return ws.id;
		});
	});
	server.handle(btwContext, async ({ agentId }, { paseo }) => {
		const ref = paseo.agents.ref(agentId);
		const source = (await ref.refresh())?.agent;
		if (!source || source.archivedAt || source.labels?.mira !== "btw") throw Error("Unavailable");
		const page = await ref.timeline.refetch({ direction: "tail", limit: 100, projection: "canonical" });
		if (page.error) throw Error("Unavailable");
		return { text: sideDraft(page.entries.map(entry => entry.item)) };
	});
	server.handle(btwOpen, async (input, { paseo }) => btwChat(paseo, await read(), input));
	server.handle(retitleChat, async ({ agentId }, { paseo }) => {
		const title = await nameChat(paseo, agentId, true);
		if (!title) throw new Error("RADAR_noTitle");
		return { title };
	});
	// Scan chats active in the last two weeks, four at a time, and rename at most 30.
	server.handle(retitleRaw, async (_input, { paseo }) => {
		const list = await paseo.agents.list();
		const since = Date.now() - 14 * DAY;
		const queue = list.entries.map(entry => entry.agent).filter(agent => !agent.archivedAt && !agent.background
			&& !(agent as {parentAgentId?: string | null}).parentAgentId && agent.workspaceId && !isTagged(agent.title ?? "")
			&& Date.parse(agent.updatedAt ?? "") >= since);
		let done = 0, failed = 0, skipped = list.entries.length - queue.length;
		const next = async (): Promise<void> => {
			const agent = queue.shift();
			if (!agent) return;
			if (done >= 30) { skipped++; return next(); }
			try {
				const text = await firstRequest(paseo, agent.id);
				const result = text ? initialTitle(text) : null;
				if (!result || !canName(agent.title, result.provisional)) skipped++;
				else if (await nameChat(paseo, agent.id, true)) done++;
				else skipped++;
			} catch { failed++; }
			return next();
		};
		await Promise.all([next(), next(), next(), next()]);
		return { done, failed, skipped };
	});
	// A chat that an agent starts can work for an hour. Its icon must not wait for the end of the first turn.
	async function markEarly(paseo: PaseoApi, id: string, workspaceId: string) {
		await classifyWorkspace(paseo, workspaceId, "auto").catch(() => { /* The end of the turn tries again. */ });
		await markChats(paseo, id, workspaceId);
	}
	// The only chat of a workspace has no icon of its own. When a second one comes, the first needs one too.
	async function markChats(paseo: PaseoApi, id: string, workspaceId: string) {
		const since = Date.now() - 14 * DAY;
		const mates = (await paseo.agents.list()).entries.map(entry => entry.agent).filter(agent => agent.workspaceId === workspaceId && agent.id !== id
			&& !agent.archivedAt && !agent.background && !(agent as {parentAgentId?: string | null}).parentAgentId && !agent.metadata?.miraIcon && !agent.labels?.mira
			&& Date.parse(agent.updatedAt ?? "") >= since).slice(0, 5);
		for (const chat of [id, ...mates.map(agent => agent.id)])
			await markChat(paseo, chat, false).catch(() => console.warn("[mira] Skipped the chat icon. Could not reach the model or host."));
	}
	const stopEarly = server.addHook("agent.turn.before", async ({ agent }, { paseo }) => {
		if (agent.background || !agent.workspaceId || early.has(agent.id)) return;
		early.add(agent.id);
		const { id, workspaceId, parentAgentId } = agent;
		// The turn must not wait for this. A helper can be the only chat in the workspace that it got.
		void (parentAgentId ? classifyWorkspace(paseo, workspaceId, "auto") : markEarly(paseo, id, workspaceId)).catch(() => {});
	});
	const stop = server.addHook("agent.turn.after", async ({ agent, turnId, outcome }, { paseo }) => {
		watchHelpers(paseo);
		if (outcome.kind !== "completed" || agent.background || agent.parentAgentId || !agent.workspaceId) return;
		try {
			const ref = paseo.agents.ref(agent.id);
			const page = await ref.timeline.refetch({ direction: "tail", limit: 1, wholeTurns: true });
			const answer = page.entries.findLast(entry => turnId && entry.turnId === turnId && entry.item.type === "assistant_message")?.item;
			if (answer?.type === "assistant_message" && replyPrompt(answer.text) !== null) {
				try {
					const latest = (await ref.refresh())?.agent;
					if (latest?.lastUserMessageAt && !latest.archivedAt && latest.labels?.mira !== "btw" && (!latest.activeTurn || latest.activeTurn.turnId === turnId)) {
						// A later turn can finish while refresh is in flight. Never attach its timestamp to this answer.
						const tail = await ref.timeline.refetch({ direction: "tail", limit: 1, wholeTurns: true });
						if (tail.epoch === page.epoch && tail.entries.some(entry => entry.turnId === turnId)) {
							await ref.setMetadata({ miraFollowUp: { sent: latest.lastUserMessageAt, turn: turnId } });
						}
					}
				} catch { console.warn("[mira] Could not mark the follow-up."); }
			} else if (answer && agent.metadata.miraFollowUp) {
				await ref.setMetadata({ miraFollowUp: null }).catch(() => {});
			}
			if ((await read()).answerButtons) {
				const row = rowFor(turnId, page);
				if (row) await ref.timeline.append({ type: "plugin", id: ANSWER_ROW + ":" + turnId, kind: ANSWER_ROW, version: 1, data: row });
			}
		} catch { console.warn("[mira] Could not process the finished answer."); }
		try {
			await classifyWorkspace(paseo, agent.workspaceId, "auto");
		} catch (error) {
			console.warn("[workspace-radar] Auto classification failed", error);
		}
		if (!checked.has(agent.id) && !isTagged(agent.title ?? "")) {
			checked.add(agent.id);
			try {
				if (await nameChat(paseo, agent.id, false) === false) checked.delete(agent.id);
			} catch {
				checked.delete(agent.id);
				console.warn("[mira] Skipped automatic naming. Could not verify the title or host.");
			}
		}
		// After the chat has its own title. A failure waits for the next turn.
		await markChats(paseo, agent.id, agent.workspaceId).catch(() => {});
		// After the chat has its own title, so the workspace title can take it into account.
		await nameWorkspace(paseo, agent.workspaceId, false)
			.catch(() => console.warn("[mira] Skipped the workspace title. Could not reach the model or host."));
	});
	return () => { stop(); stopEarly(); pool?.close(); speech.close(); void helperWatch?.release().catch(() => {}); helperWatch = null; };
}

type Metadata = Readonly<Record<string, unknown>> | null | undefined;
function eligible(meta: Metadata) {
	return meta?.classifiedBy !== "manual" && !(Array.isArray(meta?.category) && meta.category.length);
}

function signature(meta: Metadata) {
	return JSON.stringify([meta?.category, meta?.brand, meta?.icon, meta?.classifiedBy]);
}
