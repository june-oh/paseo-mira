import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { ComposerPill, ScrollView } from "@getpaseo/plugin/client/ui";
import { useAgent, useComposers, usePaseo, useRpc, type PluginComposerPillItemProps, type PluginComposerPillPopoverProps } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { contextDetail, short, windowOf } from "../shared/context";
import { useLabels } from "./i18n";
import type en from "./locales/en";

type ContextKey = Exclude<Extract<keyof typeof en, `context${string}`>, "contextLeft">;
const NAMES: Record<string, ContextKey> = {
	"Messages": "contextMessages", "System prompt": "contextPrompt", "System tools": "contextTools", "MCP tools": "contextMcp",
	"MCP server instructions": "contextMcpNotes", "Custom agents": "contextAgents", "Memory files": "contextMemory", "Skills": "contextSkills",
};

/** The host counts the window at each turn, so read it again when the state of the chat changes. */
function useUsage(agentId: string) {
	const paseo = usePaseo();
	const status = useAgent(agentId, agent => agent.status);
	const identity = useAgent(agentId, agent => JSON.stringify([agent.hostId, agent.id, agent.provider, agent.model]));
	const [usage, setUsage] = useState<{ identity: typeof identity; session: string | null; total: { used: number; max: number } | null; claude: boolean } | null>(null);
	useEffect(() => {
		let live = true;
		paseo.agents.ref(agentId).refresh().then(result => {
			const { contextWindowUsedTokens: used, contextWindowMaxTokens: max } = result?.agent.lastUsage ?? {};
			if (live) setUsage({ identity, session: result?.agent.persistence?.sessionId ?? null, total: used && max ? { used, max } : null, claude: result?.agent.persistence?.provider === "claude" });
		}, () => { /* Keep the last number. */ });
		return () => { live = false; };
	}, [agentId, status, identity]);
	return usage?.identity === identity ? usage : null;
}
/** The button reads the last report without asking for a new one. */
function useDetail(hostId: string, agentId: string, session: string | null, enabled: boolean) {
	const ask = useRpc(contextDetail);
	return useQuery({ queryKey: ["mira-context", hostId, agentId, session], queryFn: () => ask({ agentId }), enabled, retry: false, staleTime: 30_000, gcTime: 300_000 });
}
const percent = (used: number, max: number) => Math.min(100, Math.round(used / max * 100));

export function ContextPill({ agentId, host, layout, openPopover }: PluginComposerPillItemProps) {
	const { t } = useLabels();
	const usage = useUsage(agentId);
	const report = useDetail(host.id, agentId, usage?.claude ? usage.session : null, false);
	const [composer] = useComposers({ agentId });
	// While you type, the row on a phone has room only for the buttons that work on the draft.
	if (layout.compact && composer?.prompt) return null;
	if (!usage?.total && !usage?.claude) return null;
	// After the host restarts, the number comes back with the next turn. Claude can still tell the details.
	const total = windowOf(usage.total, report.data, false);
	const share = total ? percent(total.used, total.max) + "%" : null;
	return <ComposerPill icon="Gauge" label={share ?? t("context")} title={share ? t("context") + " " + share : t("context")} onPress={() => openPopover(Detail)} />;
}

function Bar({ share, color, track, height }: { share: number; color: string; track: string; height: number }) {
	return <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: "hidden" }}>
		<View style={{ width: `${Math.max(1, Math.min(100, share * 100))}%`, height, borderRadius: height / 2, backgroundColor: color }} />
	</View>;
}

function Detail({ agentId, theme, host, layout }: PluginComposerPillPopoverProps) {
	const { t } = useLabels();
	const usage = useUsage(agentId);
	const detail = useDetail(host.id, agentId, usage?.claude ? usage.session : null, !!usage?.claude && !!usage.session);
	const c = theme.colors;
	const label = (name: string) => { const key = NAMES[name]; return key ? t(key) : name; };
	const total = windowOf(usage?.total, detail.data, true);
	const failed = detail.isError || detail.data === null;
	if (!total) return <View style={{ minHeight: 96, padding: 16, gap: 10, alignItems: "center", justifyContent: "center" }}>
		{failed ? null : <ActivityIndicator color={c.foregroundMuted} />}
		{usage && <Text style={{ color: c.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{t(failed ? "contextFailed" : "contextReading")}</Text>}
	</View>;
	const share = total.used / total.max;
	const fill = share >= 0.8 ? c.statusWarning : c.accent ?? c.foreground;
	const note = { color: c.foregroundMuted, fontSize: 13, lineHeight: 18 };
	return <ScrollView style={{ maxHeight: layout.compact ? 560 : 440 }}>
		<View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 20, gap: 20 }}>
			<View style={{ gap: 10 }}>
				<View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
					<Text style={{ color: c.foreground, fontSize: 28, lineHeight: 34, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{percent(total.used, total.max)}%</Text>
					<Text style={{ ...note, fontSize: 15, fontVariant: ["tabular-nums"] }}>{short(total.used)} / {short(total.max)}</Text>
				</View>
				<Bar share={share} color={fill} track={c.surface2} height={8} />
				{detail.data?.free != null && <Text style={note}>{t("contextLeft", { tokens: short(detail.data.free) })}</Text>}
			</View>
			{detail.data && <View style={{ gap: 14 }}>
				{detail.data.rows.map(row => <View key={row.name} style={{ gap: 6 }}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
						<Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: 15, lineHeight: 20 }}>{label(row.name)}</Text>
						<Text style={{ color: c.foregroundMuted, fontSize: 15, lineHeight: 20, fontVariant: ["tabular-nums"] }}>{short(row.tokens)}</Text>
					</View>
					<Bar share={row.tokens / detail.data!.used} color={c.foregroundMuted} track={c.surface2} height={4} />
				</View>)}
			</View>}
			{detail.isLoading && <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
				<ActivityIndicator size="small" color={c.foregroundMuted} /><Text style={note}>{t("contextReading")}</Text>
			</View>}
			{usage && !usage.claude && <Text style={note}>{t("contextTotalOnly")}</Text>}
			{failed && <Text style={note}>{t("contextFailed")}</Text>}
		</View>
	</ScrollView>;
}
