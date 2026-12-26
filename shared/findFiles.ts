const EXT = "(?:x?html?|png|jpe?g|gif|webp|svg|avif|bmp)";
export const PAGE = /\.x?html?$/i;

/** A path on the host from a link or a file URL. Null for a web address and for another computer. */
export function cleanPath(raw: string): string | null {
	let path = raw.trim();
	if (/^(?:file|sandbox):/i.test(path)) path = path.replace(/^file:\/\/(?:localhost)?|^sandbox:/i, "");
	else if (/^[a-z][a-z0-9+.-]+:/i.test(path)) return null;
	if (/%[0-9a-f]{2}/i.test(path)) try { path = decodeURIComponent(path); } catch { /* A literal percent sign. */ }
	path = path.replace(/^\/(?=[A-Za-z]:[\\/])/, "");
	// Windows would sign in to the server that such a path names.
	return /^[\\/]{2}/.test(path) ? null : path || null;
}

/** The HTML files and pictures that an answer names, also inside a drawn card, in the order it names them. */
export function findFiles(text: string): string[] {
	const hits: { at: number; end: number; target: string }[] = [];
	const add = (pattern: string, flags = "gi") => {
		for (const m of text.matchAll(new RegExp(pattern, flags))) {
			const at = m.index, end = at + m[0].length;
			// "1.png" at the end of `F:/my shots/1.png` is not a second file.
			if (!hits.some(hit => at < hit.end && end > hit.at)) hits.push({ at, end, target: m[1] });
		}
	};
	// Spaces are allowed only where something marks the end of the path.
	add("\\]\\(<?([^()<>\\n]+?\\." + EXT + ")(?:[?#][^)>\\s]*)?>?(?:\\s+\"[^\"]*\")?\\)");
	add("[\"'`]([^\"'`\\n<>|*]{1,400}?\\." + EXT + ")[\"'`]");
	add("(?:^|[\\s(:>])((?:[A-Za-z]:[\\\\/]|~?[\\\\/]|\\.{1,2}[\\\\/])?[^\\s\"'`<>()|*\\[\\]:]+\\." + EXT + ")(?![\\w/\\\\-])", "gim");
	const seen = new Set<string>(), out: string[] = [];
	for (const { target } of hits.sort((a, b) => a.at - b.at)) {
		const path = cleanPath(target);
		const key = path?.toLowerCase().replace(/\\/g, "/").replace(/^\.\//, "");
		if (!path || !key || seen.has(key)) continue;
		seen.add(key);
		out.push(path);
	}
	return out;
}
