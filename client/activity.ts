import type { PluginAgentSnapshot } from "@getpaseo/plugin";

type AgentState = Pick<PluginAgentSnapshot, "backgroundWork" | "status" | "background" | "parentAgentId" | "requiresAttention" | "attentionReason">;

export function activityOf(agent: AgentState) {
	if (agent.background || agent.parentAgentId || agent.status === "closed") return null;
	const reason = agent.requiresAttention ? agent.attentionReason : null;
	if (agent.status === "error" || reason === "error") return "error";
	if (reason === "permission") return "permission";
	if (agent.status === "running" || agent.status === "initializing") return "running";
	if (agent.backgroundWork?.count > 0) return "waiting";
	return reason === "finished" ? "finished" : null;
}
