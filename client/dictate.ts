import { useEffect, useRef, useState } from "react";
import { Animated, Platform } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { dictateEnd, dictatePush } from "../shared/dictate";
import { hasMicrophone, listen, NoSpeech } from "./microphone";

/** What the Live Dictation plugin shares on desktop. It writes the words while you speak. */
interface LiveDictation {
	getState(): { phase: "idle" | "loading" | "listening" | "finishing"; error: string | null };
	subscribe(run: () => void): () => void;
	start(sink: { readonly prompt: string; insertText(text: string): void; setPrompt(text: string): void; gone(): boolean }, owner: object): Promise<void>;
	stop(): Promise<void>;
	cancel(): void;
}
const live = () => Platform.OS === "web" ? (globalThis as any)[Symbol.for("june-oh.live-dictation")] as LiveDictation | undefined : undefined;
export type DictationPhase = "idle" | "starting" | "listening" | "finishing";

const SEND_EVERY = 16000; // half a second of 16-bit sound at 16 kHz
function base64(parts: Uint8Array[]) {
	let raw = "";
	for (const part of parts) for (let i = 0; i < part.length; i += 8192) raw += String.fromCharCode(...part.subarray(i, i + 8192));
	return btoa(raw);
}

/** Live Dictation when it is there, else Paseo's own dictation with this device's microphone. */
export function useDictation({ read, write, fail }: { read: () => string; write: (text: string) => void; fail: (error: unknown) => void }) {
	const push = useRpc(dictatePush), end = useRpc(dictateEnd);
	const [phase, setPhase] = useState<DictationPhase>("idle");
	const level = useRef(new Animated.Value(0)).current;
	const latest = useRef({ read, write, fail });
	latest.current = { read, write, fail };
	const talk = useRef<{ stop(): Promise<boolean>; cancel(): void } | null>(null);
	const gone = useRef(false);
	// Fast Refresh and StrictMode mount twice, so set it on each mount.
	useEffect(() => { gone.current = false; return () => { gone.current = true; talk.current?.cancel(); }; }, []);

	const add = (text: string) => {
		if (!text) return;
		const before = latest.current.read();
		latest.current.write(before && !/\s$/.test(before) && !/^\s/.test(text) ? before + " " + text : before + text);
	};
	// A session owns its callbacks and deadline. Revoking it releases submit()
	// immediately, even if the recorder or an RPC never settles.
	const start = async () => {
		if (talk.current || gone.current) return;
		const other = live();
		let timer: ReturnType<typeof setTimeout> | undefined;
		let release = () => {};
		let detach = () => {};
		let finish: () => Promise<void>;
		let stopping = false;
		let resolve!: (ok: boolean) => void;
		const result = new Promise<boolean>(done => { resolve = done; });
		const active = () => talk.current === session;
		const complete = (ok: boolean, error?: unknown) => {
			if (!active()) return;
			talk.current = null;
			clearTimeout(timer);
			resolve(ok && !gone.current);
			level.setValue(0);
			if (!gone.current) setPhase("idle");
			detach();
			if (!ok) release();
			if (error && !gone.current) latest.current.fail(error);
		};
		const fail = (error: unknown) => complete(false, error);
		const deadline = () => {
			clearTimeout(timer);
			timer = setTimeout(() => fail(new Error("Dictation timed out")), 15_000);
		};
		const session = {
			cancel: () => complete(false),
			stop: () => {
				if (stopping || !active()) return Promise.resolve(false);
				stopping = true;
				setPhase("finishing");
				deadline();
				void finish().then(() => complete(true), fail);
				return result;
			},
		};
		talk.current = session;
		setPhase("starting");
		deadline();

		const withLive = async (other: LiveDictation) => {
			const original = latest.current.read();
			let ended!: () => void;
			const idle = new Promise<void>(done => { ended = done; });
			let listening = false;
			release = () => {
				ended();
				if (other.getState().phase !== "idle") other.cancel();
			};
			finish = async () => {
				await Promise.all([other.stop(), idle]);
				if (!active()) return;
				const { error } = other.getState();
				if (error) throw new Error(error);
				if (latest.current.read().trim() === original.trim()) throw new NoSpeech();
			};
			detach = other.subscribe(() => {
				if (!active()) return;
				const { phase, error } = other.getState();
				if (phase === "idle") {
					ended();
					// The shared controller is free for a different composer now.
					detach();
					detach = release = () => {};
					if (error) fail(new Error(error));
					else if (!stopping) complete(false);
				} else if (!stopping && phase === "listening" && !listening) {
					listening = true;
					clearTimeout(timer);
					setPhase("listening");
				} else if (!stopping && phase === "finishing" && listening) {
					listening = false;
					setPhase("finishing");
					deadline();
				}
			});
			await other.start({
				get prompt() { return latest.current.read(); },
				insertText: text => { if (active()) latest.current.write(latest.current.read() + text); },
				setPrompt: text => { if (active()) latest.current.write(text); },
				gone: () => !active() || gone.current,
			}, {});
		};

		const withPaseo = async () => {
			const id = "mira-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
			let parts: Uint8Array[] = [], size = 0, seq = 0;
			let sent = Promise.resolve();
			let close = async () => {};
			let closing: Promise<void> | undefined;
			const stopMic = () => closing ??= close();
			const flush = () => {
				if (!size || !active()) return;
				const audio = base64(parts), n = seq++;
				parts = []; size = 0;
				sent = sent.then(async () => {
					if (!active()) return;
					if (!stopping) deadline();
					await push({ id, seq: n, audio });
					if (active() && !stopping) clearTimeout(timer);
				}).catch(fail);
			};
			release = () => {
				void stopMic().catch(() => {});
				if (seq) void end({ id, last: seq - 1, keep: false }).catch(() => {});
			};
			finish = async () => {
				await stopMic();
				if (!active()) return;
				flush();
				await sent;
				if (!active()) return;
				const { text } = await end({ id, last: seq - 1, keep: true });
				if (!text?.trim()) throw new NoSpeech();
				if (active()) add(text);
			};
			const stop = await listen({
				cancelled: () => !active() || stopping,
				data: pcm => {
					if (!active() || stopping) return;
					parts.push(pcm.slice()); size += pcm.length;
					if (size >= SEND_EVERY) flush();
				},
				level: value => {
					if (active() && !stopping) Animated.timing(level, { toValue: Math.max(0, Math.min(1, value)), duration: 90, useNativeDriver: true }).start();
				},
				lost: () => { if (active()) void session.stop(); },
			});
			if (!active() || stopping) return stop();
			close = stop;
			clearTimeout(timer);
			setPhase("listening");
		};
		try {
			await Promise.race([other && other.getState().phase === "idle" ? withLive(other) : withPaseo(), result]);
		} catch (error) { fail(error); }
	};
	return {
		phase, level, start, available: !!live() || hasMicrophone(),
		stop: () => talk.current?.stop() ?? Promise.resolve(false),
		cancel: () => talk.current?.cancel(),
	};
}
