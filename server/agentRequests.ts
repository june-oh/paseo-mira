// A detached request does not establish parentage. This index is for the
// workspace display only, never for archiving or acknowledging a result.
type Summary = {
	id: string; updatedAt?: string; status: string; archivedAt?: string | null; background?: boolean;
	labels?: Readonly<Record<string,string>>; lastUserMessageAt: string | null;
	metadata?: Readonly<Record<string, unknown>> | null;
};

export function requestIndex(read: (id: string) => Promise<boolean>, changed: () => void, signal: AbortSignal, cache = new Map<string, string>()) {
	const matches = new Set<string>();
	const queued = new Map<string, { stamp?: string }>();
	const pending = new Map<string, { stamp?: string }>();
	const checked = new Set<string>();
	let running = 0;
	let dirty = false;
	function pump() {
		while (!signal.aborted && running < 4 && queued.size) {
			const [id, token] = queued.entries().next().value!;
			queued.delete(id);
			running++;
			void read(id).then(found => {
				if (signal.aborted || pending.get(id) !== token) return;
				checked.add(id);
				if (found) {
					matches.add(id);
					dirty = true;
					if (token.stamp) {
						cache.set(id, token.stamp);
						if (cache.size > 2048) cache.delete(cache.keys().next().value!);
					}
				}
			}).catch(() => { /* Leave uncertain chats in the ordinary list. */ }).finally(() => {
				if (pending.get(id) === token) pending.delete(id);
				running--;
				pump();
				if (!running && dirty && !signal.aborted) { dirty = false; changed(); }
			});
		}
	}
	function remove(id: string) {
		pending.delete(id);
		cache.delete(id);
		queued.delete(id);
		checked.delete(id);
		return matches.delete(id);
	}
	return {
		remove,
		track(a: Summary) {
			if (a.status !== "closed" || a.background || a.archivedAt || a.lastUserMessageAt !== null ||
				a.labels?.["paseo.parent-agent-id"] || a.labels?.mira === "btw" || a.metadata?.miraWork || a.metadata?.miraFollowUp)
				return remove(a.id);
			if (!pending.has(a.id) && !checked.has(a.id)) {
				if (a.updatedAt && cache.get(a.id) === a.updatedAt) {
					checked.add(a.id);
					matches.add(a.id);
					return true;
				}
				const token = { stamp: a.updatedAt };
				queued.set(a.id, token);
				pending.set(a.id, token);
				pump();
			}
			return false;
		},
		snapshot: () => [...matches],
	};
}

export function requestSender(id: string, page: {
	hasOlder?: boolean; gap?: boolean; entries: readonly { seqStart: number; item: unknown }[];
}) {
	const first = page.entries[0];
	if (page.hasOlder || page.gap || first?.seqStart !== 1) return undefined;
	const item = first.item as { type?: string; name?: string; agentMessage?: { event?: string; sender?: { id?: string } } };
	const sender = item?.agentMessage?.sender?.id;
	return item?.type === "tool_call" && item.name === "agent_message" && item.agentMessage?.event === "message"
		&& typeof sender === "string" && !!sender.trim() && sender !== id ? sender : undefined;
}

export function startsWithRequest(id: string, page: Parameters<typeof requestSender>[1]) {
	return !!requestSender(id,page);
}
