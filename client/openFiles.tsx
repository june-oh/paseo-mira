import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon, Modal, useToast } from "@getpaseo/plugin/client/ui";
import { useAgent, useAgents, useRpc, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { answerFiles, type AnswerFile } from "../shared/files";
import { useLabels } from "./i18n";
import type { SheetProps } from "./underAnswer";

type Props = Omit<SheetProps, "close">;

/**
 * Opens the HTML files and pictures that the answer names. A plugin that redraws answers can turn their links into
 * "copy" on a phone, so this does not depend on the link.
 */
export function OpenFiles(props: Props) {
	const { agentId, host, row } = props;
	const read = useRpc(answerFiles);
	const agent = useAgent(agentId, agent => ({ running: agent.status === "running", at: agent.lastActivityAt }));
	const workspaceId = useAgents({ groupBy: agent => agent.workspace.id, where: agent => agent.id === agentId })[0]?.key;
	// A row belongs to one finished answer. Without a row it is the last answer, which can change.
	const files = useQuery({
		queryKey: ["mira-files", host.id, agentId, row ? row.epoch + ":" + row.end : agent?.at],
		queryFn: () => read({ agentId, at: row && { epoch: row.epoch, end: row.end } }),
		enabled: !!workspaceId && (!!row || agent?.running === false), retry: false, staleTime: 5 * 60_000,
	});
	return workspaceId && files.data?.length ? <OpenButton {...props} files={files.data} workspaceId={workspaceId} /> : null;
}

function OpenButton({ agentId, theme, layout, files, workspaceId }: Props & { files: AnswerFile[]; workspaceId: string }) {
	const { t } = useLabels();
	const toast = useToast();
	const workspace = useWorkspaceLayout(workspaceId);
	const [listing, setListing] = useState(false);
	const c = theme.colors;
	const show = (file: AnswerFile) => {
		// Lobi draws the page itself. Without Lobi this throws, and Paseo shows the file.
		if (file.page) try { return workspace.open({ panelId: "local-view/page", params: { path: file.full, agentId } }); } catch {}
		try { workspace.open({ panelId: "paseo/file", params: { path: file.path } }); }
		catch { toast.show(t("openFileFailed")); }
	};
	const pick = (file: AnswerFile) => {
		setListing(false);
		// A phone shows the file in a sheet of its own, and only after this one is gone.
		if (layout.compact) setTimeout(() => show(file), 350);
		else show(file);
	};
	return <>
		<Pressable accessibilityRole="button" accessibilityLabel={t("openFile")} onPress={() => files.length === 1 ? show(files[0]) : setListing(true)}
			style={({ pressed }) => ({ minHeight: layout.compact ? 44 : 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: pressed ? c.surface2 : undefined })}>
			<Icon name={files.every(file => !file.page) ? "Image" : "AppWindow"} size={layout.compact ? 18 : 15} color={c.foregroundMuted} />
			<Text style={{ color: c.foregroundMuted, fontSize: layout.compact ? 14 : 13 }}>{t("openFile")}{files.length > 1 ? " " + files.length : ""}</Text>
		</Pressable>
		{listing && <Modal title={t("openFile")} open onOpenChange={next => { if (!next) setListing(false); }}>
			<Modal.Content scrollable contentContainerStyle={{ paddingHorizontal: layout.compact ? 4 : 12, paddingVertical: 8, gap: 0 }}>
				{files.map((file, index) => <Pressable key={file.path} accessibilityRole="button" onPress={() => pick(file)}
					style={({ pressed }) => ({ minHeight: 56, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: index ? 1 : 0, borderTopColor: c.border, backgroundColor: pressed ? c.surface2 : undefined })}>
					<Icon name={file.page ? "AppWindow" : "Image"} size={18} color={c.foregroundMuted} />
					<View style={{ flex: 1, minWidth: 0, gap: 2 }}>
						<Text numberOfLines={1} style={{ color: c.foreground, fontSize: 15, lineHeight: 21 }}>{file.name}</Text>
						{!!file.folder && <Text numberOfLines={1} ellipsizeMode="head" style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>{file.folder}</Text>}
					</View>
				</Pressable>)}
			</Modal.Content>
		</Modal>}
	</>;
}
