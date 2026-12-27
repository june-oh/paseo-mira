import { type RefObject, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Keyboard, Linking, Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useComposers, usePaseo, useRpc, type useSettings } from "@getpaseo/plugin/client";
import { Icon, Markdown, useToast } from "@getpaseo/plugin/client/ui";
import { btwOpen, type classifySettings, listModels, routeChat } from "../shared/classify";
import { lightModel, matches, planModel, quickModel } from "../shared/routing";
import { plainBlocks, sideAnswer } from "../shared/respond";
import { suggestionError, useLabels } from "./i18n";

// Two short words or one long word in common with a title. Less than that is often a coincidence.
const CLEAR = 4;
/** A finished chat or answer that you have not read. */
export const GREEN = "#56ae83";
export type Models = Parameters<typeof quickModel>[0];
/** `follow` is the chat of the answer that this question goes on from. */
export type Asked = { key: number; text: string; fast: boolean; follow: string | null };
/** Two questions about one answer go to its chat one after the other. */
const lines = new Map<string, Promise<unknown>>();
type Target = { id: string; title: string; running: boolean; workspaceId: string };
type State =
	| { step: "finding" }
	| { step: "choose"; targets: Target[] }
	| { step: "answering"; agentId: string }
	| { step: "answer"; agentId: string; text: string };

