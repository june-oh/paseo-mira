import { useRef, useState } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import { type PluginSidebarViewProps, type WorkspaceRef, usePaseo } from "@getpaseo/plugin/client";
import { BatchArchive } from "./batchArchive";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useLabels } from "./i18n";
import { safeSpace, spaceStamp, safeMember } from "./cleanerRules";

type Theme = PluginSidebarViewProps["theme"];
type Entry = { id: string; title: string; path: string; stamp: string; pinned: boolean };

export function useCleaner({ refs, phone, theme }: { refs: readonly WorkspaceRef[]; phone: boolean; theme: Theme }) {
	const {t} = useLabels();
	const c = theme.colors;
	const toast = useToast();
	const paseo = usePaseo();
	const eligible = useRef(new Set<string>());
	eligible.current = new Set(refs.map(ref => ref.id));
	const [items, setItems] = useState<Entry[] | null>(null);
	const [busy, setBusy] = useState(false);
	const lock = useRef(false);
	const run = async (work: () => Promise<void>) => {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		try { await work(); }
		catch { toast.error(t("actionFailed")); }
		finally { setBusy(false); lock.current = false; }
	};
	const open = () => run(async () => {
		const [spaces, agents, terminals] = await Promise.all([paseo.workspaces.list(), paseo.agents.list(), paseo.terminals.list()]);
		const withTerminal = new Set(terminals.entries.map(terminal => terminal.workspaceId));
		const busySpaces = new Set(agents.entries.filter(({agent}) => !agent.archivedAt && !safeMember(agent)).map(({agent}) => agent.workspaceId));
		const options: Entry[] = [];
		for (const space of spaces.entries) {
			if (!eligible.current.has(space.id) || !safeSpace(space) || busySpaces.has(space.id)) continue;
			if (withTerminal.has(space.id)) continue;
			options.push({id:space.id, title:space.title || space.name, path:space.workspaceDirectory, stamp:spaceStamp(space), pinned:!!space.pinnedAt});
		}
		setItems(options);
	});
	const archive = async (selected: Entry[], progress: (processed: number) => void) => {
		let processed = 0;
		let count = 0;
		for (const item of selected) {
			try {
				const ref = paseo.workspaces.ref(item.id);
				if ((await ref.terminals.list()).entries.length) continue;
				const list = await paseo.agents.list();
				if (list.entries.some(({agent}) => agent.workspaceId === item.id && !agent.archivedAt && !safeMember(agent))) continue;
				const current = await ref.refresh();
				if (!current || !eligible.current.has(item.id) || !safeSpace(current) || spaceStamp(current) !== item.stamp) continue;
				const result = await ref.archive();
				if (!result.error && result.archivedAt) count++;
			} catch { /* Leave unavailable workspaces alone. */ }
			finally { progress(++processed); }
		}
		return count;
	};
	const button = (
		<Pressable testID="mira-cleaner" accessibilityRole="button" accessibilityLabel={t("cleanSpaces")} disabled={busy} onPress={() => void open()}
			style={({pressed})=>({width:phone?36:30,minHeight:phone?40:30,borderRadius:8,alignItems:"center",justifyContent:"center",opacity:busy?0.5:1,backgroundColor:pressed?c.surface2:undefined})}>
			{busy ? <ActivityIndicator size="small" color={c.accent}/> : <Icon name="BrushCleaning" size={phone?17:15} color={c.foregroundMuted}/>}
		</Pressable>
	);
	const dialog = items && <BatchArchive spaces theme={theme} items={items} close={() => setItems(null)} archive={archive}/>;
	return {button, dialog};
}
