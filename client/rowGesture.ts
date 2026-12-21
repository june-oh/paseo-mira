// Observe touches without claiming the drawer or scroll view's responder.
export class RowGesture {
	private origin: { x: number; y: number } | null = null;
	private ready = false;
	canPress = true;

	start(x: number, y: number, fingers: number) {
		this.ready = false;
		this.canPress = fingers === 1;
		this.origin = this.canPress ? { x, y } : null;
	}

	move(x: number, y: number, fingers: number) {
		if (!this.origin) return;
		const dx = x - this.origin.x;
		const dy = Math.abs(y - this.origin.y);
		if (fingers !== 1) return this.cancel();
		if (Math.max(Math.abs(dx), dy) < 10) {
			this.ready = false;
			return;
		}
		this.canPress = false;
		if (dx <= 0 || dy * 2 > dx) return this.cancel();
		this.ready = dx >= 48;
	}

	cancel() {
		this.origin = null;
		this.canPress = this.ready = false;
	}

	hold() {
		if (!this.canPress) return false;
		this.cancel();
		return true;
	}

	finish() {
		const open = this.ready;
		this.origin = null;
		this.ready = false;
		return open;
	}
}
