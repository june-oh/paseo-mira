import { useLabels } from "./i18n";
import { type PluginSurfaceProps, useRpc, useSettings } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsSection, SettingsSelect, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Text } from "react-native";
import { classifyMissing, classifySettings, listModels } from "../shared/classify";

export function ClassifySettingsScreen({ theme }: PluginSurfaceProps) {
	const { t } = useLabels();
	const state = useSettings(classifySettings);
	const fetchModels = useRpc(listModels);
	const runMissing = useRpc(classifyMissing);
	const models = useQuery({ queryKey: ["brand-classify-models"], queryFn: () => fetchModels({}), retry: false, staleTime: 60_000 });
	const [result, setResult] = useState<Awaited<ReturnType<typeof runMissing>> | string | null>(null);
	const [busy, setBusy] = useState(false);

	if (state.status === "loading") return <Text style={{ color: theme.colors.foregroundMuted }}>{t("loading")}</Text>;
	if (state.status !== "ready") {
		return (
			<SettingsSection title={t("classification")}>
				<SettingsCard>
					<SettingsAction label={t("loadError")} error={state.error} actionLabel={t("retry")} onPress={() => void state.reload()} />
				</SettingsCard>
			</SettingsSection>
		);
	}
	const values = state.values;
	const save = (patch: Partial<typeof values>) => void state.save({ ...values, ...patch }, state.revision);
	const providers = models.data?.providers ?? [];
	const light = models.data?.lightest;
	const provider = providers.find((p) => p.id === values.provider);
	const autoLabel = light ? `${t("lightest")} (${light.label})` : t("lightest");

	return (
		<SettingsSection title={t("classification")}>
			<SettingsCard>
				<SettingsSwitch
					label={t("autoClassify")}
					hint={t("autoHint") + " " + t("privacy")}
					value={values.auto}
					onValueChange={(auto) => save({ auto })}
				/>
				<SettingsSelect
					label={t("provider")}
					hint={models.isLoading ? t("models") : models.error ? t("modelsError") : undefined}
					value={values.provider}
					options={[{ value: "", label: autoLabel }, ...providers.map((p) => ({ value: p.id, label: p.label }))]}
					onValueChange={(id) => save({ provider: id, model: id ? (providers.find((p) => p.id === id)?.models[0]?.id ?? "") : "" })}
				/>
				{provider ? (
					<SettingsSelect
						label={t("model")}
						value={values.model}
						options={provider.models.map((m) => ({ value: m.id, label: m.label }))}
						onValueChange={(model) => save({ model })}
					/>
				) : null}
				<SettingsAction
					label={t("fill")}
					hint={result === null ? t("skip") + " " + t("privacy") : typeof result === "string" ? t("failed") + " · " + result : t("result", result)}
					actionLabel={busy ? t("busy") : t("run")}
					onPress={async () => {
						if (busy) return;
						setBusy(true);
						try {
							const r = await runMissing({});
							setResult(r);
						} catch (error) {
							setResult(error instanceof Error ? error.message : String(error));
						} finally {
							setBusy(false);
						}
					}}
				/>
			</SettingsCard>
		</SettingsSection>
	);
}
