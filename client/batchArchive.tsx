import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { type PluginSidebarViewProps, useSettings } from "@getpaseo/plugin/client";
import { Icon, Modal, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { cleanerSettings } from "../shared/cleaner";
import { archiveStepMs, initialUnchecked, bulkSelection, choiceKey, isKept, type CleanerItem } from "../shared/cleanerRules";
import { useLabels } from "./i18n";

export function BatchArchive({theme, items, scope, close, execute, visit}: {
	theme:PluginSidebarViewProps["theme"]; items:CleanerItem[]; scope?:string;
	visit(item:CleanerItem):void; close():void; execute(rows:CleanerItem[], progress:(n:number)=>void, unchanged:()=>boolean):Promise<number>;
}) {
	const {t} = useLabels();
	const toast = useToast();
	const c = theme.colors;
	const settings = useSettings(cleanerSettings);
	const latest = useRef(settings);
	latest.current=settings;
	const [child,setChild] = useState(!!scope || !items.some(i=>!i.child) && items.length>0);
	const [unchecked, setUnchecked] = useState(()=>initialUnchecked(items));
	const [confirm, setConfirm] = useState<{rows:CleanerItem[];revision:string}|null>(null);
	const [confirmed,setConfirmed] = useState<number|null>(null);
	const [finished,setFinished] = useState(false);
	const running = useRef(false);
	const saving = useRef(false);
	const ready = settings.status==="ready";
	const excluded = new Set(ready ? settings.values.excluded : []);
	const visible = items.filter(i=>i.child===child);
	const eligible = visible.filter(i=>!isKept(i,excluded));
	const chosen = eligible.filter(i=>!unchecked.has(choiceKey(i)));
	const stopped = useRef(false);
	useEffect(()=>{stopped.current=false;return ()=>{stopped.current=true;};},[]);
	const automatic = eligible.filter(i=>!i.manual);
	const all = automatic.every(i=>!unchecked.has(choiceKey(i))) && chosen.length>0;
	const canBulk = automatic.length>0 || chosen.length>0;
	const remaining = confirm && child ? visible.filter(i=>i.manual && !confirm.rows.includes(i)) : [];
	const count = confirm?.rows.length ?? chosen.length;
	const longList = !confirm && visible.length > 4;
	const prefix = child ? "mira-archive" : "mira-clean";
	const List = longList ? ScrollView : View;
	const cancel = () => {
		if (finished) {close();return;}
		if (running.current) {
			stopped.current=true;
			close();
			return;
		}
		if (confirm) setConfirm(null);
		else close();
	};
	async function toggle(item:CleanerItem) {
		if (!ready || saving.current || settings.saving) return;
		const key = choiceKey(item);
		const next = new Set(unchecked);
		if (item.manual && !excluded.has(key)) {
			if (!next.delete(key)) next.add(key);
			setUnchecked(next);
			return;
		}
		if (next.delete(key) && !excluded.has(key)) {setUnchecked(next);return;}
		if (!excluded.delete(key)) excluded.add(key);
		saving.current = true;
		try {
			if (await settings.save({excluded:[...excluded]},settings.revision)) setUnchecked(next);
			else { toast.error(t("actionFailed")); await settings.reload(); }
		} finally {saving.current=false;}
	}
	async function start() {
		if (running.current || !confirm || !count) return;
		if (!ready || settings.revision!==confirm.revision || settings.saving) {
			setConfirm(null); toast.error(t("actionFailed")); return;
		}
		running.current=true;
		setConfirmed(0);
		try {
			const done = await execute(confirm.rows,n=>{if (!stopped.current) setConfirmed(n);},
				()=>!stopped.current && latest.current.status==="ready" && latest.current.revision===confirm.revision);
			toast.show(t(stopped.current ? "cleanStopped" : "tabsArchived",{count:done,skipped:count-done}));
			if (!stopped.current) {
				setConfirmed(done);
				setFinished(true);
			}
		} catch {
			toast.error(t("actionFailed"));
			if (!stopped.current) close();
		}
	}
	function action(label:string,id:string,press:()=>void,disabled=false,primary=false) {
		return <Pressable accessibilityRole="button" testID={id} disabled={disabled} accessibilityState={{disabled}}
			onPress={press} style={({pressed})=>({flex:1,minHeight:44,paddingHorizontal:4,paddingVertical:6,alignItems:"center",justifyContent:"center",
				backgroundColor:primary?c.accent:c.surface2,borderRadius:8,opacity:disabled?0.45:pressed?0.7:1})}>
			<Text style={{color:primary?c.accentForeground:c.foreground,fontWeight:"600",textAlign:"center"}}>{label}</Text>
		</Pressable>;
	}
	return <Modal open title={t(scope ? "madeTabs" : "cleanSpaces")} onOpenChange={v=>{if(!v) cancel();}}>
		<Modal.Content scrollable={!longList} contentContainerStyle={{paddingHorizontal:18,paddingTop:10,paddingBottom:16,gap:12}}>
			{confirmed!==null ? <View testID="mira-archive-progress" style={{gap:12,paddingVertical:12}}>
				<ArchiveMeter theme={theme} confirmed={confirmed} total={count} finished={finished} close={remaining.length ? undefined : close} />
				<Text style={{color:c.foregroundMuted,fontSize:13,lineHeight:19}}>{finished?t("tabsArchived",{count:confirmed,skipped:count-confirmed}):t("cleanStopHint")}</Text>
				{finished && remaining.length>0 && <View testID="clean-remaining" style={{gap:4}}>
					<Text style={{fontWeight:"600",color:c.foreground}}>{t("cleanRemaining",{count:remaining.length})}</Text>
					{remaining.map(item=><Pressable key={item.id} accessibilityRole="button" onPress={()=>{close();visit(item);}}
						style={({pressed})=>({flexDirection:"row",gap:8,alignItems:"center",minHeight:48,borderTopWidth:1,borderTopColor:c.border,paddingVertical:6,backgroundColor:pressed?c.surface2:"transparent"})}>
						<View style={{flex:1}}>
							<Text numberOfLines={2} style={{color:c.foreground}}>{item.title}</Text>
							<Text numberOfLines={1} style={{color:c.foregroundMuted,fontSize:12}}>{item.path}</Text>
						</View>
						<Icon name="ChevronRight" size={16} color={c.foregroundMuted}/>
					</Pressable>)}
				</View>}
				<View style={{flexDirection:"row"}}>{action(t(finished?"cleanDismiss":"cleanStop"),finished?"clean-dismiss":"clean-stop",cancel)}</View>
			</View> : confirm ? <>
				<Text testID="mira-archive-question" style={{color:c.foreground,fontSize:16,lineHeight:24}}>
					{t(child?"archiveConfirm":"cleanConfirm",{count})}
				</Text>
				{confirm.rows.some(i=>i.pinned) && <Text style={{color:c.foreground}}>{t("cleanPinned")}</Text>}
				<View key="confirm" style={{flexDirection:"row",gap:8}}>
					{action(t("cancel"),prefix+"-cancel",cancel)}
					{action(t("archiveRow"),prefix+"-confirm",()=>void start(),false,true)}
				</View>
			</> : !ready ? settings.status==="loading" ? <ActivityIndicator/> : <Text style={{color:c.foreground}}>{t("actionFailed")}</Text> : <>
				{!scope && <View style={{flexDirection:"row",borderBottomWidth:1,borderBottomColor:c.border}}>
					{[false,true].map(type=><Pressable key={String(type)} testID={type?"clean-children":"clean-workspaces"} accessibilityRole="tab"
						accessibilityState={{selected:type===child}} onPress={()=>setChild(type)}
						style={{flex:1,minHeight:44,flexDirection:"row",gap:6,alignItems:"center",justifyContent:"center",
							borderBottomWidth:2,borderBottomColor:type===child?c.accent:"transparent"}}>
						<Text style={{color:type===child?c.foreground:c.foregroundMuted,fontWeight:type===child?"700":"500"}}>{t(type?"madeTabs":"workspaces")}</Text>
						<Text style={{fontSize:13,color:c.foregroundMuted}}>{items.filter(i=>i.child===type).length}</Text>
					</Pressable>)}
				</View>}
				{!visible.length ? <View style={{alignItems:"center",paddingVertical:24,gap:12}}>
					<Icon name="Check" size={24} color={c.foregroundMuted}/>
					<Text style={{color:c.foregroundMuted,textAlign:"center"}}>{t(child?"noTabsToArchive":"cleanEmpty")}</Text>
				</View> : <>
					<View style={{flexDirection:"row",alignItems:"center",gap:12}}>
						<Text style={{flex:1,color:c.foregroundMuted,fontSize:13,lineHeight:19}}>{t(child?"cleanChildren":"cleanHint")}</Text>
						<Pressable testID={prefix+"-all"} accessibilityRole="button" disabled={!canBulk || settings.saving} onPress={()=>{
							setUnchecked(bulkSelection(eligible,unchecked,all));
						}} style={{minHeight:44,justifyContent:"center",paddingHorizontal:4}}>
							<Text style={{color:canBulk?c.foreground:c.foregroundMuted,fontWeight:"600"}}>{t(all && count?"cleanNone":"cleanAll")}</Text>
						</Pressable>
					</View>
					<List testID="clean-list" key={prefix} style={{flexShrink:1,flexGrow:longList?1:0}}>
						{visible.map(item=>{
							const key=choiceKey(item);
							const kept=excluded.has(key);
							const blocked=!kept && isKept(item,excluded);
							const checked=!kept && !blocked && !unchecked.has(key);
							return <Pressable key={key} accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{checked,disabled:blocked || settings.saving}}
								disabled={blocked || settings.saving} onPress={()=>void toggle(item)}
								style={({pressed})=>({flexDirection:"row",gap:12,alignItems:"center",minHeight:56,paddingVertical:9,
									backgroundColor:pressed?c.surface2:"transparent",borderTopWidth:1,borderTopColor:c.border})}>
								<View style={{flex:1,gap:3}}>
									<View style={{flexDirection:"row",gap:5,alignItems:"center"}}>
										{item.pinned && <Icon name="Pin" size={14} color={c.foregroundMuted}/>}
										<Text numberOfLines={2} style={{flex:1,color:c.foreground,fontWeight:"500",fontSize:15,lineHeight:20}}>{item.title}</Text>
									</View>
									<Text numberOfLines={1} ellipsizeMode="middle" style={{color:c.foregroundMuted,fontSize:12,lineHeight:17}}>{item.manual ? t("cleanDirect")+" · " : ""}{item.path}</Text>
								</View>
								{(kept || blocked) && <Text style={{maxWidth:"30%",fontSize:12,color:c.foregroundMuted}}>{t(kept?"cleanKept":"cleanBlocked")}</Text>}
								<View style={{width:21,height:21,borderRadius:6,borderWidth:1.5,alignItems:"center",justifyContent:"center",
									borderColor:checked?c.accent:c.foregroundMuted,backgroundColor:checked?c.accent:"transparent"}}>
									{checked && <Icon name="Check" size={16} color={c.accentForeground}/>}
								</View>
							</Pressable>;
						})}
					</List>
					<Text style={{fontSize:12,lineHeight:17,color:c.foregroundMuted}}>{t(visible.some(i=>i.manual)?"cleanManualHint":"cleanRemember")}</Text>
				</>}
				<View key="select" style={{flexDirection:"row",gap:10}}>
					{action(t("cancel"),prefix+"-cancel",cancel)}
					{!!visible.length && action(t("archiveCount",{count}),prefix+"-submit",()=>setConfirm({rows:chosen,revision:settings.revision}),settings.saving || !count,true)}
				</View>
			</>}
		</Modal.Content>
	</Modal>;
}

