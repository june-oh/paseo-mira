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
