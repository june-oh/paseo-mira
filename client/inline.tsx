import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, usePaseo } from "@getpaseo/plugin/client";
import { Icon, Markdown, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { actionsOf, answered, answerOf, decision, describe, headline, plainLine, questionsOf, type Pending, type Picks, type Texts } from "../shared/respond";
import { useLabels } from "./i18n";
import { inputStyle, useReveal } from "./keyboard";

export type InlineKind = "permission" | "question" | "finished";
export const isInline = (kind: string | null): kind is InlineKind => kind === "permission" || kind === "question" || kind === "finished";
export interface Handled { key: string; kind: InlineKind; note: string; quiet?: boolean }

// Rows in these three tabs open in place. Other rows still open the chat.
export const Inline = createContext<{
	kind: InlineKind; open: string | null; toggle: (key: string | null) => void;
	handled: Handled | null; finish: (done: Handled) => void;
	// Keeps a row in its tab while an answer is on its way. The chat may leave the tab before the host replies.
	hold: (row: { key: string; kind: InlineKind } | null) => void;
	onTyping?: (typing: boolean) => void; onCovered?: (by: number) => void;
} | null>(null);

type Peek = { requests: Pending[] } | { answer: string } | { failed: true };

// Read straight from the host, only for rows on screen. Nothing is stored.
export function usePeek(reference: AgentRef, kind: InlineKind | null, stamp: string) {
	const paseo = usePaseo();
	const [peek, setPeek] = useState<Peek | null>(null);
	const [again, setAgain] = useState(0);
	useEffect(() => {
		if (!kind) return setPeek(null);
		let live = true;
		const agent = paseo.agents.ref(reference.id);
		const fail = () => { if (live) setPeek({ failed: true }); };
		if (kind === "finished") {
			agent.timeline.refetch({ direction: "tail", limit: 12, projection: "projected" }).then(page => {
				const last = page.entries.map(entry => entry.item).filter(item => item.type === "assistant_message" && item.text.trim()).at(-1);
				if (live) setPeek({ answer: last?.type === "assistant_message" ? last.text.trim() : "" });
			}, fail);
			return () => { live = false; };
		}
		const show = (list: readonly unknown[]) => { if (live) setPeek({ requests: list as Pending[] }); };
		// A later event is newer than the first read, so it wins.
		let updated = false;
		const stop = paseo.agents.subscribe(update => {
			if (update.kind !== "upsert" || update.agent.id !== reference.id) return;
			updated = true;
			show(update.agent.pendingPermissions);
		});
		agent.refresh().then(result => { if (!updated) show(result?.agent.pendingPermissions ?? []); }, fail);
		return () => { live = false; stop(); };
	}, [reference.id, kind, stamp, again]);
	const wanted = peek && "requests" in peek ? peek.requests.find(item => (item.kind === "question") === (kind === "question")) : undefined;
	const line = wanted ? headline(wanted) : peek && "answer" in peek ? plainLine(peek.answer) : "";
	return { peek, request: wanted, line, retry: () => setAgain(n => n + 1) };
}

export function InlineBody({ reference, theme, peek, onOpen }: {
	reference: AgentRef; theme: PluginSidebarViewProps["theme"]; peek: ReturnType<typeof usePeek>; onOpen: (ref: AgentRef) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const inline = useContext(Inline)!;
	const [busy, setBusy] = useState<string | null>(null);
	const lock = useRef(false);
	const c = theme.colors;
	const agent = () => paseo.agents.ref(reference.id);
	const run = async (id: string, note: string, work: () => Promise<unknown>, quiet = false) => {
		if (lock.current) return;
		lock.current = true;
		setBusy(id);
		inline.hold({ key: reference.key, kind: inline.kind });
		try {
			await work();
			inline.finish({ key: reference.key, kind: inline.kind, note, quiet });
		} catch {
			toast.error(t("actionFailed"));
			// The request may be gone already. Show what the chat waits for now.
			peek.retry();
		} finally { inline.hold(null); lock.current = false; setBusy(null); }
	};
	const { request } = peek;
	const state = peek.peek;
	const links = <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
		<Quiet icon="ExternalLink" label={t("btwOpen")} press={() => onOpen(reference)} color={c.foregroundMuted} />
		{inline.kind === "finished" && <Quiet icon="Check" label={t("inlineSeen")} color={c.foregroundMuted}
			press={() => void run("seen", t("inlineSeen"), async () => {
				const at = (await agent().refresh())?.agent.attentionTimestamp;
				if (at) await agent().setMetadata({ miraSeen: at });
			})} />}
	</View>;
	let body: React.ReactNode;
	if (!state) body = <ActivityIndicator size="small" color={c.accent} style={{ alignSelf: "flex-start", margin: 6 }} />;
	else if ("failed" in state) body = <Quiet icon="RotateCcw" label={t("retry")} press={peek.retry} color={c.foreground} />;
	else if ("answer" in state) body = <>
		{!!state.answer && <ScrollView style={{ maxHeight: 220, flexGrow: 0 }} nestedScrollEnabled><Markdown>{state.answer}</Markdown></ScrollView>}
		<Field theme={theme} placeholder={t("inlineFollow")} busy={busy === "send"}
			send={text => void run("send", t("inlineSent"), () => agent().send(text))} />
	</>;
	else if (!request) body = null;
	else if (request.kind === "question") body = <Questions key={request.id} request={request} theme={theme} busy={busy === "answer"}
		submit={response => void run("answer", t("inlineAnswered"), () => agent().respondToPermission({ requestId: request.id, response }))} />;
	else {
		const { title, note, body: detail, markdown } = describe(request);
		const actions = actionsOf(request);
		body = <>
			<Text style={{ color: c.foregroundMuted, fontSize: 13 }}>{title === "Bash" ? t("inlineCommand") : title}</Text>
			{note && note !== detail && <Text style={{ color: c.foreground, fontSize: 13 }}>{note}</Text>}
			{!!detail && <ScrollView nestedScrollEnabled style={{ maxHeight: 200, flexGrow: 0, borderRadius: 8, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface0 }} contentContainerStyle={{ padding: 10 }}>
				{markdown ? <Markdown>{detail}</Markdown> : <Text selectable style={{ color: c.foreground, fontSize: 12, lineHeight: 18, fontFamily: "monospace" }}>{detail}</Text>}
			</ScrollView>}
			<View style={{ flexDirection: actions.length > 2 ? "column" : "row", gap: 8 }}>
				{actions.map(action => <Button key={action.id} theme={theme} primary={action.primary} busy={busy === action.id} disabled={!!busy} grow={actions.length <= 2}
					icon={action.behavior === "allow" ? "Check" : "X"} label={action.label ?? t(action.behavior === "allow" ? "inlineAccept" : "inlineDeny")}
					press={() => void run(action.id, t(action.behavior === "allow" ? "inlineAccepted" : "inlineDenied"),
						() => agent().respondToPermission({ requestId: request.id, response: decision(action) }), action.behavior === "deny")} />)}
			</View>
		</>;
	}
	return <View testID="mira-inline" style={{ paddingHorizontal: 9, paddingTop: 3, paddingBottom: 4, gap: 9 }}>{body}{links}</View>;
}

function Questions({ request, theme, busy, submit }: {
	request: Pending; theme: PluginSidebarViewProps["theme"]; busy: boolean; submit: (response: ReturnType<typeof answerOf>) => void;
}) {
	const { t } = useLabels();
	const [picks, setPicks] = useState<Picks>({});
	const [texts, setTexts] = useState<Texts>({});
	const questions = questionsOf(request);
	const c = theme.colors;
	// An unknown form can only be answered in the chat.
	if (!questions) return <Text style={{ color: c.foreground, fontSize: 14 }}>{request.title ?? request.name}</Text>;
	const pick = (q: number, option: number) => {
		const multi = questions[q].multi;
		setPicks(old => {
			const now = old[q] ?? [];
			return { ...old, [q]: now.includes(option) ? now.filter(n => n !== option) : multi ? [...now, option].sort((a, b) => a - b) : [option] };
		});
		if (!multi) setTexts(old => ({ ...old, [q]: "" }));
	};
	const write = (q: number, value: string) => {
		setTexts(old => ({ ...old, [q]: value }));
		if (!questions[q].multi && value.trim()) setPicks(old => ({ ...old, [q]: [] }));
	};
	return <>
		{questions.map((q, i) => <View key={i} style={{ gap: 6 }}>
			<Text style={{ color: c.foreground, fontSize: 14, lineHeight: 20 }}>{q.question}</Text>
			{q.options.map((option, n) => {
				const on = !!picks[i]?.includes(n);
				return <Pressable key={n} accessibilityRole={q.multi ? "checkbox" : "radio"} accessibilityState={{ checked: on }} accessibilityLabel={option.label}
					disabled={busy} onPress={() => pick(i, n)}
					style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 42, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9, borderWidth: 1, borderColor: on ? c.accent : c.border }}>
					<Icon name={q.multi ? (on ? "SquareCheck" : "Square") : on ? "CircleDot" : "Circle"} size={17} color={on ? c.accent : c.foregroundMuted} />
					<View style={{ flex: 1, minWidth: 0 }}>
						<Text style={{ color: c.foreground, fontSize: 14 }}>{option.label}</Text>
						{!!option.description && <Text style={{ color: c.foregroundMuted, fontSize: 12 }}>{option.description}</Text>}
					</View>
				</Pressable>;
			})}
			{q.other && <Field theme={theme} placeholder={q.placeholder ?? t("inlineOther")} busy={false} value={texts[i] ?? ""} change={value => write(i, value)} />}
		</View>)}
		<Button theme={theme} primary icon="Check" label={t("inlineSubmit")} busy={busy} disabled={busy || !answered(questions, picks, texts)}
			press={() => submit(answerOf(request, questions, picks, texts))} />
	</>;
}

