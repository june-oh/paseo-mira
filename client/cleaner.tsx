import { useContext, useRef, useState } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import { type PluginSidebarViewProps, type WorkspaceRef, usePaseo, useRpc } from "@getpaseo/plugin/client";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import {archiveChildren, cleanerOrigins} from "../shared/cleaner";
import { BatchArchive } from "./batchArchive";
import { useLabels } from "./i18n";
import { cleanerMode } from "../shared/delegated";
import { Questions } from "./requests";
import { archiveChildrenInWaves, archiveBatches, childStamp, safeSpace, spaceStamp, safeMember, externalChild, type CleanerItem } from "../shared/cleanerRules";

type Theme = PluginSidebarViewProps["theme"];
type Options = {items:CleanerItem[]; scope?:string};

export function useCleaner({refs, activeId, phone, theme, visit}: {
	visit:(item:CleanerItem)=>void; refs:readonly WorkspaceRef[]; activeId?:string; phone:boolean; theme:Theme;
}) {
	const {t} = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const origins = useRpc(cleanerOrigins);
	const archiveGroup = useRpc(archiveChildren);
	const requests = useContext(Questions);
	const live = useRef({eligible:new Set<string>(), activeId, requests});
	live.current = {eligible:new Set(refs.map(ref=>ref.id)),activeId,requests};
	const [options, setOptions] = useState<Options|null>(null);
	const [busy, setBusy] = useState(false);
	const lock = useRef(false);
	function protectedNow(id:string) {
		const request = live.current.requests.get(id);
		return id === live.current.activeId || (!!request && request !== "seen");
	}
	async function snapshot(scope?:string) {
		const [spaces, list, terminals, sources] = await Promise.all([paseo.workspaces.list(),paseo.agents.list({includeBackground:true}),paseo.terminals.list(),origins({})]);
		const senders = new Map(sources.map(({id,sender})=>[id,sender]));
		const managers = new Set(senders.values());
		const agents = list.entries.map(e=>e.agent).filter(a=>!a.archivedAt);
		const withTerminal = new Set(terminals?.entries.map(t=>t.workspaceId));
		const items:CleanerItem[] = [];
		const titles = new Map(spaces?.entries.map(w=>[w.id,w.title || w.name]));
		if (!scope && spaces) for (const space of spaces.entries) {
			if (!live.current.eligible.has(space.id) || !safeSpace(space) || withTerminal.has(space.id)) continue;
			const group = agents.filter(a=>a.workspaceId===space.id);
			if (group.some(a=>protectedNow(a.id) || !safeMember(a))) continue;
			const members = group.map(a=>a.id).sort();
			if (externalChild(new Set(members),agents)) continue;
			items.push({id:space.id,workspaceId:space.id,title:space.title || space.name,path:space.workspaceDirectory,
				pinned:!!space.pinnedAt,child:false,members,
				manual:group.some(a=>!!a.lastUserMessageAt && (senders.has(a.id) || !!a.labels?.["paseo.parent-agent-id"])) ,
				stamp:JSON.stringify([spaceStamp(space),group.map(a=>[a.id,a.updatedAt,a.status,a.lastUserMessageAt,senders.has(a.id)]).sort()])});
		}
		const parents = new Set(agents.map(a=>a.labels?.["paseo.parent-agent-id"] || (a as {parentAgentId?:string}).parentAgentId));
		for (const a of agents) {
			const w = a.workspaceId;
			if (!w || (scope && scope!==w) || protectedNow(a.id) || parents.has(a.id) || managers.has(a.id)) continue;
			const mode=cleanerMode(a,w,senders.get(a.id));
			if (!mode) continue;
			items.push({id:a.id,workspaceId:w,title:a.title || a.provider,path:titles.get(w) || w,child:true,manual:mode==="manual",
				members:[a.id],stamp:childStamp(a)});
		}
		return items.sort((a,b)=>Number(!!b.manual)-Number(!!a.manual));
	}
	const open = async (scope?:string) => {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		try {
			setOptions({items:await snapshot(scope),scope});
		} catch { toast.error(t("actionFailed")); }
		finally { setBusy(false); lock.current=false; }
	};
	const execute = async (selected:CleanerItem[], progress:(n:number)=>void, current:()=>boolean) => {
		if (selected[0]?.child) {
			return archiveChildrenInWaves(selected,async slice=>{
				const rows=slice.filter(row=>!protectedNow(row.id))
					.map(({id,workspaceId,stamp,manual})=>({id,workspaceId,stamp,manual}));
				return rows.length ? (await archiveGroup({rows})).done : 0;
			},current,progress);
		}
		return archiveBatches(selected, () => snapshot(), async row => {
			if (row.members.some(protectedNow)) return false;
			if (!live.current.eligible.has(row.id)) return false;
			const result = await paseo.workspaces.ref(row.id).archive();
			return !result.error && !!result.archivedAt;
		}, current, (_,done)=>progress(done));
	};
	const button = <Pressable testID="mira-cleaner" accessibilityRole="button" accessibilityLabel={t("cleanSpaces")} disabled={busy} onPress={()=>void open()}
		style={({pressed})=>({width:phone?44:30,minHeight:phone?44:30,borderRadius:8,alignItems:"center",justifyContent:"center",opacity:busy?0.5:1,backgroundColor:pressed?theme.colors.surface2:undefined})}>
		{busy ? <ActivityIndicator size="small" color={theme.colors.accent}/> : <Icon name="BrushCleaning" size={phone?17:15} color={theme.colors.foregroundMuted}/>}
	</Pressable>;
	const dialog = options && <BatchArchive visit={visit} theme={theme} {...options} close={()=>setOptions(null)} execute={execute}/>;
	return {button,dialog,open};
}
