// No tool input or message text leaves the daemon.
export function questionTracker() {
	const pending = new Map<string, "question" | "permission">();
	return {
		update(id: string, requests: readonly {kind: string}[]) {
			if (!requests.length) return pending.delete(id);
			const kind = requests.some(item => item.kind === "question") ? "question" : "permission";
			if (pending.get(id) === kind) return false;
			pending.set(id, kind);
			return true;
		},
		snapshot: () => [...pending].map(([id, kind]) => ({ id, kind })),
	};
}

// "Seen" holds for one completion. The next one has a new time and shows up again.
export function seenChats() {
	const seen = new Set<string>();
	return {
		update(id: string, mark: unknown, finishedAt: string | null | undefined) {
			const on = !!finishedAt && mark === finishedAt;
			if (seen.has(id) === on) return false;
			if (on) seen.add(id); else seen.delete(id);
			return true;
		},
		snapshot: () => [...seen],
	};
}

export function messageTimes() {
	const sent = new Map<string, string>();
	return {
		update(id: string, at: string | null | undefined) {
			if (!at || !Number.isFinite(Date.parse(at))) return sent.delete(id);
			if (sent.get(id) === at) return false;
			sent.set(id, at);
			return true;
		},
		snapshot: () => [...sent].map(([id, at]) => ({ id, at })),
	};
}
