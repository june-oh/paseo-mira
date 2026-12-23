import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHostClient } from "@getpaseo/client/node";

// Plugins have no call for Paseo's own dictation, so this connects to the host as a client does.
// The way to find the port and connect follows Paseo Message Edit, server/daemon.ts.
//   https://github.com/UESTC-Simon/paseo-message-edit @ 838b4dd, MIT License, Copyright Shiteng Lu
const FORMAT = "audio/pcm;rate=16000;bits=16";
const IDLE = 60_000;
type Client = ReturnType<typeof createHostClient>;
type Talk = { client: Client; ready: Promise<void>; timer: ReturnType<typeof setTimeout> };

function address() {
	const home = process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo");
	const port = /:(\d+)$/.exec(JSON.parse(readFileSync(join(home, "paseo.pid"), "utf8")).listen ?? "")?.[1];
	if (!port) throw new Error("Paseo's port was not found.");
	return "127.0.0.1:" + port;
}

export function dictation(connect = () => createHostClient(address(), { clientId: "mira-dictate-" + randomUUID(), reconnect: { enabled: false } })) {
	const talks = new Map<string, Talk>();
	const drop = (id: string) => {
		const talk = talks.get(id);
		if (!talk) return;
		talks.delete(id);
		clearTimeout(talk.timer);
		void Promise.resolve(talk.client.close()).catch(() => {});
	};
	// A phone that goes away must not leave its recording open.
	const wait = (id: string) => setTimeout(() => { try { talks.get(id)?.client.cancelDictationStream(id); } catch { /* Already closed. */ } drop(id); }, IDLE);
	return {
		async push(id: string, seq: number, audio: string) {
			let talk = talks.get(id);
			if (!talk) {
				if (seq !== 0) throw new Error("This recording has ended.");
				const client = connect();
				talk = { client, timer: wait(id), ready: Promise.resolve(client.connect()).then(() => client.startDictationStream(id, FORMAT)) };
				talks.set(id, talk);
			}
			clearTimeout(talk.timer);
			talk.timer = wait(id);
			try { await talk.ready; } catch (error) { drop(id); throw error; }
			talk.client.sendDictationStreamChunk(id, seq, audio, FORMAT);
		},
		async end(id: string, last: number, keep: boolean) {
			const talk = talks.get(id);
			if (!talk) return "";
			clearTimeout(talk.timer);
			try {
				if (!keep || last < 0) { talk.client.cancelDictationStream(id); return ""; }
				return (await talk.client.finishDictationStream(id, last)).text.trim();
			} finally { drop(id); }
		},
		close() { for (const id of [...talks.keys()]) drop(id); },
	};
}