// With send, an input with its own button. Without it, a plain field in a form.
function Field({ theme, placeholder, busy, send, value, change }: {
	theme: PluginSidebarViewProps["theme"]; placeholder: string; busy: boolean; send?: (text: string) => void; value?: string; change?: (text: string) => void;
}) {
	const { t } = useLabels();
	const { onTyping, onCovered } = useContext(Inline)!;
	const { field, typing, reveal, onLayout } = useReveal(onCovered);
	const [draft, setDraft] = useState("");
	const [focused, setFocused] = useState(false);
	const c = theme.colors;
	const current = value ?? draft;
	const ready = !busy && !!current.trim();
	const go = (text = current) => { if (send && !busy && text.trim()) send(text.trim()); };
	useEffect(() => () => { if (typing.current) onTyping?.(false); }, []);
	return <View ref={field} onLayout={onLayout} collapsable={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, paddingLeft: 12, paddingRight: 5, borderRadius: 11, borderWidth: 1, borderColor: focused ? c.accent : c.border, backgroundColor: c.surface0 }}>
		<TextInput value={current} editable={!busy} placeholder={placeholder} accessibilityLabel={placeholder} placeholderTextColor={c.foregroundMuted}
			onChangeText={(next: string) => {
				// Some phone keyboards type a new line instead of submitting. Treat it as Enter.
				const entered = !!onCovered && next.includes("\n");
				const clean = entered ? next.replace(/\n/g, " ") : next;
				(change ?? setDraft)(clean);
				if (entered) go(clean);
			}}
			onSubmitEditing={() => go()} returnKeyType={send ? "send" : "done"}
			multiline={!!onCovered} submitBehavior={onCovered ? "submit" : undefined} onPressIn={reveal}
			onFocus={() => { typing.current = true; setFocused(true); onTyping?.(true); reveal(); }}
			onBlur={() => { typing.current = false; setFocused(false); onTyping?.(false); }}
			style={{ ...inputStyle(true, !!onCovered), color: c.foreground }} />
		{send && <Pressable accessibilityRole="button" accessibilityLabel={t("inlineFollow")} disabled={!ready} onPress={() => go()} hitSlop={6}
			style={{ width: 32, height: 32, marginBottom: 5, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: ready ? c.accent : "transparent" }}>
			{busy ? <ActivityIndicator size="small" color={c.foregroundMuted} /> : <Icon name="ArrowUp" size={18} color={ready ? c.accentForeground : c.foregroundMuted} />}
		</Pressable>}
	</View>;
}

