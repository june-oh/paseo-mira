import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { findFiles, PAGE } from "../shared/findFiles";
import type { AnswerFile } from "../shared/files";

const MOST = 20;

/** The last answer in a page of the chat. An older turn does not count. */
export function answerText(entries: readonly { item: { type: string } }[]): string {
	for (const { item } of [...entries].reverse()) {
		if (item.type === "user_message") break;
		const text = item.type === "assistant_message" ? (item as { text?: string }).text : "";
		if (text?.trim()) return text;
	}
	return "";
}

function absolute(path: string, cwd: string) {
	if (/^~[\\/]/.test(path)) return join(homedir(), path.slice(2));
	// Git Bash writes F:\folder as /f/folder.
	if (process.platform === "win32" && /^\/[a-z]\//i.test(path)) return resolve(path[1].toUpperCase() + ":" + path.slice(2));
	return resolve(cwd, path);
}

/** Paseo names a file in the workspace by its path from there, so the same file does not get two tabs. */
export function tabPath(path: string, root: string | null) {
	const way = root ? relative(root, path) : "";
	return (way && way !== ".." && !way.startsWith(".." + sep) && !isAbsolute(way) ? way : path).replace(/\\/g, "/");
}

export async function existing(text: string, cwd: string, root: string | null): Promise<AnswerFile[]> {
	const paths = [...new Set(findFiles(text).slice(0, 60).map(path => absolute(path, cwd)))];
	const there = await Promise.all(paths.map(path => stat(path).then(info => info.isFile(), () => false)));
	return paths.filter((_, at) => there[at]).slice(0, MOST).map(path => {
		const shown = tabPath(path, root), folder = dirname(shown);
		return { path: shown, full: path.replace(/\\/g, "/"), name: basename(path), folder: folder === "." ? "" : folder, page: PAGE.test(path) };
	});
}
