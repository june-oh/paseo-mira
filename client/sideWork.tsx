import { useContext, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { type AgentRef, type WorkspaceRef, useWorkspaces, useWorkspace, type PluginSidebarViewProps, useAgent, useComposers, usePaseo, useRpc } from "@getpaseo/plugin/client";
import { Icon, Modal, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { btwContext, btwNewSpace, btwRename, listChatModels } from "../shared/classify";
import { chatChoices } from "../shared/routing";
import { useLabels } from "./i18n";
import { activityOf } from "./activity";
import { searchKey, destinationRank } from "./quickSearch";
import { Questions } from "./requests";

type Props = { reference: AgentRef; theme: PluginSidebarViewProps["theme"]; onOpen: (ref: AgentRef) => void; compact?: boolean };
type Space = { id:string; title:string; path:string };
type Model = { provider:string; model:string; label:string };

function Destination({space, theme, choose, busy}: {
	space: WorkspaceRef; theme: Props["theme"]; choose: (value:Space)=>void; busy:boolean;
}) {
	const c = theme.colors;
	const title = useWorkspace(space, w => w.title?.trim() || w.name);
	const path = useWorkspace(space, w => w.directory);
	const [hovered,hover] = useState(false);
	const pinned = useWorkspace(space, w => !!w.pinnedAt);
	if (!title || !path) return null;
	return <Pressable testID="mira-destination" accessibilityRole="button" accessibilityLabel={title} accessibilityHint={path}
		onHoverIn={()=>hover(true)} onHoverOut={()=>hover(false)}
		disabled={busy} onPress={()=>choose({id:space.id,title,path})}
		style={({pressed})=>({flexDirection:"row",alignItems:"center",paddingVertical:9,paddingHorizontal:8,gap:10,minHeight:52,
			borderRadius:8,backgroundColor:pressed||hovered?c.surface2:"transparent"})}>
		<Icon name={pinned?"Pin":"Folder"} size={17} color={pinned?c.accent:c.foregroundMuted}/>
		<View style={{flex:1,gap:3}}>
			<Text numberOfLines={1} style={{color:c.foreground,fontSize:14,fontWeight:"600"}}>{title}</Text>
			<Text numberOfLines={1} ellipsizeMode="head" style={{color:c.foregroundMuted,fontSize:12}}>{path}</Text>
		</View>
		<Icon name="ChevronRight" size={15} color={c.foregroundMuted}/>
	</Pressable>;
}

function WorkspacePicker({reference,theme,choose,busy,back,query,setQuery}: Pick<Props,"reference"|"theme"> & {
	choose:(s:Space)=>void; busy:boolean; back:()=>void; query:string; setQuery:(q:string)=>void;
}) {
	const {t}=useLabels();
	const c=theme.colors;
	const source=useAgent(reference,a=>a.workspace.id);
	const [focused,setFocused]=useState(false);
	const [naming,setNaming]=useState(false);
	const name=query.trim();
	const q=searchKey(query);
	const matches=useWorkspaces({
		where:w=>w.hostId===reference.hostId && w.id!==source && w.metadata?.mira!=="btw" &&
			!w.background && !w.archivingAt && !!destinationRank(q,w),
		orderBy:(a,b)=>destinationRank(q,b)-destinationRank(q,a) || Number(!!b.pinnedAt)-Number(!!a.pinnedAt)
			|| (b.lastPromptAt??"").localeCompare(a.lastPromptAt??"") || (a.title || a.name).localeCompare(b.title || b.name),
	});
	return <Modal.Content scrollable={false} contentContainerStyle={{padding:12,gap:8}}>
		<View style={{flexDirection:"row",alignItems:"center",gap:4}}>
			<Pressable accessibilityRole="button" accessibilityLabel={t("sideBack")} disabled={busy} onPress={()=>naming?setNaming(false):back()}
				style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}>
				<Icon name="ArrowLeft" color={c.foreground} size={19}/>
			</Pressable>
			<View style={{flex:1,backgroundColor:c.surface2,flexDirection:"row",alignItems:"center",paddingHorizontal:10,borderRadius:10,gap:8,borderWidth:1,borderColor:focused?c.accent:"transparent"}}>
				<Icon name="Search" color={c.foregroundMuted} size={16}/>
				<TextInput testID="mira-destination-search" key={String(naming)} maxLength={120} autoFocus autoCorrect={false} autoCapitalize="none" editable={!busy}
					accessibilityLabel={t(naming?"sideName":"sideSpace")} placeholder={t(naming?"sideName":"sideSpace")} placeholderTextColor={c.foregroundMuted}
					onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
					style={{flex:1,minWidth:0,minHeight:44,outlineWidth:0,fontSize:15,color:c.foreground,paddingVertical:8}}
					value={query} onChangeText={setQuery}/>
			</View>
		</View>
		{busy ? <Text style={{color:c.foregroundMuted,padding:12}}>{t("sideLoading")}</Text> :
			<>
			<Pressable testID="mira-new-destination" accessibilityRole="button"
				disabled={naming && !name} accessibilityLabel={name ? t("sideNew")+" · "+name : t("sideNew")}
				onPress={()=>name ? choose({id:"",title:name,path:""}) : setNaming(true)}
				style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:9,minHeight:46,paddingHorizontal:9,
					borderRadius:9,backgroundColor:c.surface2,opacity:pressed || (naming && !name)?0.55:1})}>
				<Icon name="Plus" size={18} color={c.accent}/>
				<Text style={{color:c.foreground,fontWeight:"600",fontSize:14}}>{t("sideNew")}</Text>
				<Text numberOfLines={1} style={{flex:1,color:c.foreground,fontSize:14}}>{name}</Text>
				<Icon name="ChevronRight" size={15} color={c.foregroundMuted}/>
			</Pressable>
			<ScrollView key={q} testID="mira-destinations" keyboardShouldPersistTaps="handled" style={{flex:1}}>
				{matches.map(w=><Destination key={w.key} space={w} theme={theme} choose={choose} busy={busy}/>)}
				{!matches.length && !name && <Text style={{color:c.foregroundMuted,padding:12}}>{t("sideEmpty")}</Text>}
			</ScrollView></>}
	</Modal.Content>;
}

