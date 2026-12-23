import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, usePaseo, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { btwOpen, classifySettings, listModels, routeChat } from "../shared/classify";
import { matches } from "../shared/routing";
import { suggestionError, useLabels } from "./i18n";

const OLD = 2 * 24 * 60 * 60 * 1000;
// The box shows plain text, so drop code fences and inline backticks.
const plain = (text: string) => text.replace(/^```.*\n?/gm, "").replace(/`([^`\n]+)`/g, "$1").trim();
type Target = { id: string; title: string; running: boolean; workspaceId: string };
type State =
	| { step: "idle" }
	| { step: "finding" }
	| { step: "choose"; targets: Target[] }
	| { step: "answering"; agentId: string }
	| { step: "answer"; agentId: string; text: string };

// A "by the way" box: send a stray question to the chat it belongs to, or answer it right here.
export function Btw({ theme, hostId, openAgent, phone, onTyping }: {
	phone: boolean;
	// Reports the box position while typing, so a phone can scroll it above the keyboard.
	onTyping?: (y: number | null) => void;
	theme: PluginSidebarViewProps["theme"]; hostId: string; openAgent: (ref: AgentRef) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const open = useRpc(btwOpen);
	const choose = useRpc(routeChat);
	const fetchModels = useRpc(listModels);
	const settings = useSettings(classifySettings);
	const [draft, setDraft] = useState("");
	const [focused, setFocused] = useState(false);
	const [state, setState] = useState<State>({ step: "idle" });
	const [age, setAge] = useState<{ agentId: string; days: number; compacts: boolean } | null>(null);
	const lock = useRef(false);
	const top = useRef(0);
	const typing = useRef(false);
	const c = theme.colors;
	const ref = (id: string): AgentRef => ({ kind: "agent", hostId, id, key: JSON.stringify([hostId, id]) });
	const close = () => { setState({ step: "idle" }); setDraft(""); };
	const run = async (work: () => Promise<void>) => {
		if (lock.current) return;
		lock.current = true;
		try { await work(); }
		catch (error) {
			setState({ step: "idle" });
			toast.error(suggestionError(t, error instanceof Error ? error.message : String(error)));
		} finally { lock.current = false; }
	};

	const find = () => run(async () => {
		const text = draft.trim();
		if (!text) return;
		setState({ step: "finding" });
		const { entries } = await paseo.agents.list();
		const recent = [...entries].sort((a, b) => Date.parse(b.agent.lastUserMessageAt ?? "") - Date.parse(a.agent.lastUserMessageAt ?? "") || 0);
		const chats: Target[] = recent.flatMap(({ agent: a }) =>
			a.title && a.workspaceId && !a.archivedAt && !a.background && a.status !== "closed" && a.labels?.mira !== "btw"
				? [{ id: a.id, title: a.title.slice(0, 140), running: a.status === "running", workspaceId: a.workspaceId }] : []);
		const local = matches(text, chats, "") as Target[];
		let targets = local.slice(0, 2);
		const items = local.length ? local : chats.slice(0, 5);
		if (items.length && text.length <= 2000) {
			try {
				const { ranked } = await fetchModels({});
				const picked = settings.status === "ready" ? settings.values.btwModel : "";
				const model = ranked.find(m => m.provider + "/" + m.model === picked) ?? ranked[0];
				if (model) {
					const n = await choose({ workspaceId: items[0].workspaceId, provider: model.provider, model: model.model,
						text, current: "", light: true, titles: items.map(item => item.title) });
					targets = items[n - 1] ? [items[n - 1]] : [];
				}
			} catch { /* Keep the local matches. */ }
		}
		setState({ step: "choose", targets });
	});

	const send = (target: Target) => run(async () => {
		await paseo.agents.ref(target.id).send(draft.trim(), target.running ? { activeTurnBehavior: "steer" } : undefined);
		close();
		toast.show(t("btwSent"));
		openAgent(ref(target.id));
	});

	const ask = (agentId: string, text: string) => async () => {
		setState({ step: "answering", agentId });
		const result = await paseo.agents.ref(agentId).run(text, { timeoutMs: 180_000 });
		setState({ step: "answer", agentId, text: result.status === "idle" && result.lastMessage ? plain(result.lastMessage) : t("btwNeeds") });
	};

	const here = () => run(async () => {
		const chat = await open({ fresh: false, title: t("btwTitle") });
		const days = Math.floor((Date.now() - Date.parse(chat.createdAt)) / 86_400_000);
		setAge(Date.now() - Date.parse(chat.createdAt) > OLD ? { agentId: chat.agentId, days, compacts: /^(claude|codex)/.test(chat.provider) } : null);
		await ask(chat.agentId, draft.trim())();
		setDraft("");
	});

	const handoff = (oldId: string) => run(async () => {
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

	const button = (label: string, press: () => void, icon: string) => (
		<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={press}
			style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 32, paddingHorizontal: 8, borderRadius: 6, backgroundColor: pressed ? c.surface2 : "transparent" })}>
			<Icon name={icon} size={14} color={c.foregroundMuted} />
			<Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: 13 }}>{label}</Text>
		</Pressable>
	);

	return (
		<View testID="mira-btw" onLayout={event => {
			const y = event.nativeEvent.layout.y;
			const moved = y !== top.current;
			top.current = y;
			if (moved && typing.current) onTyping?.(y);
		}} style={{ marginHorizontal: phone ? 14 : 10, marginTop: 4, borderRadius: 10, backgroundColor: state.step === "idle" ? "transparent" : c.surface1 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 4, margin: state.step === "idle" ? 0 : 4, paddingLeft: 11, paddingRight: 3, borderRadius: 10, borderWidth: 1, borderColor: focused ? c.accent : c.border, backgroundColor: c.surface0 }}>
				<TextInput value={draft} onChangeText={(value: string) => { setDraft(value); if (state.step === "choose") setState({ step: "idle" }); }}
					onSubmitEditing={() => void find()} onFocus={() => { typing.current = true; setFocused(true); onTyping?.(top.current); }}
					onBlur={() => { typing.current = false; setFocused(false); onTyping?.(null); }}
					// A tap on a focused field sends no focus event, so scroll on the tap too.
					onPressIn={() => onTyping?.(top.current)}
					returnKeyType="send" accessibilityLabel={t("btwPlaceholder")}
					placeholder={t("btwPlaceholder")} placeholderTextColor={c.foregroundMuted}
					style={{ flex: 1, minWidth: 0, minHeight: phone ? 40 : 34, color: c.foreground, fontSize: 13, outlineWidth: 0 }} />
				<Pressable accessibilityRole="button" accessibilityLabel={t("btwAsk")} disabled={!draft.trim()} onPress={() => void find()}
					style={{ width: 28, height: 28, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: draft.trim() ? c.accent : c.surface2 }}>
					<Icon name="ArrowUp" size={15} color={draft.trim() ? c.accentForeground : c.foregroundMuted} />
				</Pressable>
			</View>
			{state.step !== "idle" && <View style={{ paddingHorizontal: 4, paddingBottom: 6, gap: 2 }}>
				{state.step === "finding" && <Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 8 }}>{t("btwFinding")}</Text>}
				{state.step === "choose" && <>
					{state.targets.map(target => button(t("btwSend", { title: target.title }), () => void send(target), "ArrowRight"))}
					{button(t("btwHere"), () => void here(), "MessageSquare")}
					{button(t("btwClose"), close, "X")}
				</>}
				{state.step === "answering" && <>
					<Text style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 8 }}>{t("btwAnswering")}</Text>
					{button(t("btwOpen"), () => openAgent(ref(state.agentId)), "ExternalLink")}
				</>}
				{state.step === "answer" && <>
					<ScrollView style={{ maxHeight: 220, paddingHorizontal: 8 }} nestedScrollEnabled>
						<Text selectable style={{ color: c.foreground, fontSize: 13, lineHeight: 19 }}>{state.text}</Text>
					</ScrollView>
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
