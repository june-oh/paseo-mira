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
	const done = () => { talk.current = null; level.setValue(0); if (!gone.current) setPhase("idle"); };

	const withLive = async (other: LiveDictation) => {
		const owner = {};
		const original = latest.current.read();
		const follow = other.subscribe(() => {
			const now = other.getState().phase;
			if (now === "idle") { follow(); done(); } else setPhase(now === "loading" ? "starting" : now);
		});
		talk.current = {
			cancel: () => other.cancel(),
			stop: async () => {
				let off = () => {};
				let timer: ReturnType<typeof setTimeout> | undefined;
				try {
					const ended = new Promise<void>(resolve => {
						off = other.subscribe(() => { if (other.getState().phase === "idle") resolve(); });
					});
					const timeout = new Promise<never>((_, reject) => {
						timer = setTimeout(() => reject(new Error("Dictation timed out")), 15_000);
					});
					await Promise.race([Promise.all([other.stop(), ended]), timeout]);
					const { error, phase } = other.getState();
					if (error || phase !== "idle") throw new Error(error || "Dictation interrupted");
					if (latest.current.read().trim() === original.trim()) throw new NoSpeech();
					return !gone.current;
				} finally { off(); clearTimeout(timer); }
			},
		};
		await other.start({
			get prompt() { return latest.current.read(); },
			insertText: text => latest.current.write(latest.current.read() + text),
			setPrompt: text => latest.current.write(text),
			gone: () => gone.current,
		}, owner);
	};

	const withPaseo = async () => {
		const id = "mira-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
		let parts: Uint8Array[] = [], size = 0, seq = 0, over = false, broken: unknown = null;
		let sent: Promise<unknown> = Promise.resolve();
		const flush = () => {
			if (!size) return;
			const audio = base64(parts), n = seq++;
			parts = []; size = 0;
			// One at a time, so the pieces arrive in order.
			sent = sent.then(() => broken ? undefined : push({ id, seq: n, audio })).catch(error => { broken ??= error; });
		};
		const finish = async (keep: boolean) => {
			if (over) return false;
			over = true;
			setPhase("finishing");
			try {
				await close();
				if (keep) flush();
				await sent;
				if (broken && keep) throw broken;
				const { text } = await end({ id, last: seq - 1, keep });
				if (keep && !text?.trim()) throw new NoSpeech();
				if (keep && !gone.current) add(text);
				return keep && !gone.current;
			} catch (error) { if (keep && !gone.current) latest.current.fail(error); return false; }
			finally { done(); }
		};
		let close = async () => {};
		talk.current = { stop: () => finish(true), cancel: () => void finish(false) };
		const stop = await listen({
			// The native side can reuse its buffer, so keep a copy.
			data: pcm => { if (over) return; parts.push(pcm.slice()); size += pcm.length; if (size >= SEND_EVERY) flush(); if (broken) void finish(true); },
			level: value => { if (!over) Animated.timing(level, { toValue: Math.max(0, Math.min(1, value)), duration: 90, useNativeDriver: true }).start(); },
			lost: () => void finish(true),
		});
		if (over) return stop();
		close = stop;
		setPhase("listening");
	};

	const start = async () => {
		if (talk.current) return;
		setPhase("starting");
		const other = live();
		try { await (other && other.getState().phase === "idle" ? withLive(other) : withPaseo()); }
		catch (error) { done(); if (!gone.current) latest.current.fail(error); }
	};
	return { phase, level, start, stop: async () => {
		try { return await talk.current?.stop() ?? false; }
		catch (error) { if (!gone.current) latest.current.fail(error); return false; }
	}, available: !!live() || hasMicrophone() };
}
