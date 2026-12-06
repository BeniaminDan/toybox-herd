import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, todaysKey, todaysSeed } from "../public/src/random.js";

test("the same seed gives the same numbers", () => {
    const a = seeded(42);
    const b = seeded(42);
    for (let i = 0; i < 5; i++) assert.equal(a.next(), b.next());
});

test("numbers stay in range", () => {
    const rng = seeded(7);
    for (let i = 0; i < 200; i++) {
        const n = rng.int(3, 5);
        assert.ok(n >= 3 && n <= 5);
        const r = rng.range(-1, 1);
        assert.ok(r >= -1 && r < 1);
    }
});

test("everyone gets the same seed on the same day", () => {
    assert.equal(todaysSeed(new Date(2026, 11, 6)), 20261206);
});

test("the day's saved key follows the same calendar as the seed", () => {
    const day = new Date(2026, 11, 6, 23, 30);
    assert.equal(todaysKey(day), String(todaysSeed(day)));
});
