import type { PluginSidebarViewController } from "@getpaseo/plugin/client";

const mira = "brand-sidebar";

// On phones Paseo mounts the plugin header only while expanded. Its default
// list scrolls the header together with the rows, unlike a replacement view.
export function phoneScroll(view: PluginSidebarViewController) {
	let headers = 0;
	let clipped = false;
	let borrowed = false;
	let disposed = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const listeners = new Set<() => void>();
	function own(value: boolean) {
		borrowed = value;
		for (const listener of listeners) listener();
	}
	function schedule() {
		clearTimeout(timer);
		if (disposed) return;
		if (headers && clipped && !borrowed) {
			timer = setTimeout(() => {
				if (!view.isActive(mira)) return;
				own(true);
				void view.selectDefault().then(schedule, () => own(false));
			}, 80);
		} else if (!headers && borrowed) {
			// Changing the list itself briefly unmounts and remounts the header.
			timer = setTimeout(() => {
				if (!view.isActive("default")) return;
				void view.select(mira).then(() => own(false), () => own(false));
			}, 500);
		}
	}
	// Settings and the footer reflect the user's preference during the loan.
	const preference: PluginSidebarViewController = {
		...view,
		isActive: id => id === mira && borrowed || view.isActive(id),
		subscribe(listener) {
			listeners.add(listener);
			const unsubscribe = view.subscribe(listener);
			return () => { listeners.delete(listener); unsubscribe(); };
		},
		async selectDefault() {
			if (borrowed) {
				clearTimeout(timer);
				own(false);
			}
			await view.selectDefault();
		},
	};
	let unsubscribe: (() => void) | undefined;
	return {
		preference,
		mountHeader() {
			unsubscribe ??= view.subscribe(() => {
				if (borrowed && !view.isActive("default")) own(false);
			});
			headers++;
			schedule();
			return () => { headers--; schedule(); };
		},
		measure(width: number, height: number) {
			// Leave room for the bottom toolbar and at least one usable row.
			clipped = width > 0 && height < 150;
			schedule();
		},
		dispose() {
			disposed = true;
			clearTimeout(timer);
			unsubscribe?.();
			listeners.clear();
		},
	};
}
