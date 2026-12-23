import { spawn } from "node:child_process";
import { readContext, type ContextResult } from "../shared/context";
import type { PaseoApi } from "./classify";

const LIMIT = 45_000;
// The user's hooks are for real turns. This call runs no turn and no tool.
const QUIET = '{"disableAllHooks":true}';

/** Runs a command and returns what it printed. */
export function run(args: string[], cwd: string, limit = LIMIT, command = "claude"): Promise<string> {
	return new Promise((resolve, reject) => {
		const windows = process.platform === "win32";
		// The command is a .cmd file on Windows, which only a shell can start. Callers pass checked values only.
		const child = windows
			? spawn([command, ...args].join(" "), { cwd, shell: true, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] })
			: spawn(command, args, { cwd, stdio: ["ignore", "pipe", "ignore"] });
		const chunks: Buffer[] = [];
		const timer = setTimeout(() => {
			if (windows && child.pid) spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" }).on("error", () => {});
			else child.kill();
			reject(new Error("Claude Code took too long."));
		}, limit);
		child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
		child.on("error", error => { clearTimeout(timer); reject(error); });
		child.on("close", () => { clearTimeout(timer); resolve(Buffer.concat(chunks).toString("utf8")); });
	});
}

const quiet = () => process.platform === "win32" ? '"' + QUIET.replace(/"/g, '\\"') + '"' : QUIET;

/** Asks a copy of the chat for /context. The copy is not saved, and no request goes to the model. */
export function contextReader(ask: typeof run = run) {
	const asking = new Map<string, Promise<ContextResult | null>>();
	async function read(paseo: PaseoApi, id: string) {
		const agent = (await paseo.agents.ref(id).refresh())?.agent;
		const session = agent?.persistence;
		if (!agent || session?.provider !== "claude" || !/^[0-9a-f-]{36}$/i.test(session.sessionId)) return null;
		const model = agent.model && /^[\w.:[\]-]+$/.test(agent.model) ? ["--model", agent.model] : [];
		const out = await ask(["-p", "/context", "--resume", session.sessionId, "--fork-session", "--no-session-persistence", "--output-format", "json", "--settings", quiet(), ...model], agent.cwd);
		const parsed: unknown = JSON.parse(out);
		const last = (Array.isArray(parsed) ? parsed.at(-1) : parsed) as { result?: unknown } | undefined;
		return typeof last?.result === "string" ? readContext(last.result) : null;
	}
	return (paseo: PaseoApi, id: string) => {
		const current = asking.get(id) ?? read(paseo, id).finally(() => asking.delete(id));
		asking.set(id, current);
		return current;
	};
}
