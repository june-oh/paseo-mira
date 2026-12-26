/** The pinned workspaces in the order the user chose. One pinned later goes to the end. */
export function inOrder<T extends { id: string }>(items: readonly T[], saved: readonly string[]): T[] {
	const place = new Map(saved.map((id, index) => [id, index]));
	return [...items].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0);
}

export function move<T>(list: readonly T[], from: number, to: number): T[] {
	const next = [...list];
	next.splice(to, 0, ...next.splice(from, 1));
	return next;
}
