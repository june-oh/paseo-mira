import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { classifySettings, listModels } from "../shared/classify";
import { type Asked, type Models, Question } from "./asked";
import { useLabels } from "./i18n";
import { useDictation } from "./dictate";
import { inputStyle, useReveal } from "./keyboard";
import { MicrophoneDenied, NoSpeech } from "./microphone";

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
	const drop = useCallback((key: number) => setAsked(list => list.filter(item => item.key !== key)), []);
	// The answer that the next question goes on from. One question uses it, and then the box is plain again.
	const [follow, setFollow] = useState<{ agentId: string; text: string } | null>(null);
	const goOn = (chat: { agentId: string; text: string }) => { setFollow(chat); input.current?.focus(); };
	const input = useRef<ComponentRef<typeof TextInput>>(null);
	const find = (value: string) => {
		const text = value.trim();
		if (!text) return;
		setDraft("");
		setAsked(list => [...list, { key: ++count.current, text, fast, follow: follow?.agentId ?? null }]);
		setFollow(null);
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
	const submit = async () => {
		if (talking) await voice.stop();
		find(words.current);
	};

	const ready = !!draft.trim() || voice.phase === "listening";
	const tool = { width: phone ? 32 : 28, height: phone ? 32 : 28, marginBottom: phone ? 5 : 3, borderRadius: phone ? 9 : 7, alignItems: "center", justifyContent: "center" } as const;

	return (
		<View testID="mira-btw" style={{ marginHorizontal: phone ? 14 : 10, marginTop: 4, gap: 6 }}>
			{asked.map(item => <Question key={item.key} item={item} {...{ theme, hostId, openAgent, phone, models, stored, drop, giveBack, goOn }} />)}
			{follow && <View testID="mira-btw-follow" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingLeft: phone ? 14 : 11, minHeight: phone ? 36 : 28 }}>
				<Icon name="CornerDownRight" size={14} color={c.accent} />
				<Text numberOfLines={1} style={{ flex: 1, minWidth: 0, color: c.foregroundMuted, fontSize: 13 }}>{follow.text}</Text>
				<Pressable accessibilityRole="button" accessibilityLabel={t("btwMoreStop")} hitSlop={4} onPress={() => setFollow(null)}
					style={{ width: phone ? 38 : 30, minHeight: phone ? 36 : 28, alignItems: "center", justifyContent: "center" }}>
					<Icon name="X" size={15} color={c.foregroundMuted} />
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
					returnKeyType="send" accessibilityLabel={t("btwPlaceholder")}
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
