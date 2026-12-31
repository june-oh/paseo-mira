import { erasedDrafts, sentFocus } from "./focusAfterSend";
import { Shortcut } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { AppState, Dimensions, Keyboard, TextInput, View } from "react-native";
import { type PluginChatFooterItemProps, useAgents, useComposers, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useFocusOnReturn } from "./appearance";

// A phone that was away for long reconnects and can mount the chat again, so this outlives the component.
const REMOUNT_WINDOW = 20_000;
const mounted = new Map<object, string>();
let leaving: Set<string> | null = null;
let returned: { chats: Set<string>; at: number } | null = null;

function typing() {
	const element = globalThis.document?.activeElement;
	if (element) return element.matches("input, textarea, [contenteditable]");
	return !!TextInput.State?.currentlyFocusedInput?.();
}

// Puts the cursor back in the chat input after the user switches to another app and returns.
export function FocusOnReturn({ agentId }: PluginChatFooterItemProps) {
	const enabled = useFocusOnReturn();
	const workspaceId = useAgents({ groupBy: (agent) => agent.workspace.id, where: (agent) => agent.id === agentId })[0]?.key;
	return enabled && workspaceId ? <Refocus agentId={agentId} workspaceId={workspaceId} /> : null;
}

function Refocus({ agentId, workspaceId }: { agentId: string; workspaceId: string }) {
	const [composer] = useComposers({ agentId });
	const layout = useWorkspaceLayout(workspaceId);
	const marker = useRef<View>(null);
	const latest = useRef(composer);
	latest.current = composer;
	useEffect(() => {
		const self = {};
		mounted.set(self, agentId);
		let timer: ReturnType<typeof setTimeout> | undefined;
		// focus() opens a chat that is not on screen, so only the chat in view may call it.
		const focusIfInView = () => marker.current?.measureInWindow((_x, _y, width) => {
			if (!(width > 0) || !returned?.chats.has(agentId)) return;
			const { tabs, focusedTabId } = layout.get();
			const tab = tabs.find((item) => item.id === focusedTabId);
			if (tab?.panelId !== "paseo/agent" || tab.params.agentId !== agentId) return;
			returned = null;
			// The user is already typing somewhere else, such as the side question box.
			if (typing()) return;
			void latest.current?.focus().catch(() => {});
		});
		const schedule = () => {
			clearTimeout(timer);
			if (returned?.chats.has(agentId) && Date.now() - returned.at < REMOUNT_WINDOW) timer = setTimeout(focusIfInView, 300);
		};
		const subscription = AppState.addEventListener("change", (next) => {
			clearTimeout(timer);
			// iOS also reports "inactive" for Control Center and banners. Those do not leave the app.
			if (next === "background") { returned = null; leaving = new Set(mounted.values()); }
			if (next !== "active") return;
			if (leaving) { returned = { chats: leaving, at: Date.now() }; leaving = null; }
			schedule();
		});
		// The chat mounted again after a return.
		if (AppState.currentState === "active") {
			if (leaving?.has(agentId)) { returned = { chats: leaving, at: Date.now() }; leaving = null; }
			schedule();
		}
		return () => {
			clearTimeout(timer);
			mounted.delete(self);
			subscription.remove();
		};
	}, [agentId, layout]);
	return <View ref={marker} collapsable={false} style={{ width: "100%", height: 0 }} />;
}

// The SDK has no hardware presence hook. Its Shortcut renders nothing without
// a physical keyboard. An unavailable shortcut or unknown layout stays disabled.
export function FocusAfterSend({agentId, pad}: {agentId:string; pad:boolean}) {
	const [hardware, setHardware] = useState(false);
	if (!pad || !Shortcut) return null;
	return <>
		<View pointerEvents="none" accessible={false} accessibilityElementsHidden
			style={{position:"absolute", left:0, top:0, opacity:0}} collapsable={false}
			onLayout={({nativeEvent:{layout}}) => setHardware(layout.width > 0 && layout.height > 0)}>
			<Shortcut action="quick" />
		</View>
		{hardware && <RestoreAfterSend agentId={agentId}/>}
	</>;
}

// iOS may keep a full-sized keyboard frame offscreen while only the
// shortcut strip is visible. Measure the part actually inside the screen.
function softwareKeyboard(frame?: {height:number; screenY:number}) {
	if (!frame || frame.height <= 100) return false;
	return !Number.isFinite(frame.screenY) || Dimensions.get("screen").height - frame.screenY > 100;
}

function RestoreAfterSend({agentId}: {agentId:string}) {
	const [composer] = useComposers({agentId});
	const [active] = useComposers({focused:true});
	const observe = useRef(sentFocus());
	const current = !!composer && active === composer;
	const text = !!composer?.prompt.trim();
	const latest = useRef(composer);
	const priorDraft = useRef(composer);
	if (text) priorDraft.current = composer;
	latest.current = composer;
	const blockedUntil = useRef(0);
	useEffect(() => {
		// Only a keyboard observed onscreen can veto a subsequent dismissal.
		// A hide or frame-change event by itself is not evidence of software input.
		let shown = softwareKeyboard(Keyboard.metrics?.());
		const listeners = [
			Keyboard.addListener("keyboardDidShow", event => {
				shown = softwareKeyboard(event.endCoordinates);
				if (shown) blockedUntil.current = Date.now() + 1800;
			}),
			Keyboard.addListener("keyboardWillHide", () => {
				if (shown) blockedUntil.current = Date.now() + 1800;
				shown = false;
			}),
		];
		return () => listeners.forEach(listener => listener.remove());
	}, []);
	// Cancel on navigation or new input. Native focus may reject during a transition.
	const cancel = useRef<(() => void) | null>(null);
	useEffect(() => {
		const subscription = AppState.addEventListener("change", state => {
			if (state !== "active") cancel.current?.();
		});
		return () => { subscription.remove(); cancel.current?.(); };
	}, [current, text, agentId]);
	useEffect(() => {
		const allowed = () => Date.now() >= blockedUntil.current && !softwareKeyboard(Keyboard.metrics?.());
		const erased = !!priorDraft.current && erasedDrafts.has(priorDraft.current);
		priorDraft.current = composer;
		if (!observe.current(current, text, !erased && allowed())) {
			return;
		}
		let stopped = false;
		const started = Date.now();
		let timer: ReturnType<typeof setTimeout>;
		const restore = async (remaining: number) => {
			if (stopped || Date.now() - started > 950 || !allowed() ||
				AppState.currentState !== "active" || typing() || latest.current?.prompt !== "") {
				return;
			}
			try {
				await latest.current.focus();
			} catch {
				if (!stopped && remaining > 0) timer = setTimeout(() => void restore(remaining - 1), 180);
			}
		};
		timer = setTimeout(() => void restore(2), 220);
		cancel.current = () => { stopped = true; clearTimeout(timer); };
	}, [current, text, agentId]);
	return null;
}
