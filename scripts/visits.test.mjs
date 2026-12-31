import test from "node:test";
import assert from "node:assert/strict";
import { visitTracker, previousId } from "../client/visits.ts";

test("first load, transient empty focus and remount do not write", () => {
	const visit = visitTracker();
	assert.equal(visit("host", "a"), null);
	assert.equal(visit("host", ""), null);
	assert.equal(visit("host", "a"), null);
	assert.equal(visit("other", "b"), null);
	assert.deepEqual(visit("host", "b"), { from: "a", to: "b" });
});

test("switching swaps the destination and a third chat replaces it", () => {
	const visit = visitTracker();
	visit("host", "a");
	const pair = visit("host", "b");
	assert.equal(previousId(pair, "b"), "a");
	assert.equal(previousId(pair, "a"), "b");
	assert.equal(previousId(pair, "c"), "a");
	assert.equal(previousId(visit("host", "a"), "a"), "b");
	assert.equal(previousId(visit("host", "c"), "c"), "a");
});

test("empty and self references have no destination", () => {
	assert.equal(previousId(null, "a"), "");
	assert.equal(previousId({from:"a", to:"a"}, "a"), "");
	assert.equal(previousId({from:"a", to:"b"}, ""), "");
});
