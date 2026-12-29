import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";

type Theme = PluginSidebarViewProps["theme"];

function read(key: string): string[] {
	try {
		const data = JSON.parse(localStorage.getItem(key) || "[]");
		return Array.isArray(data) ? data.filter((v) => typeof v === "string") : [];
	} catch { return []; }
}

export function useLocalOrder<T extends { key: string }>(group: string, items: readonly T[], fixed: boolean) {
	const key = "radar.order." + group;
	const [saved, setSaved] = useState(() => read(key));
	const byKey = new Map(items.map((item) => [item.key, item]));
	const known = new Set(saved);
	const ids = fixed ? items.map((i) => i.key) : [...saved.filter((id) => byKey.has(id)), ...items.map((i) => i.key).filter((id) => !known.has(id))];
	const sequence = JSON.stringify(ids);
	useEffect(() => {
		if (!ids.length || fixed) return;
		if (sequence !== JSON.stringify(saved)) setSaved(ids);
		try { localStorage.setItem(key, sequence); } catch {}
	}, [key, sequence, fixed]);
	return { ids, setSaved };
}

// Keep each section's first visible order. Activity updates never move a row.
export function OrderedList<T extends { key: string }>({ group, items, theme, render, fixed = false, onOrder }: {
	// The items come in the order that the user chose, and a drag reports the new one.
	fixed?: boolean; onOrder?: (items: T[]) => void;
	group: string; items: readonly T[]; theme: Theme; render: (item: T, index: number) => ReactNode;
}) {
	const { ids, setSaved } = useLocalOrder(group, items, fixed);
	const sequence = JSON.stringify(ids);
	const byKey = new Map(items.map(item => [item.key, item]));
	const testID = "radar-sort-" + encodeURIComponent(group);
	const { accent, surface2, foreground } = theme.colors;
	useLayoutEffect(() => {
		if (typeof document === "undefined" || ids.length < 2) return;
		const root = document.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
		if (!root) return;
		return installDrag(root, accent, surface2, foreground, (from, to) => {
			const next = ids.slice();
			next.splice(to, 0, ...next.splice(from, 1));
			if (onOrder) onOrder(next.map((id) => byKey.get(id)!));
			else setSaved(next);
		});
	}, [testID, sequence, accent, surface2, foreground]);
	return <View testID={testID}>
		{ids.map((id, index) => <View key={id}>{render(byKey.get(id)!, index)}</View>)}
	</View>;
}

