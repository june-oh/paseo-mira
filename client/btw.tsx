import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useAgents, useComposers, usePaseo, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon, Markdown, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { btwOpen, classifySettings, listModels, routeChat } from "../shared/classify";
import { matches, planModel, quickModel } from "../shared/routing";
import { suggestionError, useLabels } from "./i18n";
import { useDictation } from "./dictate";
import { inputStyle, useReveal } from "./keyboard";
import { MicrophoneDenied, NoSpeech } from "./microphone";

// Two short words or one long word in common with a title. Less than that is often a coincidence.
const CLEAR = 4;
const OLD = 2 * 24 * 60 * 60 * 1000;
type Target = { id: string; title: string; running: boolean; workspaceId: string };
type State =
	| { step: "idle" }
	| { step: "finding" }
	| { step: "choose"; targets: Target[] }
	| { step: "answering"; agentId: string }
	| { step: "answer"; agentId: string; text: string };

// A "by the way" box: send a stray question to the chat it belongs to, or answer it right here.
export function Btw({ theme, hostId, openAgent, phone, onTyping, onCovered }: {
	phone: boolean;
	onTyping?: (typing: boolean) => void;
	// Phones only. Reports how far the keyboard hides the field, so the list moves just that much.
	onCovered?: (by: number) => void;
	theme: PluginSidebarViewProps["theme"]; hostId: string; openAgent: (ref: AgentRef) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const open = useRpc(btwOpen);
	const choose = useRpc(routeChat);
	const fetchModels = useRpc(listModels);
	const settings = useSettings(classifySettings);
	const [draft, setText] = useState("");
	// Dictation adds to the text between two renders, so it reads the newest text here.
	const words = useRef("");
	const setDraft = (next: string | ((now: string) => string)) => { words.current = typeof next === "function" ? next(words.current) : next; setText(words.current); };
	const voice = useDictation({ read: () => words.current, write: setDraft, fail: error => toast.error(t(error instanceof MicrophoneDenied ? "btwMicDenied" : error instanceof NoSpeech ? "btwNoSpeech" : "btwDictateFailed")) });
	const talking = voice.phase !== "idle";
	// The question in progress. The field empties at once, so the user sees that Enter worked.
	const [asked, setAsked] = useState("");
	const [focused, setFocused] = useState(false);
	const [state, setState] = useState<State>({ step: "idle" });
	const [age, setAge] = useState<{ agentId: string; days: number; compacts: boolean } | null>(null);
	// A chat the model found while the answer was on its way.
	const [hint, setHint] = useState<Target | null>(null);
	const turn = useRef(0);
	const chatId = useAgents({ where: agent => agent.labels?.mira === "btw" })[0]?.id ?? "";
	const [composer] = useComposers({ agentId: chatId });
	const [models, setModels] = useState<Parameters<typeof quickModel>[0]>([]);
	// What the user just tapped, ahead of the saved setting.
	const [marked, setMarked] = useState<boolean | null>(null);
	// The fast model that is answering, by name.
	const [using, setUsing] = useState("");
	const hop = useRef(new Animated.Value(0)).current;
	const side = useRef({ id: chatId, composer });
	side.current = { id: composer ? chatId : "", composer };
	useEffect(() => { fetchModels({}).then(({ ranked }) => setModels(ranked), () => {}); }, []);
	const lock = useRef(false);
	const sent = useRef("");
	const { field, typing, reveal, onLayout } = useReveal(onCovered);
	const c = theme.colors;
	const ref = (id: string): AgentRef => ({ kind: "agent", hostId, id, key: JSON.stringify([hostId, id]) });
	const close = () => { turn.current++; setHint(null); setState({ step: "idle" }); setAsked(""); };
	const busy = state.step === "finding" || state.step === "answering";
	const run = async (work: () => Promise<void>) => {
		if (lock.current) return;
		lock.current = true;
		try { await work(); }
		catch (error) {
			setState({ step: "idle" });
			// Give the question back, unless the user already typed another.
			setDraft(current => current || sent.current);
			toast.error(suggestionError(t, error instanceof Error ? error.message : String(error)));
		} finally { lock.current = false; }
	};

	// The rabbit only marks how the next question goes out. The model changes when a question is sent.
	const saved = settings.status === "ready" ? settings.values : null;
	const fast = marked ?? !!saved?.btwFast;
	// A question can go out right after a tap, so read the newest settings when saving.
	const stored = useRef(settings);
	stored.current = settings;
	const toggleFast = async () => {
		if (settings.status !== "ready") return;
		const next = !fast;
		setMarked(next);
		if (next) {
			hop.setValue(0);
			Animated.sequence([
				Animated.timing(hop, { toValue: -7, duration: 130, useNativeDriver: true }),
				Animated.spring(hop, { toValue: 0, friction: 4, tension: 140, useNativeDriver: true }),
			]).start();
		}
		try { await settings.save({ ...settings.values, btwFast: next }, settings.revision); }
		catch { /* The mark still holds for this session. */ }
	};

	// Puts the open side chat on the right model just before a question. It never starts another chat.
	const prepare = async (chat: { agentId: string; provider: string }) => {
		setUsing("");
		if (!saved) return;
		const own = models.filter(m => m.provider === chat.provider);
		// A chat made a moment ago takes a little while to appear here.
		for (let i = 0; i < 20 && side.current.id !== chat.agentId; i++) await new Promise(done => setTimeout(done, 100));
		const target = side.current.id === chat.agentId ? side.current.composer : undefined;
		const now = target?.agent;
		if (!target || !now?.model) return;
		const change = planModel({ fast, now: { model: now.model, thinking: now.thinking }, quick: quickModel(own), back: stored.current.status === "ready" ? stored.current.values.btwBack : saved.btwBack,
			picked: saved.btwModel.startsWith(chat.provider + "/") ? saved.btwModel.slice(chat.provider.length + 1) : "" });
		// Save the way back first, so a failed switch cannot lose it.
		const latest = stored.current;
		if (latest.status === "ready" && JSON.stringify(change.back) !== JSON.stringify(latest.values.btwBack)) {
			await latest.save({ ...latest.values, btwFast: fast, btwBack: change.back }, latest.revision);
		}
		if (change.to) {
			if (change.to.model !== now.model) await target.setModel(change.to.model);
			if (change.to.thinking) await target.setThinking(change.to.thinking);
		}
		const model = change.to?.model ?? now.model;
		if (fast) setUsing(own.find(m => m.model === model)?.label ?? model);
	};

	const find = (value = draft) => run(async () => {
		const text = value.trim();
		if (!text) return;
		turn.current++;
		setHint(null);
		sent.current = text;
		setAsked(text);
		setDraft("");
		setState({ step: "finding" });
		const { entries } = await paseo.agents.list();
		const recent = [...entries].sort((a, b) => Date.parse(b.agent.lastUserMessageAt ?? "") - Date.parse(a.agent.lastUserMessageAt ?? "") || 0);
		const chats: Target[] = recent.flatMap(({ agent: a }) =>
			a.title && a.workspaceId && !a.archivedAt && !a.background && a.status !== "closed" && a.labels?.mira !== "btw"
				? [{ id: a.id, title: a.title.slice(0, 140), running: a.status === "running", workspaceId: a.workspaceId }] : []);
		// A clear title match needs no model. It waits for a tap before anything is sent.
		const targets = matches(text, chats, "", CLEAR).slice(0, 2) as Target[];
		if (targets.length) return setState({ step: "choose", targets });
		// Otherwise answer at once and look for a better chat meanwhile.
		void suggest(text, chats, turn.current);
		await answer(text);
	});

	// Sending while the microphone is open first waits for the last words.
	const submit = async () => {
		if (talking) await voice.stop();
		await find(words.current);
	};

	const suggest = async (text: string, chats: Target[], asking: number) => {
		const near = matches(text, chats, "") as Target[];
		const items = [...near, ...chats.filter(chat => !near.includes(chat))].slice(0, 5);
		if (!items.length || text.length > 2000) return;
		try {
			const { ranked } = await fetchModels({});
			const picked = settings.status === "ready" ? settings.values.btwModel : "";
			const model = ranked.find(m => m.provider + "/" + m.model === picked) ?? ranked[0];
			if (!model) return;
			const n = await choose({ workspaceId: items[0].workspaceId, provider: model.provider, model: model.model,
				text, current: "", light: true, titles: items.map(item => item.title) });
			if (turn.current === asking) setHint(items[n - 1] ?? null);
		} catch { /* The answer stands on its own. */ }
	};

	const send = (target: Target) => run(async () => {
		await paseo.agents.ref(target.id).send(asked, target.running ? { activeTurnBehavior: "steer" } : undefined);
		sent.current = "";
		close();
		toast.show(t("btwSent"));
		openAgent(ref(target.id));
	});

	const ask = (agentId: string, text: string) => async () => {
		setState({ step: "answering", agentId });
		const result = await paseo.agents.ref(agentId).run(text, { timeoutMs: 180_000 });
		setState({ step: "answer", agentId, text: result.status === "idle" && result.lastMessage ? result.lastMessage.trim() : t("btwNeeds") });
	};

	const answer = async (text: string) => {
		const chat = await open({ fresh: false, title: t("btwTitle") });
		const days = Math.floor((Date.now() - Date.parse(chat.createdAt)) / 86_400_000);
		setAge(Date.now() - Date.parse(chat.createdAt) > OLD ? { agentId: chat.agentId, days, compacts: /^(claude|codex)/.test(chat.provider) } : null);
		setState({ step: "answering", agentId: chat.agentId });
		// A failed switch must not lose the question. The chat answers with the model it has.
		await prepare(chat).catch(() => {});
		await ask(chat.agentId, text)();
		sent.current = "";
	};
	const here = () => run(() => answer(asked));

	const handoff = (oldId: string) => run(async () => {
		turn.current++;
		setHint(null);
		sent.current = "";
		setAsked("");
		setState({ step: "answering", agentId: oldId });
		const summary = await paseo.agents.ref(oldId).run(
			"Summarize this conversation for a new chat: open questions, decisions and facts worth keeping. Under 200 words.", { timeoutMs: 180_000 });
		if (!summary.lastMessage) throw new Error("RADAR_incomplete");
		const chat = await open({ fresh: true, title: t("btwTitle") });
		await ask(chat.agentId, "Context carried over from the previous BTW chat. Reply with one short line.\n\n" + summary.lastMessage)();
		await paseo.agents.ref(oldId).archive();
		setAge(null);
	});

	const compact = (agentId: string) => run(async () => {
		await paseo.agents.ref(agentId).send("/compact");
		setAge(null);
		toast.show(t("btwSent"));
	});

	const ready = !!draft.trim() || voice.phase === "listening";
	const tool = { width: phone ? 32 : 28, height: phone ? 32 : 28, marginBottom: phone ? 5 : 3, borderRadius: phone ? 9 : 7, alignItems: "center", justifyContent: "center" } as const;
	const button = (label: string, press: () => void, icon: string) => (
		<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={press}
			style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 32, paddingHorizontal: 8, borderRadius: 6, backgroundColor: pressed ? c.surface2 : "transparent" })}>
			<Icon name={icon} size={14} color={c.foregroundMuted} />
			<Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: 13 }}>{label}</Text>
		</Pressable>
	);

	const progress = (label: string) => (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 28, paddingHorizontal: 8 }}>
			<ActivityIndicator size="small" color={c.accent} />
			<Text style={{ color: c.foregroundMuted, fontSize: 12 }}>{label}</Text>
		</View>
	);

	return (
		<View testID="mira-btw" style={{ marginHorizontal: phone ? 14 : 10, marginTop: 4, borderRadius: phone ? 13 : 10, backgroundColor: state.step === "idle" ? "transparent" : c.surface1 }}>
			<View ref={field} onLayout={onLayout} collapsable={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, paddingLeft: phone ? 14 : 11, paddingRight: phone ? 5 : 2, borderRadius: phone ? 13 : 10, borderWidth: 1, borderColor: focused ? c.accent : c.border, backgroundColor: c.surface0 }}>
				<TextInput value={draft} onChangeText={(value: string) => {
					// Some phone keyboards type a new line instead of submitting. Treat it as Enter.
					const entered = !!onCovered && value.includes("\n");
					const next = entered ? value.replace(/\n/g, " ") : value;
					setDraft(next);
					if (entered) void submit();
				}}
					onSubmitEditing={() => void submit()}
					onFocus={() => { typing.current = true; setFocused(true); onTyping?.(true); reveal(); }}
					onBlur={() => { typing.current = false; setFocused(false); onTyping?.(false); }}
					// A tap on a focused field sends no focus event, so check on the tap too.
					onPressIn={reveal}
					// On phones the field grows with a long question. Return still sends.
					multiline={!!onCovered} submitBehavior={onCovered ? "submit" : undefined}
					returnKeyType="send" accessibilityLabel={t("btwPlaceholder")}
					placeholder={t(voice.phase === "listening" ? "btwListening" : voice.phase === "starting" ? "btwMic" : voice.phase === "finishing" ? "btwWriting" : fast ? "btwFastPlaceholder" : "btwPlaceholder")} placeholderTextColor={c.foregroundMuted}
					style={{ ...inputStyle(phone, !!onCovered), color: c.foreground }} />
				{voice.available && <Pressable testID="mira-btw-mic" accessibilityRole="button" accessibilityState={{ selected: talking, busy: voice.phase === "starting" || voice.phase === "finishing" }}
					accessibilityLabel={t(talking ? "btwDictateStop" : "btwDictate")} disabled={busy || voice.phase === "finishing"} hitSlop={4}
					onPress={() => void (talking ? voice.stop() : voice.start())} style={{ ...tool, opacity: busy ? 0.6 : 1 }}>
					{voice.phase === "listening" && <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: 99, backgroundColor: c.accent, opacity: 0.22,
						transform: [{ scale: voice.level.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.35] }) }] }} />}
					{voice.phase === "starting" || voice.phase === "finishing" ? <ActivityIndicator size="small" color={c.accent} />
						: <Icon name={talking ? "Square" : "Mic"} size={talking ? (phone ? 14 : 12) : phone ? 18 : 15} color={talking ? c.accent : c.foregroundMuted} />}
				</Pressable>}
				{models.length > 0 && saved && <Pressable testID="mira-btw-fast" accessibilityRole="switch" accessibilityState={{ checked: fast, disabled: busy }}
					accessibilityLabel={t("btwFast")} disabled={busy} hitSlop={6} onPress={() => void toggleFast()}
					style={{ ...tool, opacity: busy ? 0.6 : 1 }}>
					{fast && <View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: tool.borderRadius, backgroundColor: c.accent, opacity: 0.2 }} />}
					<Animated.View style={{ transform: [{ translateY: hop }] }}>
						<Icon name="Rabbit" size={phone ? 19 : 16} color={fast ? c.accent : c.foregroundMuted} />
					</Animated.View>
				</Pressable>}
				<Pressable accessibilityRole="button" accessibilityLabel={t("btwAsk")} disabled={busy || !ready} onPress={() => void submit()}
					style={{ ...tool, backgroundColor: !busy && ready ? c.accent : "transparent" }}>
					<Icon name="ArrowUp" size={phone ? 18 : 15} color={!busy && ready ? c.accentForeground : c.foregroundMuted} />
				</Pressable>
			</View>
			{state.step !== "idle" && <View style={{ paddingHorizontal: 4, paddingTop: 6, paddingBottom: 6, gap: 2 }}>
				{!!asked && <Text testID="mira-btw-asked" numberOfLines={3} style={{ alignSelf: "flex-end", maxWidth: "90%", marginHorizontal: 4, marginBottom: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, overflow: "hidden", backgroundColor: c.surface2, color: c.foreground, fontSize: 13 }}>{asked}</Text>}
				{state.step === "finding" && progress(t("btwFinding"))}
				{state.step === "choose" && <>
					<Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 8 }}>{t("btwChoose")}</Text>
					{state.targets.map(target => button(t("btwSend", { title: target.title }), () => void send(target), "ArrowRight"))}
					{button(t("btwHere"), () => void here(), "MessageSquare")}
					{button(t("btwClose"), close, "X")}
				</>}
				{state.step === "answering" && <>
					{progress(using ? t("btwFastAnswering", { model: using }) : t("btwAnswering"))}
					{button(t("btwOpen"), () => openAgent(ref(state.agentId)), "ExternalLink")}
				</>}
				{state.step === "answer" && <>
					<ScrollView style={{ maxHeight: 220, paddingHorizontal: 8 }} nestedScrollEnabled>
						<Markdown>{state.text}</Markdown>
					</ScrollView>
					{!!using && <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 2 }}>
						<Icon name="Rabbit" size={13} color={c.accent} />
						<Text numberOfLines={1} style={{ color: c.foregroundMuted, fontSize: 12 }}>{using}</Text>
					</View>}
					{hint && button(t("btwSend", { title: hint.title }), () => void send(hint), "ArrowRight")}
					{button(t("btwOpen"), () => openAgent(ref(state.agentId)), "ExternalLink")}
					{age && <>
						<Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 8 }}>{t("btwOld", { days: age.days })}</Text>
						{button(t("btwHandoff"), () => void handoff(age.agentId), "Forward")}
						{age.compacts && button(t("btwCompact"), () => void compact(age.agentId), "Minimize2")}
					</>}
					{button(t("btwClose"), close, "X")}
				</>}
			</View>}
		</View>
	);
}
