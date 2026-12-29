import { useContext, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, useAgent, useComposers, usePaseo, useRpc } from "@getpaseo/plugin/client";
import { Icon, Modal, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { btwContext, btwRename, listChatModels } from "../shared/classify";
import { chatChoices } from "../shared/routing";
import { useLabels } from "./i18n";
import { activityOf } from "./activity";
import { Questions } from "./requests";

type Props = { reference: AgentRef; theme: PluginSidebarViewProps["theme"]; onOpen: (ref: AgentRef) => void; compact?: boolean };
type Space = { id:string; title:string; path:string };
type Model = { provider:string; model:string; label:string };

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
	const list = useRpc(listChatModels);
	const working = useAgent(reference,a=>a.metadata?.miraWork === true);
	const original = useAgent(reference,a=>a.title) ?? "";
	const [title,setTitle] = useState(original.replace(/^\[BTW\]\s*/i,""));
	const [spaces,setSpaces] = useState<Space[]>([]);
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
	const start = async ()=>{
		const [data,choices]=await Promise.all([load({agentId:reference.id}),list({})]);
		setSpaces(data.spaces); setModels(choices); setDraft(data.text); setQuery(""); setStep("space");
	};
	const create = async ()=>{
		if(!space || !model || !title.trim() || created) return;
		const destination = { kind:"workspace" as const, hostId:reference.hostId, id:space.id, key:JSON.stringify([reference.hostId,space.id]) };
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
	const matches = spaces.filter(s=>(s.title+" "+s.path).toLowerCase().includes(query.trim().toLowerCase()));
	const choices = chatChoices(models,"",query);
	const back = ()=>{setQuery("");setStep(step==="review"?"model":step==="model"?"space":"main");};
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
				{busy ? <Text style={note}>{t("sideLoading")}</Text> : !!title.trim() && row(t("sideContinue"),()=>void run(start),true)}
			</> : <>
				{row(t("sideBack"),back)}
				{step==="review" ? <>
					<Text style={{color:c.foreground,fontWeight:"600"}}>{title}</Text>
					<Text style={note}>{space?.title} · {model?.label}</Text>
					<Text style={note}>{t("sideReview")}</Text>
					<TextInput accessibilityLabel={t("sideReview")} multiline value={draft} onChangeText={setDraft} style={{...field,minHeight:120,maxHeight:220,textAlignVertical:"top"}} />
					{busy ? <Text style={note}>{t("creatingChat")}</Text> : row(t("sideCreate"),()=>void run(create),true)}
				</> : <>
					<Text style={note}>{t(step==="space"?"sideSpace":"searchModels")}</Text>
					<TextInput style={field} value={query} onChangeText={setQuery} autoCapitalize="none" placeholderTextColor={c.foregroundMuted}
						accessibilityLabel={t(step==="space"?"sideSpace":"searchModels")} placeholder={t(step==="space"?"sideSpace":"searchModels")}/>
					{step==="space" ? matches.map(s=>row(s.title,()=>{setSpace(s);setQuery("");setStep("model");},false,s.id,s.path))
						: choices.map(m=>row(m.label,()=>{setModel(m);setQuery("");setStep("review");},false,m.provider+"/"+m.model))}
					{!(step==="space"?matches:choices).length && <Text style={note}>{t("sideEmpty")}</Text>}
				</>}
			</>}
		</Modal.Content>
	</Modal>;
}
