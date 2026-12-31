import { connectHost, type HostClient } from "./host";

// Plugins have no call for Paseo's own dictation.
const FORMAT = "audio/pcm;rate=16000;bits=16";
const IDLE = 60_000;
type Talk = { client: HostClient; ready: Promise<void>; timer: ReturnType<typeof setTimeout> };

export function dictation(connect = () => connectHost("dictate")) {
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
				talk = { client, timer: wait(id), ready: Promise.resolve(client.connect()).then(() => {
					if (talks.get(id)?.client === client) return client.startDictationStream(id, FORMAT);
				}) };
				talks.set(id, talk);
			}
			clearTimeout(talk.timer);
			talk.timer = wait(id);
			try { await talk.ready; } catch (error) { drop(id); throw error; }
			if (talks.get(id) !== talk) return;
			talk.client.sendDictationStreamChunk(id, seq, audio, FORMAT);
		},
		async end(id: string, last: number, keep: boolean) {
			const talk = talks.get(id);
			if (!talk) return "";
			try {
				if (!keep || last < 0) { talk.client.cancelDictationStream(id); return ""; }
				return (await talk.client.finishDictationStream(id, last)).text.trim();
			} finally { drop(id); }
		},
		close() { for (const id of [...talks.keys()]) drop(id); },
	};
}
