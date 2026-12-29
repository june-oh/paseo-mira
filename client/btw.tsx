import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, Text, useWindowDimensions, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { classifySettings, listModels } from "../shared/classify";
import { type Asked, type Models, GREEN, Question } from "./asked";
import { useLabels } from "./i18n";
import { useDictation } from "./dictate";
import { inputStyle, useReveal } from "./keyboard";
import { MicrophoneDenied, NoSpeech } from "./microphone";

// The newest answers stay open. Older ones fold to their question, and the oldest go behind one line.
const OPEN = 1;
const LINES = 5;

// A "by the way" box: send a stray question to the chat it belongs to, or answer it right here.
export function Btw({ theme, hostId, openAgent, phone, onTyping, onCovered }: {
	phone: boolean;
	onTyping?: (typing: boolean) => void;
	// Phones only. Reports how far the keyboard hides the field, so the list moves just that much.
	onCovered?: (by: number, top: number) => void;
	theme: PluginSidebarViewProps["theme"]; hostId: string; openAgent: (ref: AgentRef) => void;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const fetchModels = useRpc(listModels);
	const settings = useSettings(classifySettings);
	const [draft, setText] = useState("");
	// Dictation adds to the text between two renders, so it reads the newest text here.
	const words = useRef("");
	const setDraft = (next: string | ((now: string) => string)) => { words.current = typeof next === "function" ? next(words.current) : next; setText(words.current); };
	const voice = useDictation({ read: () => words.current, write: setDraft, fail: error => toast.error(t(error instanceof MicrophoneDenied ? "btwMicDenied" : error instanceof NoSpeech ? "btwNoSpeech" : "btwDictateFailed")) });
	const talking = voice.phase !== "idle";
	const [focused, setFocused] = useState(false);
	const [models, setModels] = useState<Models>([]);
	// What the user just tapped, ahead of the saved setting.
	const [marked, setMarked] = useState<boolean | null>(null);
	const hop = useRef(new Animated.Value(0)).current;
	useEffect(() => { fetchModels({}).then(({ ranked }) => setModels(ranked), () => {}); }, []);
	const { field, typing, reveal, onLayout } = useReveal(onCovered);
	const c = theme.colors;
	// Each question leaves the field at once and goes on in its own row, so the next one can follow.
	const [asked, setAsked] = useState<Asked[]>([]);
	const count = useRef(0);
	const [earlier, setEarlier] = useState(false);
	// On desktop the box does not scroll with the chats, so its answers scroll on their own. A phone has one scroller for all.
	const { height } = useWindowDimensions();
	const list = useRef<ComponentRef<typeof ScrollView>>(null);
	const fresh = useRef(false);
	const [unread, setUnread] = useState(new Set<number>());
	const onUnread = useCallback((key: number, value: boolean) => setUnread(old => {
		if (old.has(key) === value) return old;
		const next = new Set(old);
		if (value) next.add(key); else next.delete(key);
		return next;
	}), []);
	const hidden = Math.max(0, asked.length - LINES);
	// Only the selected row can update the destination. Late replies cannot undo New chat.
	const [active, setActive] = useState<number | null>(null);
	const follow = asked.find(row => row.key === active);
	const drop = useCallback((key: number) => setAsked(list => list.filter(item => item.key !== key)), []);
	const linked = useCallback((key: number, agentId: string) => {
		setAsked(list => list.map(row => row.key === key ? { ...row, agentId } : row));
	}, []);
	const goOn = (key: number) => { setActive(key); input.current?.focus(); };
	const input = useRef<ComponentRef<typeof TextInput>>(null);
	const find = (value: string) => {
		const text = value.trim();
		if (!text || (follow && !follow.agentId)) return;
		setDraft("");
		fresh.current = true;
		const key = ++count.current;
		const id = follow?.agentId ?? null;
		setAsked(list => [...list,
			{ key, text, fast, follow: id, agentId: id }]);
		setActive(key);
	};
	// Give a question back that could not go out, unless the user already typed another.
	const giveBack = (text: string) => { if (!words.current.trim()) setDraft(text); };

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

	// Sending while the microphone is open first waits for the last words.
	const unreadCount = asked.slice(0, hidden).filter(item => unread.has(item.key)).length;
	const sending = useRef(false);
	const submit = async () => {
		if (sending.current || (talking && voice.phase !== "listening")) return;
		sending.current = true;
		try {
			if (talking && !await voice.stop()) return;
			find(words.current);
		} finally { sending.current = false; }
	};

	const ready = (!follow || !!follow.agentId) && ((!talking && !!draft.trim()) || voice.phase === "listening");
	const tool = { width: phone ? 32 : 28, height: phone ? 32 : 28, marginBottom: phone ? 5 : 3, borderRadius: phone ? 9 : 7, alignItems: "center", justifyContent: "center" } as const;

	const rows = <View style={{ borderRadius: phone ? 13 : 10, overflow: "hidden", backgroundColor: c.surface1 }}>
			{hidden > 0 && <Pressable testID="mira-btw-earlier" accessibilityRole="button" accessibilityState={{ expanded: earlier }} onPress={() => setEarlier(!earlier)}
				style={{ minHeight: phone ? 34 : 24, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11 }}>
				<Text style={{ flex: 1, color: c.foregroundMuted, fontSize: theme.fontSize?.sm ?? 11 }}>{t("btwEarlier", { count: hidden })}</Text>
				{!earlier && unreadCount > 0 && <Text style={{ color: GREEN }}>{t("btwUnread", { count: unreadCount })}</Text>}
				<Icon name={earlier ? "ChevronUp" : "ChevronDown"} size={14} color={c.foregroundMuted} />
			</Pressable>}
			{/* Hidden rows stay mounted, because an answer can still be on its way to one. */}
			{asked.map((item, index) => <View key={item.key} style={index < hidden && !earlier ? { display: "none" } : undefined}><Question onUnread={onUnread} item={item} active={item.key === active} old={index < asked.length - OPEN} {...{ theme, hostId, openAgent, phone, models, stored, drop, giveBack, goOn, linked }} /></View>)}
	</View>;

	return (
		<View testID="mira-btw" style={{ marginHorizontal: phone ? 14 : 10, marginTop: phone ? 4 : 6, gap: 4, flexShrink: phone ? 0 : 1 }}>
			{!asked.length ? null : phone ? rows : <ScrollView ref={list} testID="mira-btw-list" style={{ flexGrow: 0, maxHeight: Math.round(height * 0.32) }}
				onContentSizeChange={() => { if (fresh.current) { fresh.current = false; list.current?.scrollToEnd({ animated: false }); } }}>{rows}</ScrollView>}
			{follow && <View testID="mira-btw-follow" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingLeft: phone ? 14 : 11, minHeight: phone ? 36 : 28 }}>
				<Icon name="CornerDownRight" size={14} color={c.accent} />
				<Text numberOfLines={1} style={{ flex: 1, minWidth: 0, color: c.foregroundMuted, fontSize: 13 }}>{follow.text}</Text>
				<Pressable accessibilityRole="button" accessibilityLabel={t("newChat")} hitSlop={4} onPress={() => setActive(null)}
					style={{ paddingHorizontal: 6, minHeight: phone ? 40 : 30, alignItems: "center", justifyContent: "center" }}>
					<Text style={{ color: c.accent, fontSize: 13 }}>+ {t("newChat")}</Text>
				</Pressable>
			</View>}
			<View ref={field} onLayout={onLayout} collapsable={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, paddingLeft: phone ? 14 : 11, paddingRight: phone ? 5 : 2, borderRadius: phone ? 13 : 10, borderWidth: 1, borderColor: focused ? c.accent : c.border, backgroundColor: c.surface0 }}>
				<TextInput ref={input} value={draft} onChangeText={(value: string) => {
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
					returnKeyType="send" accessibilityLabel={t(follow ? "btwMore" : fast ? "btwFastPlaceholder" : "btwPlaceholder")}
					placeholder={t(voice.phase === "listening" ? "btwListening" : voice.phase === "starting" ? "btwMic" : voice.phase === "finishing" ? "btwWriting" : follow ? "btwMore" : fast ? "btwFastPlaceholder" : "btwPlaceholder")} placeholderTextColor={c.foregroundMuted}
					style={{ ...inputStyle(phone, !!onCovered), color: c.foreground }} />
				{voice.available && <Pressable testID="mira-btw-mic" accessibilityRole="button" accessibilityState={{ selected: talking, busy: voice.phase === "starting" || voice.phase === "finishing" }}
					accessibilityLabel={t(talking ? "btwDictateStop" : "btwDictate")} disabled={voice.phase === "finishing"} hitSlop={4}
					onPress={() => void (talking ? voice.stop() : voice.start())} style={tool}>
					{voice.phase === "listening" && <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: 99, backgroundColor: c.accent, opacity: 0.22,
						transform: [{ scale: voice.level.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.35] }) }] }} />}
					{voice.phase === "starting" || voice.phase === "finishing" ? <ActivityIndicator size="small" color={c.accent} />
						: <Icon name={talking ? "Square" : "Mic"} size={talking ? (phone ? 14 : 12) : phone ? 18 : 15} color={talking ? c.accent : c.foregroundMuted} />}
				</Pressable>}
				{models.length > 0 && saved && <Pressable testID="mira-btw-fast" accessibilityRole="switch" accessibilityState={{ checked: fast }}
					accessibilityLabel={t("btwFast")} hitSlop={6} onPress={() => void toggleFast()}
					style={tool}>
					{fast && <View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: tool.borderRadius, backgroundColor: c.accent, opacity: 0.2 }} />}
					<Animated.View style={{ transform: [{ translateY: hop }] }}>
						<Icon name="Rabbit" size={phone ? 19 : 16} color={fast ? c.accent : c.foregroundMuted} />
					</Animated.View>
				</Pressable>}
				<Pressable accessibilityRole="button" accessibilityLabel={t("btwAsk")} disabled={!ready} onPress={() => void submit()}
					style={{ ...tool, backgroundColor: ready ? c.accent : "transparent" }}>
					<Icon name="ArrowUp" size={phone ? 18 : 15} color={ready ? c.accentForeground : c.foregroundMuted} />
				</Pressable>
			</View>
		</View>
	);
}
