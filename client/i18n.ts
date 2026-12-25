import { taskLabel } from "../shared/tasks";
import { defineTranslations, useTranslation } from "@getpaseo/plugin/client";
import en from "./locales/en";
import ko from "./locales/ko";
import ja from "./locales/ja";
import zh from "./locales/zh-CN";

type Catalog = Record<keyof typeof en, string>;
export const messages = defineTranslations({ resources: { en, ko: ko satisfies Catalog, ja: ja satisfies Catalog, "zh-CN": zh satisfies Catalog } });

// Metadata keys are shared by clients. Localize only the display name.
const terms = new Map([
	["개발", "dev"],
	["연구", "research"],
	["디자인", "design"],
	["업무", "work"],
	["에이전트", "agents"],
	["글쓰기", "writing"],
	["메일", "mail"],
	["여행", "travel"],
	["조사", "lookup"],
	["영상", "video"],
	["발표", "slides"],
	["설정", "settings"],
	["쇼핑", "shopping"],
	["주간보고", "weekly"],
	["음성", "voice"],
	["문서 검증", "verify"],
	["업무 기록", "log"],
	["추천서", "letter"],
	["생일", "birthday"],
	["자동차", "car"],
	["프로젝트", "project"],
	["결혼식", "wedding"],
	["앱 모음", "apps"],
	["자료 조사", "sources"],
	["확장 프로그램", "extension"],
	["AI·에이전트", "ai"],
	["언어", "languages"],
	["ML·GPU", "ml"],
	["웹", "web"],
	["개발 도구", "tools"],
	["앱·OS", "os"],
	["클라우드", "cloud"],
	["데이터", "data"],
	["연구·교육", "education"],
	["문서·업무", "office"],
	["메일·소통", "chat"],
	["미디어", "media"],
	["소셜", "social"],
	["일상", "life"],
	["검색·웹브라우저", "browser"],
	["기본", "tabBasic"],
	["앱·클라우드", "tabApps"],
	["디자인·미디어", "tabDesign"],
] as const);

export function useLabels() {
	const { t, locale } = useTranslation(messages);
	const term = (name: string) => {
		const key = terms.get(name as Parameters<typeof terms.get>[0]);
		return taskLabel(name, locale) ?? (key ? t(key) : name);
	};
	return { t, locale, term };
}
export type Translate = ReturnType<typeof useLabels>["t"];

export function suggestionError(t: Translate, message: string) {
	for (const key of ["unavailable", "noModel", "noCategory", "badAnswer", "missingWorkspace", "incomplete", "noTitle", "noWorkspaceTitle"] as const) {
		if (message.includes("RADAR_" + key)) return t(key);
	}
	return message;
}
