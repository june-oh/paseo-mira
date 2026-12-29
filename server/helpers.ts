type Update =
	| { kind: "upsert"; subagent: { id: string; parentAgentId: string; status: string } }
	| { kind: "timeline"; parentAgentId: string; subagentId: string; timestamp: string }
	| { kind: "remove"; parentAgentId: string; subagentId: string };

// The host knows about jobs that started before the plugin subscribed.
// A reported zero also overrides old helper events. Older hosts omit waitingOn.
export function waitingTracker() {
	const known = new Map<string, boolean>();
	return {
		update(id: string, count: number | null | undefined) {
			if (count == null) return known.delete(id);
			const busy = count > 0;
			if (known.get(id) === busy) return false;
			known.set(id, busy);
			return true;
		},
		snapshot(events: readonly string[]) {
			return {
				waiting: [...known].filter(([, busy]) => busy).map(([id]) => id),
				helping: events.filter(id => !known.has(id)),
			};
		},
	};
}

const FRESH = 2 * 60_000;

// Helpers a chat left running after its turn. Paseo keeps them out of backgroundWork, and there is
// no list to read (getpaseo/paseo#10095), so follow the changes. Output from a helper that started
// before Mira also counts as running. Replayed history is old, so it does not.
export function helperTracker(now: () => number = Date.now) {
	const running = new Map<string, Set<string>>();
	const ended = new Set<string>();
	const key = (parent: string, id: string) => JSON.stringify([parent, id]);
	// Each change returns true only when a chat gains its first helper or loses its last one.
	const add = (parent: string, id: string) => {
		const helpers = running.get(parent);
		if (helpers) { helpers.add(id); return false; }
		running.set(parent, new Set([id]));
		return true;
	};
	const drop = (parent: string, id: string) => {
		const helpers = running.get(parent);
		if (!helpers?.delete(id) || helpers.size) return false;
		return running.delete(parent);
	};
	return {
		update(event: Update) {
			if (event.kind === "upsert") {
				const { id, parentAgentId, status } = event.subagent;
				if (status === "running") { ended.delete(key(parentAgentId, id)); return add(parentAgentId, id); }
				ended.add(key(parentAgentId, id));
				return drop(parentAgentId, id);
			}
			if (event.kind === "remove") {
				ended.delete(key(event.parentAgentId, event.subagentId));
				return drop(event.parentAgentId, event.subagentId);
			}
			if (ended.has(key(event.parentAgentId, event.subagentId)) || !(now() - Date.parse(event.timestamp) < FRESH)) return false;
			return add(event.parentAgentId, event.subagentId);
		},
		// Changes were missed while disconnected, so start again.
		reset() { const had = running.size > 0; running.clear(); ended.clear(); return had; },
		snapshot: () => [...running.keys()],
	};
}
