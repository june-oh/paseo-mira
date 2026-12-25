type Provider = { id: string; label: string; models: {id:string; label:string}[] };

// B suffixes describe parameter counts. M is ambiguous (often a context window).
function sizeHint(name: string) {
	const match = /(?:^|[^a-z0-9.])(\d+(?:\.\d+)?)b(?=$|[^a-z0-9])/i.exec(name);
	if (match) {
		const b = Number(match[1]);
		return [b <= 3 ? 0 : b <= 14 ? 1 : b <= 40 ? 2 : 4, b];
	}
	if (/(?:^|[^a-z])(nano|flash[-_ ]?lite|lite|tiny)\b/i.test(name)) return [0, Infinity];
	if (/(?:^|[^a-z])(mini|haiku|small|flash)\b/i.test(name)) return [1, Infinity];
	if (/\b(sonnet|medium)\b/i.test(name)) return [2, Infinity];
	if (/\b(opus|large|pro|max|ultra)\b/i.test(name)) return [4, Infinity];
	return [3, Infinity];
}

// Short text jobs, December 2026. Prefer native routes; the price of
// third-party models in Cursor can differ from included Composer usage.
function priority(provider:string, id:string) {
	const m = id.toLowerCase();
	if (provider === "cursor") return m === "composer-2.5" ? 10 : 30;
	if (/^claude-haiku-5-5(?:$|-)/.test(m) && provider !== "gemini") return 0;
	if (m === "gpt-6-luna") return 1;
	if (/^gemini-3[.]1-flash-lite(?:$|-)/.test(m)) return 2;
	if (m === "gpt-5.6-luna" || m === "gpt-5.4-nano") return 4;
	if (/flash[-_. ]?lite/.test(m)) return 5;
	if (/^gemini-[\d.]+-flash(?:$|-low$)/.test(m)) return 6;
	if (/^claude-haiku/.test(m) && provider !== "gemini") return 7;
	if (/^gemini-helium(-low)?$/.test(m)) return 8;
	if (/^gemini-4-hydrogen(-low)?$/.test(m)) return 9;
	return 20;
}

export function rankedModels(providers: Provider[]) {
	return providers.flatMap(p => p.models.map(m => ({
		provider: p.id, model: m.id, label: p.label + " · " + m.label,
		priority: priority(p.id,m.id), size: sizeHint(m.id + " " + m.label),
	}))).sort((a,b) => a.priority - b.priority || a.size[0] - b.size[0] || a.size[1] - b.size[1] || a.label.localeCompare(b.label))
		.map(({provider,model,label}) => ({provider,model,label}));
}

// Quickest replies in an open chat, measured December 2026. The lightest model is not the quickest.
const QUICK = [["claude", "claude-sonnet-5-6", "low"], ["codex", "gpt-6-luna", "low"], ["claude", "claude-haiku-5-5", "off"]];
const effortOf = (model: string) => QUICK.find(row => row[1] === model)?.[2] ?? null;

/** The lightest model, for a chat that starts over. */
export function lightModel(ranked: ReturnType<typeof rankedModels>) {
	return ranked[0] ? { model: ranked[0].model, thinking: effortOf(ranked[0].model) } : null;
}

export function quickModel(ranked: ReturnType<typeof rankedModels>) {
	for (const [provider, model, thinking] of QUICK) {
		const found = ranked.find(m => m.provider === provider && m.model === model);
		if (found) return { ...found, thinking };
	}
	return ranked[0] ? { ...ranked[0], thinking: null } : null;
}

type Setting = { model: string; thinking: string | null };
// What the open side chat should run for the next question, and what to return to when the rabbit is off.
// `cold` means the model has forgotten the chat. It is read again at full price then, so the chat starts over on the
// light model. While the chat goes on, a model and an effort that the user picked there stay.
export function planModel({ fast, now, quick, back, picked, light = null, cold = false }: {
	fast: boolean; now: Setting; quick: Setting | null; back: Setting | null; picked: string; light?: Setting | null; cold?: boolean;
}): { to: Setting | null; back: Setting | null } {
	if (cold) {
		const plain = picked ? { model: picked, thinking: effortOf(picked) } : light;
		const to = fast ? quick : plain;
		// The old way back ends here. Without the rabbit, the chat now goes to its plain model.
		if (to) return { to: to.model === now.model && (!to.thinking || to.thinking === now.thinking) ? null : to,
			back: fast && plain && plain.model !== to.model ? plain : null };
	}
	if (fast) {
		if (!quick || now.model === quick.model) return { to: null, back };
		return { to: { model: quick.model, thinking: quick.thinking }, back: { model: now.model, thinking: now.thinking } };
	}
	// Go back only from the model the rabbit chose. The user may have picked another one in the chat.
	if (back && now.model === quick?.model && back.model !== now.model) return { to: back, back: null };
	if (picked && picked !== now.model) return { to: { model: picked, thinking: null }, back: null };
	return { to: null, back: null };
}

