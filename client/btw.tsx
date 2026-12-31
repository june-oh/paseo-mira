import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, Text, useWindowDimensions, View } from "react-native";
import { type WorkspaceRef, type AgentRef, type PluginSidebarViewProps, useActionScope, useActionHandler, useComposers, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { classifySettings, listModels } from "../shared/classify";
import { type Asked, type Models, GREEN, Question } from "./asked";
import { QuickResults } from "./quickResults";
import { useLabels } from "./i18n";
import { useDictation } from "./dictate";
import { inputStyle, useReveal } from "./keyboard";
import { MicrophoneDenied, NoSpeech } from "./microphone";

// The newest answers stay open. Older ones fold to their question, and the oldest go behind one line.
const OPEN = 1;
const LINES = 5;

// Selecting a result navigates. Only Submit sends a side question.
function QuickKey({ run }: { run: () => void }) {
	const scope = useActionScope("pad");
	useActionHandler("quick", run, {scope});
	return null;
}

// iOS can route hardware Return to Paseo instead of the multiline editor.
function PadEnter({run}: {run: () => void}) {
	const scope = useActionScope("quick-submit");
	useActionHandler("quick-enter", run, {scope});
	return null;
}

// Mount the shortcut only while this field has focus. Elsewhere Escape belongs to Paseo.
function ReturnKey({ chatId, leave }: { chatId:string; leave: () => boolean }) {
	const scope = useActionScope("quick-input");
	const [composer] = useComposers({agentId:chatId});
	useActionHandler("return-chat", () => {
		if (!leave()) return;
		void composer?.focus().catch(() => {});
	}, {scope});
	return null;
}

export function Btw({ keepKeyboard, chatId, closeDrawer, pad, recent, revealQuick, theme, hostId, folded, openAgent, openWorkspace, phone, onTyping, onCovered }: {
	keepKeyboard?: () => void; chatId?: string; closeDrawer?: () => void;
	pad: boolean; recent: AgentRef[]; revealQuick: (top:number) => void;
	phone: boolean; folded: ReadonlySet<string>;
	openWorkspace: (ref: WorkspaceRef) => void;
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
	const choose = useRef<null | (() => void)>(null);
	const [dismissed, dismissResults] = useState(false);
	const [browsing, browse] = useState(false);
	const words = useRef("");
	const setDraft = (next: string | ((now: string) => string)) => { words.current = typeof next === "function" ? next(words.current) : next; setText(words.current); };
	const voice = useDictation({ read: () => words.current, write: setDraft, fail: error => toast.error(t(error instanceof MicrophoneDenied ? "btwMicDenied" : error instanceof NoSpeech ? "btwNoSpeech" : "btwDictateFailed")) });
	const talking = voice.phase !== "idle";
	const [focused, setFocused] = useState(false);
	const [models, setModels] = useState<Models>([]);
	// What the user just tapped, ahead of the saved setting.
	const [marked, setMarked] = useState<boolean | null>(null);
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
		try { await settings.save({ ...settings.values, btwFast: next }, settings.revision); }
		catch { /* The mark still holds for this session. */ }
	};

	// Sending while the microphone is open first waits for the last words.
	const unreadCount = asked.slice(0, hidden).filter(item => unread.has(item.key)).length;
	// The host shortcut and native submit can both fire on one Return.
	// Prefer the editor's final (IME-committed) text and use the shortcut only as fallback.
	const fallback = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	useEffect(() => () => clearTimeout(fallback.current), []);
	const enter = () => {
		clearTimeout(fallback.current);
		if (!typing.current && pad) return;
		if (talking) void submit();
		else if (choose.current) choose.current();
		else void submit();
	};
	const hardwareReturn = () => {
		clearTimeout(fallback.current);
		const before = words.current;
		fallback.current = setTimeout(() => {
			if (typing.current && before === words.current && (before.trim() || choose.current)) enter();
		}, 90);
	};
	const sending = useRef(false);
	const cancelVoice = () => {
		clearTimeout(fallback.current);
		voice.cancel();
	};
	const busy = voice.phase === "starting" || voice.phase === "finishing";
	const submit = async () => {
		if (sending.current || (talking && voice.phase !== "listening")) return;
		sending.current = true;
		try {
			if (talking && !await voice.stop()) return;
			find(words.current);
		} finally { sending.current = false; }
	};

	const ready = (!follow || !!follow.agentId) && ((!talking && !!draft.trim()) || voice.phase === "listening");
	// Reserve the whole column for longer text. A stable character budget
	// avoids toggling as the field widens and its wrapped lines disappear.
	const wide = pad && draft.replace(/[^\x00-\x7f]/g, "xx").length > 12;
	const [webHeight, setWebHeight] = useState(44);
	const tool = { flexShrink: 0, width: phone ? 44 : 28, height: phone ? 44 : 28, marginBottom: phone ? 0 : 3, borderRadius: phone ? 9 : 7, alignItems: "center", justifyContent: "center" } as const;

	const rows = <View style={{ flexDirection:pad ? "column-reverse" : "column", borderRadius: phone ? 13 : 10, overflow: "hidden", backgroundColor: c.surface1 }}>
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
			{pad || !asked.length ? null : phone ? rows : <ScrollView ref={list} testID="mira-btw-list" style={{ flexGrow: 0, maxHeight: Math.round(height * 0.32) }}
				onContentSizeChange={() => { if (fresh.current) { fresh.current = false; list.current?.scrollToEnd({ animated: false }); } }}>{rows}</ScrollView>}
			{follow && <View testID="mira-btw-follow" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingLeft: phone ? 14 : 11, minHeight: phone ? 36 : 28 }}>
				<Icon name="CornerDownRight" size={14} color={c.accent} />
				<Text numberOfLines={1} style={{ flex: 1, minWidth: 0, color: c.foregroundMuted, fontSize: 13 }}>{follow.text}</Text>
				<Pressable accessibilityRole="button" accessibilityLabel={t("newChat")} hitSlop={4} onPress={() => setActive(null)}
					style={{ paddingHorizontal: 6, minHeight: phone ? 40 : 30, alignItems: "center", justifyContent: "center" }}>
					<Text style={{ color: c.accent, fontSize: 13 }}>+ {t("newChat")}</Text>
				</Pressable>
			</View>}
			{pad && typeof useActionScope === "function" && typeof useActionHandler === "function" && <QuickKey run={() => {
				browse(true);
				input.current?.focus();
				requestAnimationFrame(() => field.current?.measureInWindow((_x,y) => revealQuick(y)));
			}}/>}
			{focused && pad && typeof useActionScope === "function" && typeof useActionHandler === "function" && <PadEnter run={hardwareReturn}/>}
			{focused && chatId && typeof useActionScope === "function" && typeof useActionHandler === "function" &&
				<ReturnKey chatId={chatId} leave={() => {
					if (!typing.current) return false;
					choose.current = null;
					browse(false);
					dismissResults(true);
					input.current?.blur();
					closeDrawer?.();
					return true;
				}}/>}
			<View ref={field} onLayout={onLayout} collapsable={false}>
				<View onTouchEnd={keepKeyboard} style={{ flexDirection:wide ? "column" : "row", alignItems:wide ? "stretch" : phone ? "flex-start" : "flex-end", gap:phone ? 0 : 2, paddingLeft:wide ? 0 : phone ? 14 : 11, paddingRight: phone ? 0 : 2, borderRadius: phone ? 13 : 10, borderWidth: 1, borderColor: focused ? c.accent : c.border, backgroundColor: c.surface0 }}>
					<View style={wide ? {paddingHorizontal:12, paddingTop:8, paddingBottom:2} : {flex:1,minWidth:0}}>
					<TextInput ref={input} value={draft} onChangeText={(value: string) => {
						// Some phone keyboards type a new line instead of submitting. Treat it as Enter.
						const entered = (!!onCovered || pad) && value.endsWith("\n") && value.slice(0,-1) === words.current;
						const next = entered ? words.current : value.replace(/[\r\n]+/g, " ");
						setDraft(next);
						if (entered) enter();
					}}
						onSubmitEditing={enter} autoCapitalize={pad ? "none" : undefined}
						onContentSizeChange={wide && !onCovered ? e => setWebHeight(Math.min(110,Math.max(44,e.nativeEvent.contentSize.height))) : undefined}
						onFocus={() => { dismissResults(false); typing.current = true; setFocused(true); onTyping?.(true); reveal(); }}
						onBlur={() => { clearTimeout(fallback.current); browse(false); typing.current = false; setFocused(false); onTyping?.(false); }}
						// A tap on a focused field sends no focus event, so check on the tap too.
						onPressIn={reveal}
						// On phones the field grows with a long question. Return still sends.
						multiline={!!onCovered || pad} submitBehavior={onCovered || pad ? "submit" : undefined}
						returnKeyType="send" accessibilityLabel={t(follow ? "btwMore" : "btwPlaceholder")}
						placeholder={t(voice.phase === "listening" ? "btwListening" : voice.phase === "starting" ? "btwMic" : voice.phase === "finishing" ? "btwWriting" : follow ? "btwMore" : "btwPlaceholder")} placeholderTextColor={c.foregroundMuted}
						style={{ ...inputStyle(phone, !!onCovered), flex:undefined, color:c.foreground,
							...(wide ? {paddingVertical:0,paddingTop:0,paddingBottom:0,minHeight:22,maxHeight:110,lineHeight:22,...(!onCovered ? {height:webHeight} : {})}
								: pad ? {height:44,minHeight:44,maxHeight:44,paddingVertical:11,paddingTop:11,paddingBottom:11,lineHeight:22} : {}) }} />
					</View>
					<View style={{flexDirection:"row", alignItems:"center", justifyContent:"flex-end",gap:phone ? 0 : 2}}>
					{!!draft && !talking && <Pressable accessibilityRole="button" accessibilityLabel={t("clear")} style={[tool, wide ? {marginRight:"auto"} : phone && {paddingLeft:voice.available ? 20 : 10}]} onPress={() => { setDraft(""); input.current?.focus(); }}>
						<Icon name="X" size={15} color={c.foregroundMuted} />
					</Pressable>}
					{(talking || voice.available) && <Pressable testID="mira-btw-mic" accessibilityRole="button" accessibilityState={{ selected: talking, busy }}
						accessibilityLabel={t(busy ? "btwDictateCancel" : talking ? "btwDictateStop" : "btwDictate")} hitSlop={phone ? 0 : 3}
						onPress={busy ? cancelVoice : () => void (talking ? voice.stop() : voice.start())} style={tool}>
						<View pointerEvents="none" style={{width:phone ? 30 : 24, height:phone ? 30 : 24, alignItems:"center",justifyContent:"center", transform:[{translateX:phone ? 6 : 0}]}}>
						{voice.phase === "listening" && <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, borderRadius: 99, backgroundColor: c.accent, opacity: 0.22,
							transform: [{ scale: voice.level.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.35] }) }] }} />}
						{busy ? <ActivityIndicator size="small" color={c.accent} />
							: <Icon name={talking ? "Square" : "Mic"} size={talking ? (phone ? 14 : 12) : phone ? 18 : 15} color={talking ? c.accent : c.foregroundMuted} />}
						</View>
					</Pressable>}
					{talking ? <Pressable testID="mira-btw-cancel" accessibilityRole="button" accessibilityLabel={t("btwDictateCancel")}
						onPress={cancelVoice} style={tool}>
						<Icon name="X" size={phone ? 19 : 16} color={c.foreground} />
					</Pressable> : models.length > 0 && saved && <Pressable testID="mira-btw-fast" accessibilityRole="switch" accessibilityState={{ checked: fast }}
						accessibilityLabel={t("btwFast")} hitSlop={phone ? 0 : 3} onPress={() => void toggleFast()}
						style={tool}>
						{({pressed}) => <View style={{
							width:phone ? 34 : 26, height:phone ? 34 : 26, borderRadius:phone ? 11 : 8,
							alignItems:"center", justifyContent:"center", overflow:"hidden", opacity:pressed ? 0.65 : 1,
						}}>
							<View pointerEvents="none" style={{position:"absolute", inset:0,
								backgroundColor:fast ? c.accent : c.foreground, opacity:fast ? 0.16 : 0.055}}/>
							<Icon name="Rabbit" size={phone ? 18 : 15} color={fast ? c.accent : c.foregroundMuted}/>
						</View>}
					</Pressable>}
					<Pressable testID="mira-btw-send" accessibilityRole="button" accessibilityLabel={t("btwAsk")} disabled={!ready} onPress={() => void submit()}
						style={({pressed}) => ({...tool, opacity:pressed ? 0.7 : 1})}>
						<View pointerEvents="none" style={{width:phone ? 34 : 28, height:phone ? 34 : 28, borderRadius:phone ? 11 : 7,
							alignItems:"center",justifyContent:"center", transform:[{translateX:phone ? -4 : 0}],
							backgroundColor:ready ? c.accent : "transparent"}}>
							<Icon name="ArrowUp" size={phone ? 18 : 15} color={ready ? c.accentForeground : c.foregroundMuted} />
						</View>
					</Pressable>
					</View>
				</View>
				{!dismissed && !talking && (!!draft.trim() || browsing) && <QuickResults key={draft} choose={choose} keyboard={pad && focused} recent={recent} folded={folded} text={draft} theme={theme} phone={phone}
					openAgent={ref => { setDraft(""); input.current?.blur(); openAgent(ref); }}
					openWorkspace={ref => { setDraft(""); input.current?.blur(); openWorkspace(ref); }} />}
			</View>
			{pad && asked.length > 0 && rows}
		</View>
	);
}
