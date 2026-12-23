import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ComposerPill, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { useAgent, useComposers, useRpc, type PluginComposerPillItemProps, type PluginComposerPillPopoverProps } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { undoPeek, undoRun, type UndoMode } from "../shared/undo";
import { useLabels } from "./i18n";

/** Paseo's own undo sits under your message, far above a long answer. This one stays by the message box. */
export function Undo({ agentId, layout, openPopover }: PluginComposerPillItemProps) {
	const { t } = useLabels();
	const [composer] = useComposers({ agentId });
	if (!composer || (layout.compact && composer.prompt)) return null;
	return <ComposerPill icon="Undo2" label={t("undo")} onPress={() => openPopover(Confirm)} />;
}

function Confirm({ agentId, host, theme, layout, close }: PluginComposerPillPopoverProps) {
	const { t } = useLabels();
	const toast = useToast();
	const [composer] = useComposers({ agentId });
	const latest = useRef(composer);
	latest.current = composer;
	const running = useAgent(agentId, agent => agent.status === "running");
	const peek = useRpc(undoPeek);
	const undo = useRpc(undoRun);
	const target = useQuery({ queryKey: ["mira-undo", host.id, agentId], queryFn: () => peek({ agentId }), retry: false, staleTime: 0, gcTime: 0 });
	const [busy, setBusy] = useState<UndoMode | null>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const lock = useRef(false);
	const c = theme.colors;
	const danger = c.statusDanger ?? "#c0392b";
	const note = { color: c.foregroundMuted, fontSize: 13, lineHeight: 19 };

	const run = async (mode: UndoMode) => {
		const message = target.data;
		if (!message || lock.current) return;
		lock.current = true;
		setBusy(mode);
		setProblem(null);
		try {
			const { result, error } = await undo({ agentId, messageId: message.messageId, mode });
			if (result !== "done") {
				setProblem(result === "changed" ? t("undoChanged") : error ? t("undoFailed") + " " + error : t("undoFailed"));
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
		finally { lock.current = false; setBusy(null); }
	};

	if (target.isLoading) return <View style={{ minHeight: 96, justifyContent: "center" }}><ActivityIndicator color={c.foregroundMuted} /></View>;
	if (!target.data) return <Text style={{ ...note, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 24 }}>{t(target.isError ? "undoFailed" : "undoNone")}</Text>;
	return <ScrollView style={{ maxHeight: layout.compact ? 520 : 420 }}>
		<View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 20, gap: 14 }}>
			<View style={{ backgroundColor: c.surface2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 }}>
				<Text numberOfLines={4} style={{ color: c.foreground, fontSize: 15, lineHeight: 21 }}>{target.data.text.trim() || "…"}</Text>
			</View>
			<Text style={note}>{t("undoNote")}{running ? " " + t("undoRunning") : ""}</Text>
			{target.data.modes.map(mode => <Pressable key={mode} accessibilityRole="button" disabled={busy !== null} onPress={() => void run(mode)}
				style={({ pressed }) => ({ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: c.border, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center",
					backgroundColor: pressed ? c.surface2 : undefined, opacity: busy && busy !== mode ? 0.5 : 1 })}>
				{busy === mode && <ActivityIndicator size="small" color={danger} />}
				<Text style={{ color: danger, fontSize: 15, fontWeight: "600" }}>{busy === mode ? t("undoWorking") : t(mode === "both" ? "undoBoth" : "undoChat")}</Text>
			</Pressable>)}
			{problem && <Text accessibilityLiveRegion="polite" style={{ ...note, color: danger }}>{problem}</Text>}
		</View>
	</ScrollView>;
}
