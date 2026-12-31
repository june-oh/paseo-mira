export type Visit = { from: string; to: string };

// Only transitions on this screen count. A restored screen must not replace
// another device's most recent switch. Native drawers may remount on every visit.
export function visitTracker() {
	const last = new Map<string, string>();
	return (host: string, id: string): Visit | null => {
		if (!host || !id) return null;
		const from = last.get(host);
		last.set(host, id);
		return from && from !== id ? { from, to: id } : null;
	};
}

export function previousId(pair: Visit | null, current: string) {
	if (!pair || !current || pair.from === pair.to) return "";
	// Another device may still be showing the chat we just left.
	return pair.from === current ? pair.to : pair.from;
}
