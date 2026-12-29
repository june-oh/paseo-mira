import { useEffect, useRef, useState } from "react";
import { ScrollView, ActivityIndicator, Pressable, Text, View } from "react-native";
import { useToast } from "@getpaseo/plugin/client/ui";
import { useAgent, useComposers, useRpc } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { undoPeek, undoRun, type UndoMode } from "../shared/undo";
import { useLabels } from "./i18n";
import type { SheetProps } from "./underAnswer";

/** Asks before it undoes a message of yours: the one of this answer, or else the last. */
export function UndoSheet({ agentId, host, theme, row, close }: SheetProps) {
	const { t } = useLabels();
	const toast = useToast();
	const [composer] = useComposers({ agentId });
	const latest = useRef(composer);
	latest.current = composer;
	const running = useAgent(agentId, agent => agent.status === "running");
	const peek = useRpc(undoPeek);
	const undo = useRpc(undoRun);
	const seq = row?.prompt ?? undefined;
	const target = useQuery({ queryKey: ["mira-undo", host.id, agentId, seq], queryFn: () => peek({ agentId, seq }), retry: false, staleTime: 0, gcTime: 0 });
	const [busy, setBusy] = useState<UndoMode | null>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const lock = useRef(false);
	const [choice, setChoice] = useState<{ mode: UndoMode; target: string } | null>(null);
	const [ready, setReady] = useState(false);
	const identity = JSON.stringify([host.id, agentId, seq, target.data?.messageId, target.data?.later, running]);
	const selected = choice?.target === identity && target.data?.modes.includes(choice.mode) ? choice.mode : null;
	useEffect(() => {
		if (!selected) { setChoice(null); setReady(false); return; }
		// Don't let the second tap of a double-tap confirm a destructive action.
		const timer = setTimeout(() => setReady(true), 600);
		return () => clearTimeout(timer);
	}, [choice, selected]);
	const c = theme.colors;
	const danger = c.statusDanger ?? "#c0392b";
	const note = { color: c.foregroundMuted, fontSize: 13, lineHeight: 19 };

	const run = async () => {
		const mode = selected;
		const message = target.data;
		if (!message || !mode || !ready || lock.current || target.isFetching || target.isError) return;
		lock.current = true;
		setBusy(mode);
		setProblem(null);
		try {
			const { result, error } = await undo({ agentId, messageId: message.messageId, mode, seq, later: message.later });
			if (result !== "done") {
				// An undo gives the messages before it new ids that the host does not follow (Paseo 0.22.4).
				setProblem(result === "changed" ? t("undoChanged") : error?.includes("not in the tracked conversation") ? t("undoTwice") : error ? t("undoFailed") + " " + error : t("undoFailed"));
				if (result === "changed") void target.refetch();
				return;
			}
			const box = latest.current;
			// A draft that is already there wins.
			const restore = !!box && !box.prompt.trim();
			if (restore) box.setPrompt(message.text);
			close();
			toast.show(t(restore ? "undoDone" : "undoDoneOnly") + (message.images ? " " + t("undoImages") : ""));
		} catch { setProblem(t("undoFailed")); }
		finally { lock.current = false; setBusy(null); setChoice(null); setReady(false); }
	};

	if (target.isLoading) return <View style={{ minHeight: 96, justifyContent: "center" }}><ActivityIndicator color={c.foregroundMuted} /></View>;
	if (!target.data) return <Text style={{ ...note, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 24 }}>{t(target.isError ? "undoFailed" : "undoNone")}</Text>;
	return <View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 12, gap: 14 }}>
		<View style={{ backgroundColor: c.surface2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 }}>
			{!!composer?.prompt.trim() && <Text style={note}>{t("undoDraft")}</Text>}
			{!!target.data.images && <Text style={note}>{t("undoImages")}</Text>}
			<ScrollView nestedScrollEnabled style={{ maxHeight: 126 }}><Text selectable style={{ color: c.foreground, fontSize: 15, lineHeight: 21 }}>{target.data.text.trim() || "…"}</Text></ScrollView>
		</View>
		<Text style={note}>{t("undoNote")}{target.data.later ? " " + t("undoLater", { count: target.data.later }) : ""}{running ? " " + t("undoRunning") : ""}</Text>
		{selected ? <View key="confirm" style={{ gap: 12 }}>
			<Text accessibilityLiveRegion="assertive" style={{ color: c.foreground, fontSize: 17, fontWeight: "600" }}>{t(selected === "both" ? "undoConfirmBoth" : "undoConfirmChat")}</Text>
			<View style={{ flexDirection: "row", gap: 10 }}>
				<Pressable accessibilityRole="button" disabled={!!busy} onPress={() => { if (!lock.current) close(); }}
					style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
					<Text style={{ color: c.foreground, fontSize: 15 }}>{t("cancel")}</Text>
				</Pressable>
				<Pressable accessibilityRole="button" disabled={!ready || !!busy || target.isFetching || target.isError} onPress={() => void run()}
					style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: danger, alignItems: "center", justifyContent: "center", opacity: !ready || pressed || target.isFetching || target.isError ? 0.45 : 1 })}>
					{busy && <ActivityIndicator size="small" color={danger} />}
					<Text style={{ color: danger, fontSize: 15, fontWeight: "600" }}>{t(busy ? "undoWorking" : "undo")}</Text>
				</Pressable>
			</View>
		</View> : target.data.modes.map(mode => <Pressable key={mode} accessibilityRole="button" disabled={!!busy} onPress={() => {
			setProblem(null); setReady(false); setChoice({ mode, target: identity });
		}}
			style={({ pressed }) => ({ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center",
				backgroundColor: pressed ? c.surface2 : undefined })}>
			<Text style={{ color: c.foreground, fontSize: 15, fontWeight: "600" }}>{t(mode === "both" ? "undoBoth" : "undoChat")}</Text>
		</Pressable>)}
		{problem && <Text accessibilityLiveRegion="polite" style={{ ...note, color: danger }}>{problem}</Text>}
	</View>;
}