function ArchiveMeter({theme,confirmed,total,finished,close}:{
	theme:PluginSidebarViewProps["theme"]; confirmed:number; total:number; finished:boolean; close? :()=>void;
}) {
	const {t}=useLabels();
	const c=theme.colors;
	const [shown,setShown]=useState(0);
	const latest=useRef({confirmed,finished,close});
	latest.current={confirmed,finished,close};
	const moving=shown<confirmed;
	useEffect(()=>{
		if (!moving) return;
		let frame=0, value=shown, next=0;
		const tick=(now:number)=>{
			if (!next) next=now;
			const target=latest.current.confirmed;
			if (value<target && now>=next) {
				// Show consecutive values on successive frames, even after a slow
				// render. Bound the visual backlog for exceptionally large jobs.
				const step=value<15 ? 1 : Math.ceil((target-value)/80);
				value+=step;
				next=now+archiveStepMs(value);
				setShown(value);
			}
			frame=requestAnimationFrame(tick);
		};
		frame=requestAnimationFrame(tick);
		return ()=>cancelAnimationFrame(frame);
	},[moving]);
	useEffect(()=>{
		if (!finished || moving) return;
		const id=requestAnimationFrame(()=>latest.current.close?.());
		return ()=>cancelAnimationFrame(id);
	},[finished,moving]);
	return <>
		<View style={{flexDirection:"row",alignItems:"center",gap:10}}>
			{finished?<Icon name="Check" size={18} color={c.foreground}/>:<ActivityIndicator size="small" color={c.accent}/>}
			<Text style={{flex:1,color:c.foreground,fontWeight:"600"}}>{t(finished?"cleanFinished":"archiving")}</Text>
			<Text testID="clean-counter" accessible={false} style={{color:c.foreground,fontWeight:"600",fontVariant:["tabular-nums"]}}>{shown} / {total}</Text>
		</View>
		<View testID="clean-meter" accessibilityRole="progressbar" aria-valuenow={confirmed} accessibilityValue={{min:0,max:total,now:confirmed}} accessibilityLabel={t(finished?"cleanFinished":"archiving")}
			style={{height:6,borderRadius:3,backgroundColor:c.surface2,overflow:"hidden"}}>
			<View style={{height:6,width:`${100*shown/total}%`,backgroundColor:c.accent}}/>
		</View>
	</>;
}
