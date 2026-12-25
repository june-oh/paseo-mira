import { useLabels } from "./i18n";
import { themeSvg } from "./marks";
import { type PluginWorkspaceRowBadgeItemProps, useWorkspace } from "@getpaseo/plugin/client";
import { WorkspaceRowBadge } from "@getpaseo/plugin/client/ui";
import { CATEGORIES, brandOf, readList } from "../shared/catalog";

// 기본 사이드바의 배지 줄: 대분류(metadata.category)를 먼저, 서비스(metadata.brand)를 뒤에 둔다.
export function BrandBadges({ workspaceId }: PluginWorkspaceRowBadgeItemProps) {
	const { term } = useLabels();
	const raw = useWorkspace(workspaceId, (ws) => JSON.stringify([ws.metadata?.category ?? null, ws.metadata?.brand ?? null]));
	const [category, brand] = raw ? (JSON.parse(raw) as [unknown, unknown]) : [null, null];
	const cats = readList(category).filter((name) => CATEGORIES[name]);
	const brands = readList(brand);
	if (cats.length === 0 && brands.length === 0) return null;
	return (
		<>
			{cats.map((name) => (
				<WorkspaceRowBadge key={`c:${name}`} icon={CATEGORIES[name].icon} label={term(name)} />
			))}
			{brands.map((item) => {
				const found = brandOf(item);
				return found ? (
					<WorkspaceRowBadge key={`b:${item}`} icon={found.svg ? { svg: found.own ? found.svg : themeSvg(found.svg) } : undefined} label={found.label} />
				) : (
					<WorkspaceRowBadge key={`b:${item}`} icon="Tag" label={item} />
				);
			})}
		</>
	);
}
