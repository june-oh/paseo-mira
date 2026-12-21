// Only an agent ID and a category leave the daemon. No tool input or prompts.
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
