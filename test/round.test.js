import { test } from "node:test";
import assert from "node:assert/strict";
import { Round } from "../public/src/round.js";

test("the clock only runs between the first move and the end", () => {
    const round = new Round();
    round.tick(1);
    assert.equal(round.time, 0);
    round.running = true;
    round.tick(2);
    round.done = true;
    round.tick(3);
    assert.equal(round.time, 2);
    assert.equal(round.sinceDone, 3);
});

test("remembers the first sheep in", () => {
    const round = new Round();
    const a = {};
    const b = {};
    assert.equal(round.enter(a, false), true);
    assert.equal(round.enter(b, true), false);
    assert.equal(round.firstIn, a);
    assert.equal(round.lastInDuringGust, true);
});

test("a lamb and its mum count as together only when they go in close in time", () => {
    const mum = {};
    const lamb = { mum };
    const round = new Round();
    round.running = true;
    round.enter(mum, false);
    assert.equal(round.together(lamb), false);
    round.tick(2);
    round.enter(lamb, false);
    assert.equal(round.together(lamb), true);

    const slow = new Round();
    slow.running = true;
    slow.enter(mum, false);
    slow.tick(5);
    slow.enter(lamb, false);
    assert.equal(slow.together(lamb), false);
    assert.equal(slow.together(null), false);
});
