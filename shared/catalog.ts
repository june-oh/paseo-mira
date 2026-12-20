import { topics, topicFor } from "./topics";
import { BRANDS, type Brand } from "./brands";

// 대분류. icon은 Lucide 이름이고 color는 아이콘 타일 바탕색이다(파세오 글자 타일과 같은 채도).
export interface Category { icon: string; color: string }
export const CATEGORIES: Record<string, Category> = {
	개발: { icon: "Code", color: "#4f78ad" },
	연구: { icon: "FlaskConical", color: "#7a64b0" },
	디자인: { icon: "Palette", color: "#b0607e" },
	업무: { icon: "Briefcase", color: "#a37a3c" },
	에이전트: { icon: "Bot", color: "#3f8a86" },
	글쓰기: { icon: "PenLine", color: "#5a8a4f" },
	메일: { icon: "Mail", color: "#b0565a" },
	여행: { icon: "Plane", color: "#3f86a8" },
	조사: { icon: "Search", color: "#6b7a8f" },
	영상: { icon: "Clapperboard", color: "#a0584a" },
	발표: { icon: "Presentation", color: "#8a6a3f" },
	설정: { icon: "Settings", color: "#6f6c66" },
	쇼핑: { icon: "ShoppingBag", color: "#b06a45" },
};
export const CATEGORY_NAMES = Object.keys(CATEGORIES);

export function readList(value: unknown): string[] {
	const list = Array.isArray(value) ? value : [value];
	return list.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim());
}

export function brandOf(slug: string): Brand | undefined {
	return BRANDS[slug.toLowerCase()];
}

// 직접 지정한 아이콘을 우선하고 자동 모드에서는 도구보다 작업 주제를 먼저 고른다.
export type WorkspaceIconChoice = { kind: "topic"; name: string } | { kind: "brand"; slug: string } | { kind: "cat"; name: string } | { kind: "none" };

export function pickIcon(meta: { title?: string; icon?: unknown; brand: string[]; category: string[] }): WorkspaceIconChoice {
	if (typeof meta.icon === "string") {
		const [kind, value] = meta.icon.split(":", 2);
		if (kind === "topic" && topics.some((item) => item.name === value)) return { kind: "topic", name: value };
		if (kind === "brand" && value && brandOf(value)?.svg) return { kind: "brand", slug: value };
		if (kind === "cat" && value && CATEGORIES[value]) return { kind: "cat", name: value };
	}
	const topic = topicFor(meta.title ?? "");
	if (topic) return { kind: "topic", name: topic.name };
	const logo = meta.brand.find((slug) => brandOf(slug)?.svg && (!/^(npm|github|markdown|vercel)$/i.test(slug) || meta.title?.toLowerCase().includes(slug.toLowerCase())));
	if (!logo && meta.category[0] === "연구") return { kind: "topic", name: "연구" };
	if (logo) return { kind: "brand", slug: logo };
	const cat = meta.category.find((name) => CATEGORIES[name]);
	if (cat) return { kind: "cat", name: cat };
	return { kind: "none" };
}