function installDrag(root: HTMLElement, accent: string, surface: string, ink: string, commit: (from: number, to: number) => void) {
	const sessionList = !!root.closest('[data-testid^="radar-row-"]');
	const handles = Array.from(root.children).map(row => row.querySelector<HTMLElement>('[role="button"]')).filter((el): el is HTMLElement => !!el);
	for (const el of handles) el.style.cursor = "grab";
	let dispose: (() => void) | undefined;
	const down = (event: PointerEvent) => {
		if (event.button !== 0 || event.pointerType === "touch" || !event.isPrimary || dispose) return;
		const target = event.target as HTMLElement;
		if (target.closest('[data-testid^="radar-sort-"]') !== root) return;
		const rows = Array.from(root.children) as HTMLElement[];
		const from = rows.findIndex((node) => node.contains(target));
		const row = rows[from];
		const button = row?.querySelector<HTMLElement>('[role="button"]');
		if (!button || target.closest('[role="button"]') !== button) return;
		const scroll = root.closest<HTMLElement>('[data-testid="radar-scroll"]');
		const start = row.getBoundingClientRect();
		let initialScroll = 0;
		let centers: number[] = [];
		let ghost: HTMLElement | undefined;
		let slot: HTMLElement | undefined;
		const marker = document.createElement("div");
		const inside = (y: number) => {
			const rect = root.getBoundingClientRect();
			return y >= rect.top - 6 && y <= rect.bottom + 6;
		};
		let to = from;
		let y = event.clientY;
		let frame = 0;
		const draw = () => {
			if (!ghost || !slot) return;
			if (scroll) {
				const bounds = scroll.getBoundingClientRect();
				const distance = y < bounds.top + 30 ? y - bounds.top - 30 : Math.max(0, y - bounds.bottom + 30);
				if (distance) scroll.scrollTop += Math.sign(distance) * Math.min(14, Math.abs(distance) / 3);
			}
			const valid = inside(y);
			root.style.cursor = valid ? "grabbing" : "not-allowed";
			marker.style.visibility = valid ? "visible" : "hidden";
			ghost.style.opacity = valid ? "1" : "0.65";
			const pos = y + (scroll?.scrollTop ?? 0) - initialScroll;
			const index = centers.filter((center, i) => i !== from && center < pos).length;
			if (index !== to) {
				to = index;
				let rank = 0;
				rows.forEach((node, i) => {
					if (i === from) return;
					node.style.order = String(rank < to ? rank : rank + 1);
					rank++;
				});
				slot.style.order = String(to);
			}
			ghost.style.top = (y - (event.clientY - start.top)) + "px";
			frame = requestAnimationFrame(draw);
		};
		const move = (e: PointerEvent) => {
			if (e.pointerId !== event.pointerId) return;
			y = e.clientY;
			if (ghost || Math.abs(y - event.clientY) < 5) return;
			e.preventDefault();
			ghost = button.cloneNode(true) as HTMLElement;
			ghost.inert = true;
			ghost.setAttribute("aria-hidden", "true");
			for (const node of [ghost, ...Array.from(ghost.querySelectorAll("*"))]) {
				node.removeAttribute("id");
				node.removeAttribute("data-testid");
			}
			const rect = button.getBoundingClientRect();
			Object.assign(ghost.style, { position: "fixed", margin: "0", pointerEvents: "none", width: rect.width + "px",
				height: rect.height + "px", left: rect.left + "px", backgroundColor: surface, color: ink, opacity: "1",
				fontFamily: getComputedStyle(button).fontFamily, boxShadow: "0 5px 18px #0003", zIndex: "99999" });
			document.body.append(ghost);
			// Use the original flex item as a placeholder, without moving React-owned nodes.
			slot = row;
			const content = row.firstElementChild as HTMLElement;
			content.style.visibility = "hidden";
			// Collapse only the placeholder. Keep mounted chats and their expansion state intact.
			if (!sessionList) {
				slot.style.height = rect.height + "px";
				slot.style.overflow = "hidden";
			}
			centers = rows.map(node => {
				const bounds = node.getBoundingClientRect();
				return bounds.top + bounds.height / 2;
			});
			initialScroll = scroll?.scrollTop ?? 0;
			Object.assign(marker.style, { position: "absolute", top: "0", bottom: "0", left: sessionList ? "37px" : "7px", right: "7px", pointerEvents: "none", backgroundColor: `color-mix(in srgb, ${accent} 10%, transparent)`,
				outline: "1px dashed " + accent, outlineOffset: "-3px", borderRadius: "8px" });
			slot.append(marker);
			root.setPointerCapture?.(event.pointerId);
			draw();
		};
		const finish = (e?: PointerEvent) => {
			if (e && e.pointerId !== event.pointerId) return;
			if (ghost) {
				const suppress = (click: MouseEvent) => { click.preventDefault(); click.stopImmediatePropagation(); };
				document.addEventListener("click", suppress, { capture: true, once: true });
				setTimeout(() => document.removeEventListener("click", suppress, true), 100);
			}
			const dropped = ghost && e?.type === "pointerup" && inside(e.clientY) && from !== to;
			dispose?.();
			if (dropped) commit(from, to);
		};
		const key = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
		const cancel = () => finish();
		dispose = () => {
			cancelAnimationFrame(frame);
			if (slot) {
				(slot.firstElementChild as HTMLElement).style.visibility = "";
				marker.remove();
				if (!sessionList) {
					slot.style.removeProperty("height");
					slot.style.removeProperty("overflow");
				}
				root.style.removeProperty("cursor");
				for (const node of rows) node.style.removeProperty("order");
				if (root.hasPointerCapture?.(event.pointerId)) root.releasePointerCapture(event.pointerId);
			}
			ghost?.remove();
			document.removeEventListener("pointermove", move, true);
			document.removeEventListener("pointerup", finish, true);
			document.removeEventListener("pointercancel", finish, true);
			document.removeEventListener("keydown", key, true);
			window.removeEventListener("blur", cancel);
			dispose = undefined;
		};
		document.addEventListener("pointermove", move, true);
		document.addEventListener("pointerup", finish, true);
		document.addEventListener("pointercancel", finish, true);
		document.addEventListener("keydown", key, true);
		window.addEventListener("blur", cancel);
	};
	root.addEventListener("pointerdown", down);
	return () => { dispose?.(); for (const el of handles) el.style.removeProperty("cursor"); root.removeEventListener("pointerdown", down); };
}
