// Observe touches without claiming the drawer or scroll view's responder.
export class RowGesture {
	static readonly limit = 3 * 44;
	static readonly workspaceLimit = 4 * 44;
	static readonly chatLimit = 5 * 44;
	readonly limit: number;
	constructor(limit = RowGesture.limit) { this.limit = limit; }
	private origin: { x: number; y: number } | null = null;
	distance = 0;
	canPress = true;

	start(x: number, y: number, fingers: number) {
		this.distance = 0;
		this.canPress = fingers === 1;
		this.origin = this.canPress ? { x, y } : null;
	}

	move(x: number, y: number, fingers: number) {
		if (!this.origin) return;
		const dx = x - this.origin.x;
		const dy = Math.abs(y - this.origin.y);
		if (fingers !== 1) return this.cancel();
		if (Math.max(Math.abs(dx), dy) < 10) {
			this.distance = 0;
			return;
		}
		this.canPress = false;
		if (dx <= 0 || dy * 2 > dx) return this.cancel();
		this.distance = Math.min(dx, this.limit);
	}

	cancel() {
		this.origin = null;
		this.canPress = false;
		this.distance = 0;
	}

	hold() {
		if (!this.canPress) return false;
		this.cancel();
		return true;
	}

	finish() {
		const open = this.distance >= 48;
		this.origin = null;
		this.distance = 0;
		return open;
	}
}
