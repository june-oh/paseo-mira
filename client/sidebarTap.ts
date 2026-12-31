import type { GestureResponderEvent } from "react-native";

// Observe taps without claiming the drawer or the rows' native responder.
// The input toolbar cancels the candidate as touchEnd bubbles out of it.
export function sidebarTap(focused: () => { blur(): void } | null, defer: (run: () => void) => void) {
	let start: { x: number; y: number; time: number; input: { blur(): void } } | null = null;
	const cancel = () => { start = null; };
	function moved(e: GestureResponderEvent) {
		const { pageX, pageY } = e.nativeEvent;
		return !start || Math.max(Math.abs(pageX - start.x), Math.abs(pageY - start.y)) >= 10;
	}
	return {
		cancel,
		handlers: {
			onTouchStart({nativeEvent:e}: GestureResponderEvent) {
				const input = focused();
				start = input && e.touches.length === 1 ? { x:e.pageX, y:e.pageY, time:e.timestamp, input } : null;
			},
			onTouchMove(e: GestureResponderEvent) {
				if (e.nativeEvent.touches.length !== 1 || moved(e)) cancel();
			},
			onTouchCancel: cancel,
			onTouchEnd(e: GestureResponderEvent) {
				const tap = start;
				const valid = tap && !moved(e) && e.nativeEvent.timestamp - tap.time < 500;
				cancel();
				if (valid) defer(() => {
					// A press may have already focused another input.
					if (focused() === tap.input) tap.input.blur();
				});
			},
		},
	};
}
