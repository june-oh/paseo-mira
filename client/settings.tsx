import { useLabels } from "./i18n";
import { type PluginSurfaceProps, useRpc, useSettings } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsSection, SettingsSelect, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Text } from "react-native";
import { preferredModel } from "../shared/routing";
import { classifyMissing, classifySettings, listModels, retitleRaw } from "../shared/classify";
import { suggestionError } from "./i18n";

export function ClassifySettingsScreen({ theme, host }: PluginSurfaceProps) {
	const { t } = useLabels();
	const state = useSettings(classifySettings);
	const fetchModels = useRpc(listModels);
	const runMissing = useRpc(classifyMissing);
	const models = useQuery({ queryKey: ["mira-route-models",host.id], queryFn: () => fetchModels({}), retry: false, staleTime: 0, refetchInterval: 60_000 });
	const [result, setResult] = useState<Awaited<ReturnType<typeof runMissing>> | string | null>(null);
	const [busy, setBusy] = useState(false);
	const runTitles = useRpc(retitleRaw);
	const [titled, setTitled] = useState<Awaited<ReturnType<typeof runTitles>> | string | null>(null);
	const [naming, setNaming] = useState(false);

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
	const providers = models.error ? [] : models.data?.providers ?? [];
	const ranked = models.error ? [] : models.data?.ranked ?? [];
	const usable = !!preferredModel(ranked,values);
	const missing = !models.isLoading && !models.error && !usable;
	const light = models.data?.lightest;
	const provider = providers.find((p) => p.id === values.provider);
	const autoLabel = light ? `${t("lightest")} (${light.label})` : t("lightest");

	return (
		<SettingsSection title={t("classification")}>
			<SettingsCard>
				<SettingsSwitch
					label={t("autoTitle")}
					hint={t("autoTitleHint")}
					value={values.autoTitle}
					onValueChange={(autoTitle) => save({ autoTitle })}
				/>
				{values.autoTitle && <SettingsSwitch
					label={t("aiTitle")}
					hint={t("aiTitleHint")}
					value={values.aiTitle}
					onValueChange={(aiTitle) => save({ aiTitle })}
				/>}
				<SettingsAction
					label={t("titleFill")}
					disabled={naming}
					hint={titled === null ? t("titleFillHint") : typeof titled === "string" ? t("failed") + " · " + titled : t("titleResult", titled)}
					actionLabel={naming ? t("titleBusy") : t("run")}
					onPress={async () => {
						if (naming) return;
						setNaming(true);
						try { setTitled(await runTitles({})); }
						catch (error) { setTitled(suggestionError(t, error instanceof Error ? error.message : String(error))); }
						finally { setNaming(false); }
					}}
				/>
				<SettingsSwitch
					label={t("autoClassify")}
					hint={t("autoHint") + " " + t("privacy")}
					value={values.auto}
					onValueChange={(auto) => save({ auto })}
				/>
				<SettingsSwitch
					label={t("answerButtons")}
					hint={t("answerButtonsHint")}
					value={values.answerButtons}
					onValueChange={(answerButtons) => save({ answerButtons })}
				/>
				{providers.length > 0 && <SettingsSelect
					label={t("provider")}
					hint={models.isLoading ? t("models") : models.error ? t("modelsError") : t("rankHint")}
					disabled={state.saving}
					value={values.provider}
					options={[{ value: "", label: autoLabel }, ...providers.map((p) => ({ value: p.id, label: p.label }))]}
					onValueChange={(id) => save({ provider: id, model: "" })}
				/>}
				{provider ? (
					<SettingsSelect
						label={t("model")}
						disabled={state.saving}
						value={values.model}
						options={[{ value: "", label: t("lightest") + " · " + (ranked.find(m => m.provider === provider.id)?.label ?? "") },
							...ranked.filter(m => m.provider === provider.id).map(m => ({value:m.model,label:provider.models.find(item=>item.id===m.model)?.label ?? m.model}))]}
						onValueChange={(model) => save({ model })}
					/>
				) : null}
				{ranked.length > 0 && <SettingsSelect
					label={t("btwModel")}
					hint={t("btwModelHint")}
					disabled={state.saving}
					value={ranked.some(m => m.provider + "/" + m.model === values.btwModel) ? values.btwModel : ""}
					options={[{ value: "", label: autoLabel }, ...ranked.map(m => ({ value: m.provider + "/" + m.model, label: m.label }))]}
					onValueChange={(btwModel) => save({ btwModel })}
				/>}
				<SettingsSelect
					label={t("btwMode")}
					hint={t(values.btwFree ? "btwModeFreeHint" : "btwModeAskHint")}
					disabled={state.saving}
					value={values.btwFree ? "free" : "ask"}
					options={[{ value: "ask", label: t("btwModeAsk") }, { value: "free", label: t("btwModeFree") }]}
					onValueChange={(mode) => save({ btwFree: mode === "free" })}
				/>
				{(missing || models.error) && <SettingsAction label={t("provider")} hint={models.error ? t("modelsError") : t("noModel")} actionLabel={t("retry")}
					disabled={models.isFetching} onPress={() => void models.refetch()} />}
				<SettingsAction
					label={t("fill")}
					disabled={!usable || busy}
					hint={result === null ? t("skip") + " " + t("privacy") : typeof result === "string" ? t("failed") + " · " + result : t("result", result)}
					actionLabel={busy ? t("busy") : t("run")}
					onPress={async () => {
						if (busy || !usable) return;
						setBusy(true);
						try {
							const r = await runMissing({});
							setResult(r);
						} catch (error) {
							void models.refetch();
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
