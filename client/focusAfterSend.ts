// Explicit clearing through Mira is never a send, even while a turn is running.
export const erasedDrafts = new WeakSet<object>();

// Only mounted with a hardware keyboard. The host can publish running late,
// or keep it unchanged when a message is queued. Observe the draft edge instead.
export function sentFocus() {
	let armed = false;
	return (current: boolean, text: boolean, allowed: boolean) => {
		const restore = armed && current && !text && allowed;
		armed = current && text;
		return restore;
	};
}