export function preferredModel(ranked: ReturnType<typeof rankedModels>, settings: {provider:string; model:string}) {
	if (!settings.provider) return ranked[0] ?? null;
	return ranked.find(m => m.provider === settings.provider && (!settings.model || settings.model === m.model)) ?? null;
}

function words(text: string) {
	return new Set((text.toLowerCase().replace(/쿠다/g, "cuda").replace(/파이썬/g, "python").replace(/파이토치/g, "pytorch").match(/[\p{L}\p{N}+#]+/gu) ?? [])
		.map(s => s.replace(/([가-힣]{2,})(을|를|에서|으로|이랑|은|는|가|에|도)$/u, "$1"))
		.filter(s => s.length >= 2 && !/^(the|and|for|this|that|좀|다시|확인|해줘|작업|개발|please|with)$/.test(s)));
}

export type Candidate = {id:string; title:string};
export function matches(draft:string, chats:Candidate[], current:string, least = 1) {
	const tokens = words(draft);
	const score = (text:string) => [...words(text)].reduce((n,w) => n + (tokens.has(w) ? Math.min(8,w.length) : 0), 0);
	const baseline = score(chats.find(c => c.id === current)?.title ?? "");
	return chats.filter(c => c.id !== current).map(chat => ({chat, score:score(chat.title)}))
		.filter(row => row.score > baseline && row.score >= least).sort((a,b) => b.score - a.score)
		.slice(0,5).map(row => row.chat);
}

export function parsePick(raw:string, count:number) {
	const n = Number(raw.trim());
	return /^\d+$/.test(raw.trim()) && n >= 1 && n <= count ? n : 0;
}

type CatalogEntry = {
	provider: string; enabled: boolean; status: string; label?: string | null;
	models?: readonly { id: string; label: string; isSelectable?: boolean; metadata?: unknown }[] | null;
};

export function chatProviders(entries: readonly CatalogEntry[], available: Set<string>, blocked: (provider:string, model:string) => boolean) {
	const providers: Provider[] = [];
	for (const entry of entries) {
		const id = entry.provider;
		if (!entry.enabled || entry.status !== "ready" || !available.has(id)) continue;
		const models = new Map<string, string>();
		for (const model of entry.models ?? []) {
			const meta = model.metadata as Record<string, unknown> | undefined;
			if (!model.id.trim() || model.isSelectable === false || blocked(id,model.id)
				|| meta?.available === false || meta?.isAvailable === false || meta?.enabled === false
				|| meta?.hasAccess === false || meta?.requiresUpgrade === true) continue;
			models.set(model.id, model.label || model.id);
		}
		if (models.size) providers.push({id, label:entry.label || id, models:[...models].map(([id,label])=>({id,label}))});
	}
	return providers;
}

// Only background tasks use the lightweight model ranking.
export function availableProviders(...args: Parameters<typeof chatProviders>) {
	const providers = chatProviders(...args).filter(p => p.id !== "better-paseo-antigravity");
	const ordered = rankedModels(providers);
	const positions = new Map(ordered.map((m,i)=>[JSON.stringify([m.provider,m.model]),i]));
	function rank(id:string,model:string) { return positions.get(JSON.stringify([id,model])) ?? Infinity; }
	for (const p of providers) p.models.sort((a,b)=>rank(p.id,a.id)-rank(p.id,b.id));
	return providers.sort((a,b)=>rank(a.id,a.models[0].id)-rank(b.id,b.models[0].id));
}

// Keep catalog order within each provider. Give each provider one visible
// result before showing the remaining models, even during a search.
export function chatChoices<T extends {provider:string; model:string; label:string}>(models: T[], provider:string, query:string) {
	const seen = new Set<string>();
	const first: T[] = [], rest: T[] = [];
	const terms = query.trim().toLowerCase().split(/\s+/);
	for (const item of models) {
		if (provider && item.provider !== provider) continue;
		const text = (item.label + " " + item.provider + " " + item.model).toLowerCase();
		if (!terms.every(term => text.includes(term))) continue;
		(seen.has(item.provider) ? rest : first).push(item);
		seen.add(item.provider);
	}
	return first.concat(rest);
}

/** The answer as plain running text, for the few lines that show before the user opens it. */
export function gist(text: string) {
	return text.replace(/```\w*\n?/g, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, "")
		.replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim().slice(0, 400);
}