function Button({ theme, label, icon, primary, busy, disabled, grow, press }: {
	theme: PluginSidebarViewProps["theme"]; label: string; icon: string; primary?: boolean; busy: boolean; disabled: boolean; grow?: boolean; press: () => void;
}) {
	const c = theme.colors;
	const ink = primary ? c.accentForeground : c.foreground;
	return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }} disabled={disabled} onPress={press}
		style={({ pressed }) => ({ flex: grow ? 1 : undefined, minHeight: 42, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 9,
			borderWidth: 1, borderColor: primary ? c.accent : c.border, backgroundColor: primary ? c.accent : pressed ? c.surface2 : "transparent", opacity: disabled && !busy ? 0.45 : pressed ? 0.8 : 1 })}>
		{busy ? <ActivityIndicator size="small" color={ink} /> : <Icon name={icon} size={15} color={ink} />}
		<Text style={{ flexShrink: 1, color: ink, fontSize: 14, fontWeight: "600" }}>{label}</Text>
	</Pressable>;
}

function Quiet({ icon, label, press, color }: { icon: string; label: string; press: () => void; color: string }) {
	return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} hitSlop={4}
		style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34, paddingHorizontal: 2, opacity: pressed ? 0.6 : 1 })}>
		<Icon name={icon} size={14} color={color} />
		<Text style={{ color, fontSize: 13 }}>{label}</Text>
	</Pressable>;
}
