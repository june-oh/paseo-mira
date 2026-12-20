import test from "node:test";
import assert from "node:assert/strict";
import { phoneScroll } from "../client/phoneScroll.ts";

function setup(t, initial = "brand-sidebar") {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	let current = initial;
	const calls = [];
	const listeners = new Set();
	async function select(id) {
		current = id;
		calls.push(id);
		for (const fn of listeners) fn();
	}
	const phone = phoneScroll({
		select, selectDefault: () => select("default"),
		isActive: id => id === current,
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
	});
	t.after(phone.dispose);
	return { phone, calls, select, tick: async () => { t.mock.timers.tick(700); await Promise.resolve(); } };
}

test("only expanded plugins with a clipped Mira viewport use the phone list", async t => {
	const {phone, calls, tick} = setup(t);
	phone.measure(390, 0);
	await tick();
	phone.measure(390, 400);
	const hide = phone.mountHeader();
	await tick();
	assert.deepEqual(calls, []);
	phone.measure(390, 0);
	await tick();
	assert.equal(phone.preference.isActive("brand-sidebar"), true);
	hide();
	phone.measure(0, 0);
	const close = phone.mountHeader();
	await tick();
	assert.deepEqual(calls, ["default"]);
	close();
	await tick();
	assert.deepEqual(calls, ["default", "brand-sidebar"]);
});

test("do not take over default or another plugin", async t => {
	const {phone, calls, tick, select} = setup(t, "default");
	const close = phone.mountHeader();
	phone.measure(390, 20);
	await tick();
	assert.deepEqual(calls, []);
	await select("brand-sidebar");
	phone.measure(390, 15);
	await tick();
	close();
	await select("other");
	await tick();
	assert.deepEqual(calls, ["brand-sidebar", "default", "other"]);
});

test("quick collapse, manual opt-out and teardown cancel pending swaps", async t => {
	const {phone, calls, tick} = setup(t);
	phone.measure(390, 10);
	phone.mountHeader()();
	await tick();
	assert.deepEqual(calls, []);
	const close = phone.mountHeader();
	await tick();
	await phone.preference.selectDefault();
	close();
	await tick();
	assert.equal(phone.preference.isActive("brand-sidebar"), false);
	await phone.preference.select("brand-sidebar");
	phone.mountHeader();
	phone.dispose();
	await tick();
	assert.equal(calls.at(-1), "brand-sidebar");
});
