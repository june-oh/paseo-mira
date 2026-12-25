import { type RefObject, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useComposers, usePaseo, useRpc, type useSettings } from "@getpaseo/plugin/client";
import { Icon, Markdown, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { btwOpen, type classifySettings, listModels, routeChat } from "../shared/classify";
import { lightModel, matches, planModel, quickModel } from "../shared/routing";
import { suggestionError, useLabels } from "./i18n";

// Two short words or one long word in common with a title. Less than that is often a coincidence.
const CLEAR = 4;
/** A finished chat or answer that you have not read. */
export const GREEN = "#56ae83";
const OLD = 2 * 24 * 60 * 60 * 1000;
export type Models = Parameters<typeof quickModel>[0];
export type Asked = { key: number; text: string; fast: boolean };
/** The side chats in use, and the line in which questions take one. Two questions never get the same chat. */
export type Line = { busy: Set<string>; last: Promise<unknown> };
type Target = { id: string; title: string; running: boolean; workspaceId: string };
type State =
	| { step: "finding" }
	| { step: "choose"; targets: Target[] }
	| { step: "answering"; agentId: string }
	| { step: "answer"; agentId: string; text: string };

/** One side question: a single line while the answer is on its way, then a dot. A tap opens the answer. */
export function Question({ item, line, theme, hostId, openAgent, phone, models, stored, drop, giveBack }: {
	item: Asked; line: Line; phone: boolean; models: Models;
	theme: PluginSidebarViewProps["theme"]; hostId: string; openAgent: (ref: AgentRef) => void;
	// The newest settings. Another question can save them while this one waits.
	stored: RefObject<ReturnType<typeof useSettings<(typeof classifySettings)["schema"]>>>;
	drop: (key: number) => void; giveBack: (text: string) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const open = useRpc(btwOpen);
	const choose = useRpc(routeChat);
	const fetchModels = useRpc(listModels);
	const [state, setState] = useState<State>({ step: "finding" });
	const [expanded, setExpanded] = useState(false);
	const [seen, setSeen] = useState(false);
	const [age, setAge] = useState<{ agentId: string; days: number; compacts: boolean } | null>(null);
	// A chat the model found while the answer was on its way.
	const [hint, setHint] = useState<Target | null>(null);
	// The model that is answering, by name.
	const [using, setUsing] = useState("");
	const [chatId, setChatId] = useState("");
	const [composer] = useComposers({ agentId: chatId });
	const side = useRef({ id: chatId, composer });
	side.current = { id: composer ? chatId : "", composer };
	const lock = useRef(false);
	const { fast, text: asked } = item;
	const c = theme.colors;
	const ref = (id: string): AgentRef => ({ kind: "agent", hostId, id, key: JSON.stringify([hostId, id]) });
	const close = () => drop(item.key);
	const saved = () => stored.current.status === "ready" ? stored.current.values : null;
	const run = async (work: () => Promise<void>, lost?: () => void) => {
		if (lock.current) return;
		lock.current = true;
		try { await work(); }
		catch (error) {
			lost?.();
			toast.error(suggestionError(t, error instanceof Error ? error.message : String(error)));
		} finally { lock.current = false; }
	};
	const lost = () => { close(); giveBack(asked); };

	// Puts a side chat on the right model just before a question. It never starts another chat.
	const prepare = async (chat: { agentId: string; provider: string; cold: boolean }) => {
		const values = saved();
		if (!values) return;
		setChatId(chat.agentId);
		const own = models.filter(m => m.provider === chat.provider);
		// A chat made a moment ago takes a little while to appear here.
		for (let i = 0; i < 20 && side.current.id !== chat.agentId; i++) await new Promise(done => setTimeout(done, 100));
		const target = side.current.id === chat.agentId ? side.current.composer : undefined;
		const now = target?.agent;
		if (!target || !now?.model) return;
		const change = planModel({ fast, now: { model: now.model, thinking: now.thinking }, quick: quickModel(own), light: lightModel(own), cold: chat.cold, back: (saved() ?? values).btwBack,
			picked: values.btwModel.startsWith(chat.provider + "/") ? values.btwModel.slice(chat.provider.length + 1) : "" });
		// Save the way back first, so a failed switch cannot lose it.
		const latest = stored.current;
		if (latest.status === "ready" && JSON.stringify(change.back) !== JSON.stringify(latest.values.btwBack)) {
			await latest.save({ ...latest.values, btwBack: change.back }, latest.revision);
		}
		if (change.to) {
			if (change.to.model !== now.model) await target.setModel(change.to.model);
			if (change.to.thinking) await target.setThinking(change.to.thinking);
		}
		const model = change.to?.model ?? now.model;
		if (fast) setUsing(own.find(m => m.model === model)?.label ?? model);
	};

	// Questions take a side chat one after another. A chat that still answers is left alone, so the next question
	// gets another one and both answers come at the same time.
	const take = (fresh: boolean) => {
		const next = line.last.catch(() => {}).then(async () => {
			const chat = await open({ fresh, title: t("btwTitle"), busy: [...line.busy] });
			line.busy.add(chat.agentId);
			// A failed switch must not lose the question. The chat answers with the model it has.
			if (!fresh) await prepare(chat).catch(() => {});
			return chat;
		});
		line.last = next;
		return next;
	};

	const ask = async (agentId: string, text: string) => {
		setState({ step: "answering", agentId });
		const result = await paseo.agents.ref(agentId).run(text, { timeoutMs: 180_000 });
		setState({ step: "answer", agentId, text: result.status === "idle" && result.lastMessage ? result.lastMessage.trim() : t("btwNeeds") });
	};

	const answer = async () => {
		setState({ step: "finding" });
		const chat = await take(false);
		try {
			const old = Date.now() - Date.parse(chat.createdAt);
			setAge(old > OLD ? { agentId: chat.agentId, days: Math.floor(old / 86_400_000), compacts: /^(claude|codex)/.test(chat.provider) } : null);
			await ask(chat.agentId, asked);
		} finally { line.busy.delete(chat.agentId); }
	};

	const suggest = async (chats: Target[]) => {
		const near = matches(asked, chats, "") as Target[];
		const items = [...near, ...chats.filter(chat => !near.includes(chat))].slice(0, 5);
		if (!items.length || asked.length > 2000) return;
		try {
			const { ranked } = await fetchModels({});
			const picked = saved()?.btwModel ?? "";
			const model = ranked.find(m => m.provider + "/" + m.model === picked) ?? ranked[0];
			if (!model) return;
			const n = await choose({ workspaceId: items[0].workspaceId, provider: model.provider, model: model.model,
				text: asked, current: "", light: true, titles: items.map(chat => chat.title) });
			setHint(items[n - 1] ?? null);
		} catch { /* The answer stands on its own. */ }
	};

	useEffect(() => {
		void run(async () => {
			const { entries } = await paseo.agents.list();
			const recent = [...entries].sort((a, b) => Date.parse(b.agent.lastUserMessageAt ?? "") - Date.parse(a.agent.lastUserMessageAt ?? "") || 0);
			const chats: Target[] = recent.flatMap(({ agent: a }) =>
				a.title && a.workspaceId && !a.archivedAt && !a.background && a.status !== "closed" && a.labels?.mira !== "btw"
					? [{ id: a.id, title: a.title.slice(0, 140), running: a.status === "running", workspaceId: a.workspaceId }] : []);
			// A clear title match needs no model. It waits for a tap before anything is sent.
			const targets = matches(asked, chats, "", CLEAR).slice(0, 2) as Target[];
			if (targets.length) return setState({ step: "choose", targets });
			// Otherwise answer at once and look for a better chat meanwhile.
			void suggest(chats);
			await answer();
		}, lost);
	}, []);

	const send = (target: Target) => run(async () => {
		await paseo.agents.ref(target.id).send(asked, target.running ? { activeTurnBehavior: "steer" } : undefined);
		close();
		toast.show(t("btwSent"));
		openAgent(ref(target.id));
	});

	const handoff = (oldId: string) => {
		const before = state;
		return run(async () => {
			setState({ step: "answering", agentId: oldId });
			line.busy.add(oldId);
			try {
				const summary = await paseo.agents.ref(oldId).run(
					"Summarize this conversation for a new chat: open questions, decisions and facts worth keeping. Under 200 words.", { timeoutMs: 180_000 });
				if (!summary.lastMessage) throw new Error("RADAR_incomplete");
				const chat = await take(true);
				try { await ask(chat.agentId, "Context carried over from the previous BTW chat. Reply with one short line.\n\n" + summary.lastMessage); }
				finally { line.busy.delete(chat.agentId); }
				await paseo.agents.ref(oldId).archive();
				setAge(null);
			} finally { line.busy.delete(oldId); }
		}, () => setState(before));
	};

	const compact = (agentId: string) => run(async () => {
		await paseo.agents.ref(agentId).send("/compact");
		setAge(null);
		toast.show(t("btwSent"));
	});

	// The mark of a side question hops until the answer is there.
	const waiting = state.step === "finding" || state.step === "answering";
	const hop = useRef(new Animated.Value(0)).current;
	useEffect(() => {
		if (!waiting) return;
		const loop = Animated.loop(Animated.sequence([
			Animated.timing(hop, { toValue: -4, duration: 170, useNativeDriver: true }),
			Animated.spring(hop, { toValue: 0, friction: 4, tension: 140, useNativeDriver: true }),
			Animated.delay(650),
		]));
		loop.start();
		return () => { loop.stop(); hop.setValue(0); };
	}, [waiting]);

	const size = phone ? 14 : 13;
	const button = (label: string, press: () => void, icon: string) => (
		<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={press}
			style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: phone ? 38 : 30, paddingHorizontal: 11, borderRadius: 6, backgroundColor: pressed ? c.surface2 : "transparent" })}>
			<Icon name={icon} size={14} color={c.foregroundMuted} />
			<Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: 13 }}>{label}</Text>
		</Pressable>
	);
	const status = t(waiting ? "btwAnswering" : state.step === "choose" ? "btwChoose" : "finished");

	return (
		<View testID="mira-btw-item" style={{ borderRadius: phone ? 13 : 10, overflow: "hidden", backgroundColor: c.surface1 }}>
			{waiting && <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: c.accent, opacity: 0.1 }} />}
			<View style={{ flexDirection: "row", alignItems: "flex-start" }}>
				<Pressable accessibilityRole="button" accessibilityState={{ expanded, busy: waiting }} accessibilityLabel={`${asked}, ${status}`}
					onPress={() => state.step === "answering" ? openAgent(ref(state.agentId)) : state.step === "answer" && (setSeen(true), setExpanded(!expanded))}
					style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 8, paddingLeft: 11, paddingVertical: phone ? 11 : 8 }}>
					<Animated.View style={{ paddingTop: 1, transform: [{ translateY: hop }] }}>
						<Icon name={fast ? "Rabbit" : "MessageCircleQuestion"} size={phone ? 17 : 15} color={c.accent} />
					</Animated.View>
					<Text testID="mira-btw-asked" numberOfLines={expanded || state.step === "choose" ? 4 : 1} style={{ flex: 1, minWidth: 0, color: seen ? c.foregroundMuted : c.foreground, fontSize: size }}>{asked}</Text>
					{waiting && <ActivityIndicator size="small" color={c.accent} />}
					{state.step === "answer" && !seen && <View testID="mira-btw-new" style={{ width: 7, height: 7, marginTop: phone ? 6 : 5, borderRadius: 4, backgroundColor: GREEN }} />}
					{state.step === "answer" && <Icon name={expanded ? "ChevronUp" : "ChevronDown"} size={16} color={c.foregroundMuted} />}
				</Pressable>
				<Pressable accessibilityRole="button" accessibilityLabel={t("btwClose")} hitSlop={4} onPress={close}
					style={{ width: phone ? 38 : 30, minHeight: phone ? 40 : 34, alignItems: "center", justifyContent: "center" }}>
					<Icon name="X" size={15} color={c.foregroundMuted} />
				</Pressable>
			</View>
			{state.step === "choose" && <View style={{ paddingBottom: 6 }}>
				<Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 11, paddingBottom: 3 }}>{t("btwChoose")}</Text>
				{state.targets.map(target => button(t("btwSend", { title: target.title }), () => void send(target), "ArrowRight"))}
				{button(t("btwHere"), () => void run(answer, lost), "MessageSquare")}
			</View>}
			{state.step === "answer" && expanded && <View style={{ paddingBottom: 6, gap: 2 }}>
				<ScrollView style={{ maxHeight: 260, paddingHorizontal: 11 }} nestedScrollEnabled>
					<Markdown>{state.text}</Markdown>
				</ScrollView>
				{!!using && <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 2 }}>
					<Icon name="Rabbit" size={13} color={c.accent} />
					<Text numberOfLines={1} style={{ color: c.foregroundMuted, fontSize: 12 }}>{using}</Text>
				</View>}
				{hint && button(t("btwSend", { title: hint.title }), () => void send(hint), "ArrowRight")}
				{button(t("btwOpen"), () => openAgent(ref(state.agentId)), "ExternalLink")}
				{age && <>
					<Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 11 }}>{t("btwOld", { days: age.days })}</Text>
					{button(t("btwHandoff"), () => void handoff(age.agentId), "Forward")}
					{age.compacts && button(t("btwCompact"), () => void compact(age.agentId), "Minimize2")}
				</>}
			</View>}
		</View>
	);
}
