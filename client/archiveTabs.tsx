import { useContext, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, usePaseo } from "@getpaseo/plugin/client";
import { BatchArchive } from "./batchArchive";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useLabels } from "./i18n";
import { Questions } from "./requests";
import { archiveTabs, canArchiveTab, type Candidate } from "./delegated";

export function ArchiveTabs({ sessions, workspaceId, activeKey, theme, phone }: {
	sessions: readonly AgentRef[]; workspaceId: string; activeKey: string | null;
	theme: PluginSidebarViewProps["theme"]; phone: boolean;
}) {
	const paseo = usePaseo();
	const { t } = useLabels();
	const toast = useToast();
	const c = theme.colors;
	const requests = useContext(Questions);
	const [items, setItems] = useState<Candidate[] | null>(null);
	const [busy, setBusy] = useState(false);
	const lock = useRef(false);
	const available = useRef(new Set<string>());
	available.current = new Set(sessions.filter(ref => {
		const state = requests.get(ref.id);
		return ref.key !== activeKey && (!state || state === "seen");
	}).map(ref => ref.id));

	const run = async () => {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		try {
			const shown = new Set(sessions.map(ref => ref.id));
			const { entries } = await paseo.agents.list();
			const options = entries.flatMap(({ agent }) => shown.has(agent.id) && available.current.has(agent.id) && canArchiveTab(agent, workspaceId)
				? [{ id: agent.id, updatedAt: agent.updatedAt, title: agent.title }] : []);
			if (!options.length) toast.show(t("noTabsToArchive"));
			else setItems(options);
		} catch { toast.error(t("actionFailed")); }
		finally { lock.current = false; setBusy(false); }
	};
	return <>
		<Pressable testID="mira-archive-tabs" accessibilityRole="button" accessibilityLabel={t("archiveTabs")} disabled={busy}
			onPress={() => void run()} style={({pressed}) => ({flexDirection:"row",alignItems:"center",gap:4,paddingHorizontal:8,
				minHeight:phone ? 44 : 30,borderRadius:7,backgroundColor:pressed ? c.surface2 : "transparent",opacity:busy ? 0.5 : 1})}>
			{busy ? <ActivityIndicator size="small" color={c.accent}/> : <Icon name="Archive" size={14} color={c.foregroundMuted}/>}
			<Text style={{fontSize:theme.fontSize?.sm ?? 11,color:c.foreground}}>{t("archiveBatch")}</Text>
		</Pressable>
		{items && <BatchArchive theme={theme} items={items} close={() => setItems(null)}
			archive={(selected, progress) => archiveTabs(workspaceId, selected, id => !available.current.has(id), id => paseo.agents.ref(id), progress)} />}
	</>;
}
