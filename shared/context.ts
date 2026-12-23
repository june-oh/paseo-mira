import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const row = z.object({ name: z.string(), tokens: z.number() });
export const contextResult = z.object({ used: z.number(), max: z.number(), free: z.number().nullable(), rows: z.array(row) });
export type ContextResult = z.infer<typeof contextResult>;

/** What fills the context window of a Claude chat. Null when the chat cannot tell. */
export const contextDetail = defineRpc({
	name: "context.detail",
	input: z.object({ agentId: z.string().min(1).max(200) }),
	output: contextResult.nullable(),
});

const UNITS: Record<string, number> = { "": 1, k: 1e3, m: 1e6 };
function count(text: string) {
	const found = /^([\d.,]+)\s*([km]?)$/i.exec(text.trim());
	return found ? Math.round(Number(found[1].replace(/,/g, "")) * UNITS[found[2].toLowerCase()]) : null;
}

/** Reads the report that Claude Code prints for /context. */
export function readContext(report: string): ContextResult | null {
	const total = /\*\*Tokens:\*\*\s*([\d.,]+\s*[km]?)\s*\/\s*([\d.,]+\s*[km]?)/i.exec(report);
	const used = total && count(total[1]), max = total && count(total[2]);
	if (used == null || !max) return null;
	let free: number | null = null;
	const rows: ContextResult["rows"] = [];
	const table = report.split(/^### .*by category.*$/m)[1]?.split(/^### /m)[0] ?? "";
	for (const line of table.split("\n")) {
		const cells = line.split("|").map(cell => cell.trim());
		const tokens = count(cells[2] ?? "");
		if (tokens === null || !cells[1]) continue;
		if (cells[1] === "Free space") free = tokens;
		// Deferred tools are not in the window. The buffer is room kept for the summary.
		else if (tokens && !/\(deferred\)|buffer$/i.test(cells[1])) rows.push({ name: cells[1], tokens });
	}
	return rows.length ? { used, max, free, rows: rows.sort((a, b) => b.tokens - a.tokens) } : null;
}

/**
 * What to show as the total. The host gives the window of the model. Claude can give one chat a smaller window
 * and summarizes it by that one, so its report wins. Between reports, the host's newer count goes over Claude's window.
 */
export function windowOf(host: { used: number; max: number } | null | undefined, detail: ContextResult | null | undefined, fresh: boolean) {
	if (!detail) return host ?? null;
	return fresh || !host ? { used: detail.used, max: detail.max } : { used: host.used, max: detail.max };
}

export function short(tokens: number) {
	if (tokens < 1000) return String(tokens);
	const million = tokens >= 999_500;
	const value = tokens / (million ? 1e6 : 1e3);
	return String(Number(value.toFixed(value < 10 ? 1 : 0))) + (million ? "M" : "k");
}
