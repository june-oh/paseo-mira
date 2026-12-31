// Observe touches without claiming the drawer or scroll view's responder.
export class RowGesture {
	// Pinned workspaces can show a third action.
	static readonly button = 64;
	static readonly limit = 2 * RowGesture.button;
	private origin: { x: number; y: number } | null = null;
	distance = 0;
	canPress = true;
	private travel = 0;

	start(x: number, y: number, fingers: number) {
		this.distance = this.travel = 0;
		this.canPress = fingers === 1;
		this.origin = this.canPress ? { x, y } : null;
	}

	move(x: number, y: number, fingers: number, limit = RowGesture.limit) {
		if (!this.origin) return;
		const dx = x - this.origin.x;
		const dy = Math.abs(y - this.origin.y);
		if (fingers !== 1) return this.cancel();
		if (Math.max(Math.abs(dx), dy) < 10) {
			this.distance = this.travel = 0;
			return;
		}
		this.canPress = false;
		if (dx <= 0 || dy * 2 > dx) return this.cancel();
		this.travel = dx;
		this.distance = Math.min(dx, limit);
	}

	cancel() {
		this.origin = null;
		this.canPress = false;
		this.distance = this.travel = 0;
	}

	hold() {
		if (!this.canPress) return false;
		this.cancel();
		return true;
	}

	canArchive(width: number) {
		// Require a deliberate long drag AND a release near the right edge.
		return this.origin !== null && width > 0 && this.travel > width / 2
			&& this.origin.x + this.travel >= width * 0.9;
	}

	finish() {
		const open = this.distance >= 48;
		this.origin = null;
		this.distance = this.travel = 0;
		return open;
	}
}