// Mira's own mark. The rabbit only belongs to the switch in the question box.
const MIRA = { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="2.3" width="18.8" height="4.4" rx="2.2" fill="currentColor"/><path d="M4 8.3h16a3 3 0 0 1 3 3v1.1a3 3 0 0 1-1.9 2.8v3l-3.7-2.9H4a3 3 0 0 1-3-3v-1a3 3 0 0 1 3-3z" fill="#f05a28"/><rect x="3.8" y="10.6" width="10.4" height="2.4" rx="1.2" fill="#fffdf6"/><rect x="1" y="17.1" width="15.9" height="4.4" rx="2.2" fill="currentColor"/></svg>' };

/** The answer in the font size of the sidebar. Paseo's Markdown has the size of a chat, which is too big here. */
function Answer({ text, size, line, theme }: { text: string; size: number; line: number; theme: PluginSidebarViewProps["theme"] }) {
	const blocks = plainBlocks(text);
	if (!blocks) return <Markdown>{text}</Markdown>;
	const base = { color: theme.colors.foreground, fontSize: size, lineHeight: line };
	return <View style={{ gap: 5 }}>
		{blocks.map((block, index) => <View key={index} style={{ flexDirection: "row", gap: 6 }}>
			{!!block.mark && <Text style={{ ...base, color: theme.colors.foregroundMuted }}>{block.mark}</Text>}
			<Text selectable style={{ ...base, flex: 1, minWidth: 0, fontWeight: block.bold ? "600" : "400" }}>
				{block.spans.map((span, n) => span.url
					? <Text key={n} accessibilityRole="link" onPress={() => void Linking.openURL(span.url!)} style={{ color: theme.colors.accent }}>{span.text}</Text>
					: span.bold || span.code ? <Text key={n} style={span.bold ? { fontWeight: "600" } : { fontFamily: "monospace", fontSize: size - 1 }}>{span.text}</Text> : span.text)}
			</Text>
		</View>)}
	</View>;
}

/** One side question: a single line while the answer is on its way. Then the answer, or its first line when it is long. */
export function Question({ item, old, theme, hostId, openAgent, phone, models, stored, drop, giveBack, goOn }: {
	/** Newer questions came after it, so only its question shows until a tap. */
	old: boolean;
	item: Asked; phone: boolean; models: Models;
	theme: PluginSidebarViewProps["theme"]; hostId: string; openAgent: (ref: AgentRef) => void;
	// The newest settings. Another question can save them while this one waits.
	stored: RefObject<ReturnType<typeof useSettings<(typeof classifySettings)["schema"]>>>;
	drop: (key: number) => void; giveBack: (text: string) => void;
	/** Points the box at this answer, so the next question goes to the same chat. */
	goOn: (chat: { agentId: string; text: string }) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const openChat = useRpc(btwOpen);
	const choose = useRpc(routeChat);
	const fetchModels = useRpc(listModels);
	const [state, setState] = useState<State>({ step: "finding" });
	const [expanded, setExpanded] = useState(false);
	const [peek, setPeek] = useState(false);
	useEffect(() => { setPeek(false); if (old) setExpanded(false); }, [old]);
	const open = !old || peek;
	const [seen, setSeen] = useState(false);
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
	// Its chat goes to the archive with the row, unless the user opened it or asked more in it.
	const kept = useRef(!!item.follow);
	const dismiss = () => {
		if (state.step === "answer" && !kept.current) void paseo.agents.ref(state.agentId).archive().catch(() => {});
		close();
	};
	const visit = (id: string) => { kept.current = true; openAgent(ref(id)); };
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

	// Puts the chat of an answer on the right model just before the next question in it.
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

	const ask = async (agentId: string, text: string) => {
		setState({ step: "answering", agentId });
		const result = await paseo.agents.ref(agentId).run(text, { timeoutMs: 180_000 });
		setState({ step: "answer", agentId, text: result.status === "idle" && result.lastMessage ? result.lastMessage.trim() : t("btwNeeds") });
	};

	const answer = async () => {
		const before = item.follow ? lines.get(item.follow) : undefined;
		const mine = (before ?? Promise.resolve()).catch(() => {}).then(reply);
		if (item.follow) lines.set(item.follow, mine);
		await mine;
	};
	const reply = async () => {
		setState({ step: "finding" });
		// Its own chat for each question: a shared one would send every older question along again.
		const chat = await openChat({ title: t("btwTitle"), question: asked.slice(0, 2000), fast, follow: item.follow });
		if (chat.fresh) { if (fast) setUsing(chat.label); }
		// A failed switch must not lose the question. The chat answers with the model it has.
		else await prepare(chat).catch(() => {});
		await ask(chat.agentId, asked);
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
			if (item.follow) return answer();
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

	// The size of the chat rows below it.
	const small = theme.fontSize?.sm ?? 11, size = small + 1, line = Math.round(size * 1.5);
	const button = (label: string, press: () => void, icon: string) => (
		<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={press}
			style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: phone ? 38 : 30, paddingHorizontal: 11, borderRadius: 6, backgroundColor: pressed ? c.surface2 : "transparent" })}>
			<Icon name={icon} size={14} color={c.foregroundMuted} />
			<Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: size }}>{label}</Text>
		</Pressable>
	);
	const status = t(waiting ? "btwAnswering" : state.step === "choose" ? "btwChoose" : "finished");
	const answered = state.step === "answer" ? sideAnswer(state.text) : null;
	const chat = state.step === "answering" || state.step === "answer" ? state.agentId : null;
	useEffect(() => { if (answered && open) setSeen(true); }, [!answered, open]);
	const more = !!answered && !answered.short;
	// Reading, not typing. With the box still focused, the list would scroll past the start of the answer.
	const toggle = () => { if (phone) Keyboard?.dismiss?.(); setExpanded(value => !value); };
	const tool = (label: string, press: () => void, icon: string, id: string) => (
		<Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 4, bottom: 4 }} onPress={press}
			style={{ width: phone ? 36 : 28, height: phone ? 40 : 32, alignItems: "center", justifyContent: "center" }}>
			{({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => <Icon name={icon} size={phone ? 17 : 14} color={pressed || hovered ? c.foreground : c.foregroundMuted} />}
		</Pressable>
	);
	const pad = { paddingLeft: 11, paddingRight: 12 };
	const note = { color: c.foregroundMuted, fontSize: small };

	return (
		<View testID="mira-btw-item" style={{ borderRadius: phone ? 13 : 10, overflow: "hidden", backgroundColor: c.surface1 }}>
			{waiting && <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: c.accent, opacity: 0.1 }} />}
			<View style={{ flexDirection: "row", alignItems: "flex-start", paddingRight: 3 }}>
				<Pressable accessibilityRole="button" accessibilityState={{ expanded: answered ? open && (expanded || !more) : false, busy: waiting }} accessibilityLabel={`${asked}, ${status}`}
					onPress={() => state.step === "answering" ? visit(state.agentId) : !answered ? undefined : old ? setPeek(!peek) : more && toggle()}
					style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 8, paddingLeft: 11, paddingVertical: phone ? 11 : 8 }}>
					<Animated.View style={{ paddingTop: 1, transform: [{ translateY: hop }] }}>
						<Icon icon={MIRA} size={phone ? 16 : 14} color={c.foreground} />
					</Animated.View>
					<Text testID="mira-btw-asked" numberOfLines={expanded || answered && old && peek || state.step === "choose" ? 4 : 1} style={{ flex: 1, minWidth: 0, color: answered ? c.foregroundMuted : c.foreground, fontSize: size }}>{asked}</Text>
					{answered && !open && !seen && <View testID="mira-btw-new" style={{ width: 7, height: 7, marginTop: 5, borderRadius: 4, backgroundColor: GREEN }} />}
					{answered && old && <Icon name={peek ? "ChevronUp" : "ChevronDown"} size={14} color={c.foregroundMuted} />}
					{waiting && <ActivityIndicator size="small" color={c.accent} />}
				</Pressable>
				{answered && open && chat && tool(t("btwMore"), () => { kept.current = true; goOn({ agentId: chat, text: asked }); }, "CornerDownRight", "mira-btw-more")}
				{chat && tool(t("btwOpen"), () => visit(chat), "ExternalLink", "mira-btw-open")}
				{tool(t("btwClose"), dismiss, "X", "mira-btw-close")}
			</View>
			{state.step === "choose" && <View style={{ paddingBottom: 6 }}>
				<Text style={{ color: c.foregroundMuted, fontSize: small, paddingHorizontal: 11, paddingBottom: 3 }}>{t("btwChoose")}</Text>
				{state.targets.map(target => button(t("btwSend", { title: target.title }), () => void send(target), "ArrowRight"))}
				{button(t("btwHere"), () => void run(answer, lost), "MessageSquare")}
			</View>}
			{answered && open && <View testID="mira-btw-answer" style={{ paddingBottom: 9, gap: 4 }}>
				{!!answered.text && (more && !expanded
					? <Pressable testID="mira-btw-lead" accessibilityRole="button" accessibilityLabel={`${answered.lead} · ${t("showMore")}`} onPress={toggle} style={{ ...pad, gap: 4 }}>
						<Text numberOfLines={4} style={{ color: c.foreground, fontSize: size, lineHeight: line }}>{answered.lead}</Text>
						<View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><Text style={note}>{t("showMore")}</Text><Icon name="ChevronDown" size={13} color={c.foregroundMuted} /></View>
					</Pressable>
					: <View style={pad}>
						<Answer text={answered.text} size={size} line={line} theme={theme} />
					</View>)}
				{answered.drawn && (expanded || !more) && <Text style={{ ...note, ...pad }}>{t("btwDrawn")}</Text>}
				{expanded && more && <Pressable testID="mira-btw-less" accessibilityRole="button" onPress={toggle} style={{ ...pad, minHeight: phone ? 32 : 22, flexDirection: "row", alignItems: "center", gap: 3 }}>
					<Text style={note}>{t("collapse")}</Text><Icon name="ChevronUp" size={13} color={c.foregroundMuted} />
					{!!using && <Text numberOfLines={1} style={{ ...note, flex: 1, textAlign: "right" }}>{using}</Text>}
				</Pressable>}
				{hint && button(t("btwSend", { title: hint.title }), () => void send(hint), "ArrowRight")}
			</View>}
		</View>
	);
}
