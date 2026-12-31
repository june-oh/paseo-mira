import { erasedDrafts } from "./focusAfterSend";
import { useLayoutEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useComposer, type PluginComposer, type PluginComposerItemProps } from "@getpaseo/plugin/client";
import { Action, Icon, Modal } from "@getpaseo/plugin/client/ui";
import { useLabels } from "./i18n";

// Existing chats have a visible shortcut beside Find chat. New drafts have no agent ID.
export function DraftToolbar({ layout, theme }: PluginComposerItemProps) {
	const composer = useComposer();
	if (layout.platform === "web" || composer.context === "agent" || !composer.prompt) return null;
	return <ClearDraft key={composer.context} composer={composer} theme={theme} toolbar />;
}

type Props = {
	composer: PluginComposer;
	theme: PluginComposerItemProps["theme"];
	toolbar?: boolean;
};

export function ClearDraft({ composer, theme, toolbar }: Props) {
	const { t } = useLabels();
	const [pending, setPending] = useState<string | null>(null);
	const c = theme.colors;
	const danger = c.statusDanger ?? "#e04a40";
	const latest = useRef(composer);
	const active = useRef<symbol | null>(null);
	useLayoutEffect(() => { latest.current = composer; });
	// System alerts may outlive a tab or a dictation update.
	useLayoutEffect(() => {
		setPending(null);
		return () => { active.current = null; };
	}, [composer.prompt]);

	const erase = () => {
		erasedDrafts.add(latest.current);
		latest.current.setPrompt("");
	};
	const request = () => {
		if (active.current || !composer.prompt) return;
		const token = Symbol();
		active.current = token;
		const finish = (clear: boolean) => {
			if (active.current !== token) return;
			active.current = null;
			if (clear && latest.current.prompt === composer.prompt) erase();
		};
		if (typeof Alert?.alert !== "function") {
			active.current = null;
			setPending(composer.prompt);
			return;
		}
		Alert.alert(t("clearDraftTitle"), t("clearDraftNote"), [
			{ text: t("cancel"), style: "cancel", onPress: () => finish(false) },
			{ text: t("clearDraftConfirm"), style: "destructive", onPress: () => finish(true) },
		], { cancelable: true, onDismiss: () => finish(false) });
	};
	const cancel = () => setPending(null);
	const confirm = () => {
		cancel();
		if (pending && pending === latest.current.prompt) erase();
	};

	return <>
		{toolbar ? <Action title={t("clearDraft")} icon={({size}: {size:number}) => <Icon name="Trash2" size={size} color={danger} />} onPress={request} /> :
			<Pressable accessibilityRole="button" accessibilityLabel={t("clearDraft")} onPress={request}
				style={({pressed}) => ({width:44,height:44,alignItems:"center",justifyContent:"center",opacity:pressed ? 0.55 : 1})}>
				<Icon name="Trash2" size={18} color={danger} />
			</Pressable>}
		{pending && pending === composer.prompt && <Modal title={t("clearDraftTitle")} open
			onOpenChange={open => { if (!open) cancel(); }}>
			<Modal.Content contentContainerStyle={{gap:16,padding:18}}>
				<Text style={{color:c.foregroundMuted}}>{t("clearDraftNote")}</Text>
				<View style={{flexDirection:"row",gap:10}}>
					<Pressable accessibilityRole="button" onPress={cancel}
						style={{flex:1,minHeight:46,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:c.surface2}}>
						<Text style={{color:c.foreground}}>{t("cancel")}</Text>
					</Pressable>
					<Pressable accessibilityRole="button" onPress={confirm}
						style={{flex:1,minHeight:46,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:"#b63a22"}}>
						<Text style={{color:"#fff",fontWeight:"600"}}>{t("clearDraftConfirm")}</Text>
					</Pressable>
				</View>
			</Modal.Content>
		</Modal>}
	</>;
}
