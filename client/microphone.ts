import { Platform } from "react-native";

// Plugins cannot import the app's audio code. Every Expo module of the app is on globalThis.expo.modules.
// That lookup follows Tidy Voice Prompt, client/expo-modules.ts.
//   https://github.com/YoungCatChen/paseo-tidy-voice-prompt @ 72c76da, MIT License, Copyright YoungCat CHEN
type Listener = { remove(): void };
interface TwoWayAudio {
	initialize(): Promise<boolean>;
	startDictation?(): boolean | Promise<boolean>;
	toggleRecording(on: boolean): boolean | Promise<boolean>;
	releaseAudioSession?(): void;
	getMicrophonePermissionsAsync(): Promise<{ granted: boolean }>;
	requestMicrophonePermissionsAsync(): Promise<{ granted: boolean }>;
	addListener(event: string, run: (event: { data: any }) => void): Listener;
}
export interface Hearing { data(pcm: Uint8Array): void; level(value: number): void; lost(): void; cancelled(): boolean }
export class MicrophoneDenied extends Error {}
export class NoSpeech extends Error {}

function phoneAudio(): TwoWayAudio | null {
	try { return (globalThis as any).expo?.modules?.ExpoTwoWayAudio ?? null; } catch { return null; }
}
export function hasMicrophone() {
	return Platform.OS === "web" ? !!(globalThis as any).navigator?.mediaDevices?.getUserMedia : !!phoneAudio();
}

/** Starts to listen. The result stops it. */
export function listen(hearing: Hearing): Promise<() => Promise<void>> {
	return Platform.OS === "web" ? onWeb(hearing) : onPhone(hearing);
}

async function onPhone({ data, level, lost, cancelled }: Hearing) {
	const audio = phoneAudio()!;
	const permission = await audio.getMicrophonePermissionsAsync();
	if (cancelled()) return async () => {};
	if (!permission.granted && !(await audio.requestMicrophonePermissionsAsync()).granted) throw new MicrophoneDenied();
	if (cancelled()) return async () => {};
	await audio.initialize();
	if (cancelled()) return async () => {};
	const listeners = [
		audio.addListener("onMicrophoneData", e => data(e.data)),
		audio.addListener("onInputVolumeLevelData", e => level(e.data)),
		audio.addListener("onAudioInterruption", e => { if (e.data === "blocked") lost(); }),
	];
	let open = true;
	// Paseo shares this one engine and counts its own users, so never call tearDown here.
	const stop = async () => {
		if (!open) return;
		open = false;
		try { await audio.toggleRecording(false); audio.releaseAudioSession?.(); }
		finally { for (const listener of listeners) listener.remove(); }
	};
	try { if (!await (audio.startDictation ? audio.startDictation() : audio.toggleRecording(true))) throw new Error("The microphone did not start."); }
	catch (error) { await stop().catch(() => {}); throw error; }
	return stop;
}

async function onWeb({ data, level, lost, cancelled }: Hearing) {
	const web = globalThis as any;
	const stream = await web.navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
		.catch((error: Error) => { throw error.name === "NotAllowedError" ? new MicrophoneDenied() : error; });
	if (cancelled()) {
		for (const track of stream.getTracks()) track.stop();
		return async () => {};
	}
	const context = new web.AudioContext({ sampleRate: 16000 });
	const source = context.createMediaStreamSource(stream), tap = context.createScriptProcessor(4096, 1, 1);
	tap.onaudioprocess = (e: any) => {
		const wave: Float32Array = e.inputBuffer.getChannelData(0), pcm = new Int16Array(wave.length);
		let sum = 0;
		for (let i = 0; i < wave.length; i++) { const v = Math.max(-1, Math.min(1, wave[i])); pcm[i] = v * 32767; sum += v * v; }
		data(new Uint8Array(pcm.buffer));
		level(Math.min(1, Math.sqrt(sum / wave.length) * 6));
	};
	source.connect(tap); tap.connect(context.destination);
	stream.getTracks()[0].onended = lost;
	return async () => { tap.disconnect(); source.disconnect(); for (const track of stream.getTracks()) { track.onended = null; track.stop(); } await context.close(); };
}