export function SideWork(props: Props) {
	const { t } = useLabels();
	const { reference, theme, compact } = props;
	const [open,setOpen] = useState(false);
	const pending = useContext(Questions).get(reference.id);
	const status = useAgent(reference, a => activityOf(a,pending));
	const c = theme.colors;
	return <>
		<Pressable accessibilityRole="button" accessibilityLabel={t("sideManage")} testID="mira-side-work" onPress={() => setOpen(true)}
			style={({pressed})=>({ minWidth:compact ? 28 : 36, minHeight:32, justifyContent:"center", alignItems:"center", borderRadius:8, backgroundColor:pressed ? c.surface2 : undefined })}>
			<Icon name="Ellipsis" size={compact ? 15 : 18} color={c.foregroundMuted}/>
		</Pressable>
		{open && <Manage {...props} status={status ? t(status) : ""} close={()=>setOpen(false)} />}
	</>;
}

function Manage({reference,theme,onOpen,status,close}:Props & {status:string; close:()=>void}) {
	const {t} = useLabels();
	const c = theme.colors;
	const toast = useToast();
	const paseo = usePaseo();
	const rename = useRpc(btwRename);
	const load = useRpc(btwContext);
	const newSpace = useRpc(btwNewSpace);
	const list = useRpc(listChatModels);
	const working = useAgent(reference,a=>a.metadata?.miraWork === true);
	const original = useAgent(reference,a=>a.title) ?? "";
	const [title,setTitle] = useState(original.replace(/^\[BTW\]\s*/i,""));
	const [workspaceQuery,setWorkspaceQuery] = useState("");
	const [models,setModels] = useState<Model[]>([]);
	const [space,setSpace] = useState<Space|null>(null);
	const [model,setModel] = useState<Model|null>(null);
	const [draft,setDraft] = useState("");
	const [query,setQuery] = useState("");
	const [step,setStep] = useState<"main"|"space"|"model"|"review">("main");
	const [busy,setBusy] = useState(false);
	const [created,setCreated] = useState("");
	const [box] = useComposers({agentId:created});
	const lock = useRef(false);
	const done = useRef(false);
	const creating = useRef(false);
	const finish = (id:string) => {
		close();
		onOpen({kind:"agent",hostId:reference.hostId,id,key:JSON.stringify([reference.hostId,id])});
	};
	useEffect(()=>{
		if (!created || done.current) return;
		if (!box) {
			const timer = setTimeout(()=>{lock.current=false;setBusy(false);},6000);
			return ()=>clearTimeout(timer);
		}
		done.current=true;
		if (!box.prompt) box.setPrompt(draft);
		else toast.show(t("openOnly"));
		finish(created);
	},[created,box]);
	const run = async (fn:()=>Promise<void>)=>{
		if(lock.current) return;
		lock.current=true; setBusy(true);
		try { await fn(); }
		catch { toast.error(t("actionFailed")); }
		finally { if(!done.current && !creating.current){lock.current=false;setBusy(false);} }
	};
	const selectSpace = async (selected:Space)=>{
		const [data,choices]=await Promise.all([load({agentId:reference.id}),list({})]);
		setSpace(selected); setModels(choices); setDraft(data.text); setQuery(""); setStep("model");
	};
	const create = async ()=>{
		if(!space || !model || !title.trim() || created) return;
		const target = space.id ? space : await newSpace({agentId:reference.id,title:space.title});
		// Retry a failed chat creation in the workspace we just created.
		if (!space.id) setSpace(target);
		const destination = { kind:"workspace" as const, hostId:reference.hostId, id:target.id, key:JSON.stringify([reference.hostId,target.id]) };
		const chat = await paseo.workspaces.ref(destination).agents.create({title:title.trim(),config:{provider:model.provider+"/"+model.model}});
		creating.current=true; setCreated(chat.id);
	};
	const row = (label:string, action:()=>void, primary=false, key=label, sub="") =>
		<Pressable key={key} accessibilityRole="button" disabled={busy} accessibilityLabel={label} accessibilityState={{busy}} onPress={action}
			style={({pressed})=>({minHeight:46,justifyContent:"center",paddingHorizontal:12,paddingVertical:8,gap:3,borderRadius:10,opacity:busy||pressed?0.6:1,backgroundColor:primary?c.accent:c.surface2})}>
			<Text style={{color:primary?c.accentForeground:c.foreground,fontWeight:"600",fontSize:14}}>{label}</Text>
			{!!sub && <Text numberOfLines={key==="stay"?undefined:2} style={{color:c.foregroundMuted,fontSize:12}}>{sub}</Text>}
		</Pressable>;
	const field = {backgroundColor:c.surface2,color:c.foreground,borderRadius:9,paddingHorizontal:12,paddingVertical:10,fontSize:15,minHeight:44};
	const note = {color:c.foregroundMuted,fontSize:13,lineHeight:19};
	const choices = chatChoices(models,"",query);
	const back = ()=>{setQuery("");setStep(step==="review"?"model":step==="model"?"space":"main");};
	if (step==="space") return <Modal open title={t("sidePick")} onOpenChange={v=>{if(!v&&!busy)close();}}>
		<WorkspacePicker reference={reference} theme={theme} busy={busy} back={back}
			query={workspaceQuery} setQuery={setWorkspaceQuery} choose={s=>void run(()=>selectSpace(s))}/>
	</Modal>;
	return <Modal open title={t("sideManage")} onOpenChange={v=>{if(!v&&!busy)close();}}>
		<Modal.Content scrollable contentContainerStyle={{padding:14,gap:10}}>
			{!!created ? <>
				<Text style={note}>{t("sideDraftWait")}</Text>
				<Text selectable style={{color:c.foreground}}>{draft}</Text>
				{row(t("btwOpen"),()=>finish(created))}
			</> : step==="main" ? <>
				{!!status && <Text style={{color:c.accent,fontWeight:"600"}}>{status}</Text>}
				<Text style={note}>{t("chatName")}</Text>
				<TextInput accessibilityLabel={t("chatName")} style={field} value={title} onChangeText={setTitle} maxLength={120}/>
				{!!title.trim() && title.trim()!==original && row(t("sideRename"),()=>void run(async()=>{
					await rename({agentId:reference.id,title:title.trim()}); close();
				}))}
				{row(t("btwOpen"),()=>finish(reference.id))}
				{working ? row(t("sideResume"),()=>void run(async()=>{
					await paseo.agents.ref(reference).setMetadata({miraWork:null}); close();
				})) : row(t("sideStay"),()=>void run(async()=>{
					await paseo.agents.ref(reference).setMetadata({miraWork:true});
					finish(reference.id);
				}),false,"stay",t("sideStayHint"))}
				<Text style={note}>{t("sideExplain")}</Text>
				{busy ? <Text style={note}>{t("sideLoading")}</Text> : !!title.trim() && row(t("sideContinue"),()=>setStep("space"),true)}
			</> : <>
				{row(t("sideBack"),back)}
				{step==="review" ? <>
					<Text style={{color:c.foreground,fontWeight:"600"}}>{title}</Text>
					<Text style={note}>{!space?.id && t("sideNew")+" · "}{space?.title} · {model?.label}</Text>
					<Text style={note}>{t("sideReview")}</Text>
					<TextInput accessibilityLabel={t("sideReview")} multiline value={draft} onChangeText={setDraft} style={{...field,minHeight:120,maxHeight:220,textAlignVertical:"top"}} />
					{busy ? <Text style={note}>{t("creatingChat")}</Text> : row(t("sideCreate"),()=>void run(create),true)}
				</> : <>
					<Text style={{color:c.foreground,fontWeight:"600"}}>{space?.title}</Text>
					<Text style={note} numberOfLines={2}>{space?.path || t("sideNewHint")}</Text>
					<TextInput style={field} value={query} onChangeText={setQuery} autoCapitalize="none" placeholderTextColor={c.foregroundMuted}
						accessibilityLabel={t("searchModels")} placeholder={t("searchModels")}/>
					{choices.map(m=>row(m.label,()=>{setModel(m);setQuery("");setStep("review");},false,m.provider+"/"+m.model))}
					{!choices.length && <Text style={note}>{t("sideEmpty")}</Text>}
				</>}
			</>}
		</Modal.Content>
	</Modal>;
}
