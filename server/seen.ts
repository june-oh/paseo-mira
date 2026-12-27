type Agent = { id: string; requiresAttention?: boolean; attentionReason?: string | null; attentionTimestamp?: string | null };

/** The time of the notice that a finished chat shows, or null. */
export const noticeOf = (agent: Agent) => agent.requiresAttention && agent.attentionReason === "finished" ? agent.attentionTimestamp ?? null : null;

/** Checks only the notices on screen at tap time and drops the marks of notices that are gone. */
export function checkOff(marks: Readonly<Record<string, string>>, agents: readonly Agent[], checks: readonly { id: string; at: string }[]) {
	const wanted = new Map(checks.map(({ id, at }) => [id, at]));
	const next: Record<string, string> = {};
	for (const agent of agents) {
		const notice = noticeOf(agent);
		if (!notice) continue;
		if (wanted.get(agent.id) === notice || marks[agent.id] === notice) next[agent.id] = notice;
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
		snapshot: () => Array.from(notices, ([id, at]) => ({ id, at })),
		seen: (marks: Readonly<Record<string, string>>) => [...notices].filter(([id, at]) => marks[id] === at).map(([id]) => id),
	};
}
