import type { PluginAgentSnapshot } from "@getpaseo/plugin";

type AgentState = Pick<PluginAgentSnapshot, "backgroundWork" | "status" | "background" | "parentAgentId" | "requiresAttention" | "attentionReason">;

export function activityOf(agent: AgentState, pending?: "question" | "permission") {
	if (agent.background || agent.parentAgentId || agent.status === "closed") return null;
	const reason = agent.requiresAttention ? agent.attentionReason : null;
	if (agent.status === "error" || reason === "error") return "error";
	if (pending) return pending;
	if (reason === "permission") return "permission";
	if (agent.status === "running" || agent.status === "initializing") return "running";
	if (agent.backgroundWork?.count > 0) return "waiting";
	return reason === "finished" ? "finished" : null;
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

// Group only adjacent chats so A, B, A stays in last-activity order.
export function recentChats<T extends {key: string}>(ordered: readonly T[], groups: readonly {key: string; items: readonly T[]}[]) {
	const current = new Set(ordered.slice(0, 5).map(item => item.key));
	const workspace = new Map<string, string>();
	for (const group of groups) {
		for (const item of group.items) if (current.has(item.key)) workspace.set(item.key, group.key);
	}
	const folders: {key: string; items: T[]}[] = [];
	let count = 0;
	for (const item of ordered.slice(0, 5)) {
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
