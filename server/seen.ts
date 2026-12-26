type Agent = { id: string; requiresAttention?: boolean; attentionReason?: string | null; attentionTimestamp?: string | null };

/** The time of the notice that a finished chat shows, or null. */
export const noticeOf = (agent: Agent) => agent.requiresAttention && agent.attentionReason === "finished" ? agent.attentionTimestamp ?? null : null;

/** Checks off `ids` and drops the marks of notices that are gone. */
export function checkOff(marks: Readonly<Record<string, string>>, agents: readonly Agent[], ids: readonly string[]) {
	const wanted = new Set(ids);
	const next: Record<string, string> = {};
	for (const agent of agents) {
		const notice = noticeOf(agent);
		if (!notice) continue;
		if (wanted.has(agent.id) || marks[agent.id] === notice) next[agent.id] = notice;
	}
	return next;
}

/** The current notices, one per chat, to compare with the marks. */
export function noticeTracker() {
	const notices = new Map<string, string>();
	return {
		update(id: string, notice: string | null) {
			if (!notice) return notices.delete(id);
			if (notices.get(id) === notice) return false;
			notices.set(id, notice);
			return true;
		},
		seen: (marks: Readonly<Record<string, string>>) => [...notices].filter(([id, at]) => marks[id] === at).map(([id]) => id),
	};
}
