import type { PluginAgentSnapshot } from "@getpaseo/plugin";

type AgentState = Pick<PluginAgentSnapshot, "backgroundWork" | "status" | "background" | "parentAgentId" | "requiresAttention" | "attentionReason">
	& { labels?: PluginAgentSnapshot["labels"] };

export function activityOf(agent: AgentState, pending?: "question" | "permission" | "helpers" | "seen" | "followup") {
	if (agent.background || (agent.parentAgentId && !agent.labels?.["paseo.parent-agent-id"]?.trim()) || agent.status === "closed") return null;
	const reason = agent.requiresAttention ? agent.attentionReason : null;
	if (agent.status === "error" || reason === "error") return "error";
	if (pending === "permission" || pending === "question") return pending;
	if (reason === "permission") return "permission";
	if (agent.status === "running" || agent.status === "initializing") return "running";
	if (pending === "helpers" || agent.backgroundWork?.count > 0) return "waiting";
	if (pending === "followup" && agent.labels?.mira !== "btw") return "followup";
	return reason === "finished" && pending !== "seen" ? "finished" : null;
}

// Preserve survivors in their previous positions and append new arrivals.
export function stableRows<T extends { key: string }>(old: readonly T[], next: readonly T[]): T[] {
	const remaining = new Map(next.map(item => [item.key, item]));
	const rows: T[] = [];
	for (const item of old) {
		const current = remaining.get(item.key);
		if (current) rows.push(current);
		remaining.delete(item.key);
	}
	return rows.concat([...remaining.values()]);
}

export const RECENT_PAGE = 5;

// Group only adjacent chats so A, B, A stays in last-activity order.
export function recentChats<T extends {key: string}>(ordered: readonly T[], groups: readonly {key: string; items: readonly T[]}[], limit = RECENT_PAGE) {
	const page = ordered.slice(0, limit);
	const current = new Set(page.map(item => item.key));
	const workspace = new Map<string, string>();
	for (const group of groups) {
		for (const item of group.items) if (current.has(item.key)) workspace.set(item.key, group.key);
	}
	const folders: {key: string; items: T[]}[] = [];
	let count = 0;
	for (const item of page) {
		const key = workspace.get(item.key);
		if (!key) continue;
		const last = folders.at(-1);
		if (last?.key === key) last.items.push(item);
		else folders.push({key, items: [item]});
		count++;
	}
	return {folders, count};
}

// Use only send timestamps. A completion, title change or tab visit must never break a tie.
export function byUserMessage<T extends {id:string; key:string}>(refs: readonly T[], sent: ReadonlyMap<string,string>) {
	return refs.flatMap(ref => {
		const at = Date.parse(sent.get(ref.id) ?? "");
		return Number.isFinite(at) ? [{ref, at}] : [];
	}).sort((a,b) => b.at - a.at || a.ref.key.localeCompare(b.ref.key)).map(item => item.ref);
}

// Closing a chat does not undo its last send. Only navigation uses the open subset.
export function recentByMessage<T extends {id: string; key: string}>(
	groups: readonly {key: string; items: readonly T[]}[], sent: ReadonlyMap<string, string>, limit = RECENT_PAGE,
) {
	const ordered = byUserMessage(groups.flatMap(group => group.items), sent);
	return {...recentChats(ordered, groups, limit), hasMore: ordered.length > limit};
}

// A closed chat stays in history without changing the primary destination.
export function singleOpenChats<T extends {key: string}>(groups: readonly {key: string; items: readonly T[]}[], open: readonly T[]) {
	const keys = new Set(open.map(item => item.key));
	const singles = new Map<string, T>();
	for (const group of groups) {
		const current = group.items.filter(item => keys.has(item.key));
		if (current.length === 1) singles.set(group.key, current[0]);
	}
	return singles;
}

// Opening a completed chat clears its attention flag right away. Keep the chat
// you are reading in its old slot until you leave it, then let it go.
export function keepViewed<T extends {key: string}, G extends {key: string; items: readonly T[]}>(
	previous: readonly G[], next: readonly G[], keep: string | null,
): readonly G[] {
	if (!keep || next.some(group => group.items.some(item => item.key === keep))) return next;
	const from = previous.find(group => group.items.some(item => item.key === keep));
	if (!from) return next;
	const item = from.items.find(entry => entry.key === keep)!;
	const order = from.items.map(entry => entry.key);
	const at = (key: string) => order.indexOf(key);
	const target = next.find(group => group.key === from.key);
	if (!target) return [...next, {...from, items: [item]}];
	const items = [...target.items];
	const index = items.findIndex(entry => at(entry.key) > at(keep));
	items.splice(index < 0 ? items.length : index, 0, item);
	return next.map(group => group === target ? {...group, items} : group);
}

// Chats that the user wrote in come first. Tabs that an agent opened and nobody wrote in go to `made`.
export function splitMade<T extends {id: string}>(groups: readonly {key: string; items: readonly T[]}[], wrote: (id: string) => boolean) {
	const pick = (own: boolean) => groups.map(group => ({...group, items: group.items.filter(item => wrote(item.id) === own)})).filter(group => group.items.length);
	return {own: pick(true), made: pick(false)};
}

// Only explicit delegation is a reason to fold a chat. A missing send timestamp alone isn't.
export function separateDelegated<T extends {id:string}>(folders: readonly {key:string; items:readonly T[]}[], ids: ReadonlySet<string>) {
	const parts = splitMade(folders, id => !ids.has(id));
	return {...parts, count: parts.made.reduce((n, group) => n + group.items.length, 0)};
}
