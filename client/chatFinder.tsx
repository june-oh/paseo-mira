import { FocusAfterSend } from "./focusOnReturn";
import { ClearDraft } from "./clearDraft";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ComposerPill, ScrollView } from "@getpaseo/plugin/client/ui";
import { useSettings, useAgents, useComposers, usePaseo, useRpc, type PluginComposerPillItemProps, type PluginComposerPillPopoverProps } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { classifySettings, listModels, routeChat } from "../shared/classify";
import { preferredModel, matches, type Candidate } from "../shared/routing";
import { useLabels } from "./i18n";

export function ChatFinder(props: PluginComposerPillItemProps) {
	return <>
		{props.layout.platform === "ios" && Platform.OS === "ios" && (Platform.isPad || !props.layout.compact) && <FocusAfterSend pad={!!Platform.isPad} key={props.agentId} agentId={props.agentId}/>}
		<FinderButton {...props}/>
	</>;
}

function FinderButton({agentId, openPopover, layout, theme, host}: PluginComposerPillItemProps) {
	const {t} = useLabels();
	const [composer] = useComposers({agentId});
	if (!composer?.prompt) return null;
	const finder = composer.prompt.trim().length >= 4
		? <ComposerPill icon="MessagesSquare" label={t("findChat")} onPress={() => openPopover(Finder)} />
		: null;
	if (layout.platform === "web") return finder;
	return <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
		{finder}
		<ClearDraft key={[host.id, agentId].join(":")} composer={composer} theme={theme} />
	</View>;
}

function Destination({chat, text, close, theme}: Pick<PluginComposerPillPopoverProps,"close"|"theme"> & {chat:Candidate; text:string}) {
	const {t} = useLabels();
	const [target] = useComposers({agentId:chat.id});
	const [failed,setFailed] = useState(false);
	const [busy,setBusy] = useState(false);
	const c = theme.colors;
	return <Pressable accessibilityRole="button" disabled={!target || busy} style={{paddingVertical:9, gap:3}}
		onPress={async () => {
			if (!target || busy) return;
			setBusy(true);
			try {
				if (!target.prompt) target.setPrompt(text);
				await target.focus();
				close();
			} catch { setFailed(true); setBusy(false); }
		}}>
		<Text numberOfLines={2} style={{color:c.foreground,fontWeight:"600"}}>{chat.title}</Text>
		<Text style={{color:c.accent ?? c.foregroundMuted,fontSize:12}}>{failed || !target ? t("unavailable") : target.prompt ? t("openOnly") : t("copyOpen")}</Text>
	</Pressable>;
}

function Finder({agentId, workspaceId, host, theme, close}: PluginComposerPillPopoverProps) {
	const {t} = useLabels();
	const [composer] = useComposers({agentId});
	const [draft] = useState(composer?.prompt ?? "");
	const paseo = usePaseo();
	const eligible = new Set(useAgents({ where: a => a.hostId === host.id && !a.parentAgentId && !a.background && a.status !== "closed" }).map(a=>a.id));
	const fetchModels = useRpc(listModels);
	const choose = useRpc(routeChat);
	const models = useQuery({queryKey:["mira-route-models",host.id],queryFn:()=>fetchModels({}),retry:false,staleTime:0});
	const chats = useQuery({queryKey:["mira-route-chats",host.id,agentId],retry:false,queryFn:async()=>{
		const {entries} = await paseo.agents.list();
		return entries.flatMap(({agent:a}) => a.title && !a.archivedAt && !a.background && a.status !== "closed"
			? [{id:a.id,title:a.title.slice(0,140)}] : []);
	}});
	const settings = useSettings(classifySettings);
	const [busy,setBusy] = useState(false);
	const [pick,setPick] = useState<string | null>(null);
	const [failed,setFailed] = useState(false);
	const c = theme.colors;
	const ranked = models.error ? [] : models.data?.ranked ?? [];
	const model = settings.status === "ready" ? preferredModel(ranked,settings.values) : null;
	const accessible = (chats.data ?? []).filter(a => eligible.has(a.id));
	const local = matches(draft,accessible,agentId);
	const items = local.length ? local : accessible.filter(a => a.id !== agentId).slice(0,5);
	const shown = pick === null ? local : items.filter(item=>item.id===pick);
	const changed = !draft || composer?.prompt !== draft;
	return <ScrollView style={{maxHeight:420}}>
		<View style={{padding:14,gap:8}}>
			<Text style={{color:c.foreground,fontWeight:"700"}}>{t("findChat")}</Text>
			<Text style={{color:c.foregroundMuted,fontSize:12}}>{changed || chats.error ? t("unavailable") : chats.isLoading ? t("loading") : !shown.length ? t("noMatch") : t("keepDraft")}</Text>
			{!changed && shown.map(chat=><Destination key={chat.id} chat={chat} text={draft} close={close} theme={theme}/>)}
			{pick !== null && <Pressable onPress={()=>setPick(null)}><Text style={{color:c.foreground}}>{t("showMatches")}</Text></Pressable>}
			{!changed && items.length > 0 && model && draft.length <= 2000 && pick === null && <>
				<Text style={{color:c.foreground,fontSize:13,fontWeight:"600"}}>{model.label}</Text>
				<Text style={{color:c.foregroundMuted,fontSize:12}}>{t("matchPrivacy")}</Text>
				<Pressable accessibilityRole="button" disabled={busy} style={{padding:10,borderRadius:8,backgroundColor:c.surface2}}
					onPress={async()=>{
						if (busy) return;
						setBusy(true); setFailed(false);
						try {
							const n = await choose({workspaceId,provider:model.provider,model:model.model,text:draft,
								current:chats.data?.find(a=>a.id===agentId)?.title ?? "",titles:items.map(a=>a.title)});
							setPick(items[n-1]?.id ?? "");
						} catch { setFailed(true); void models.refetch(); } finally { setBusy(false); }
					}}>
					<Text style={{color:c.foreground,textAlign:"center"}}>{busy ? t("loading") : t("aiMatch")}</Text>
				</Pressable>
				{failed && <Text style={{color:c.foregroundMuted}}>{t("failed")}</Text>}
			</>}
		</View>
	</ScrollView>;
}
