export function searchKey(text: string) {
	return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

// Check both the display title and the original directory name.
export function titleRank(query: string, ...titles: (string | null | undefined)[]) {
	if (!query) return 0;
	let best = 0;
	for (const title of titles) {
		if (!title) continue;
		const key = searchKey(title);
		best = Math.max(best, key === query ? 3 : key.startsWith(query) ? 2 : key.includes(query) ? 1 : 0);
	}
	return best;
}

export function destinationRank(query:string, space:{title:string|null; name:string; directory:string}) {
	if (!query) return 1;
	const rank = titleRank(query,space.title,space.name);
	return rank ? rank + 1 : titleRank(query,space.directory) ? 1 : 0;
}
