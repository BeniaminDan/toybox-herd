import { test } from "node:test";
import assert from "node:assert/strict";
import { Pen } from "../public/src/pen.js";
import { seeded } from "../public/src/random.js";

const square = () =>
    new Pen(
        [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100],
        ],
        3,
        40,
        1,
    );

test("puts the gate in the middle of its side, facing out", () => {
    const pen = square();
    assert.deepEqual(pen.gate.mid, { x: 0, y: 50 });
    assert.deepEqual(pen.gate.normal, { x: -1, y: -0 });
    assert.equal(pen.walls.length, 5);
});

test("knows who it's for", () => {
    const pen = new Pen(
        [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100],
        ],
        3,
        40,
        1,
        "black",
    );
    assert.equal(pen.wants({ black: true }), true);
    assert.equal(pen.wants({ black: false }), false);
    assert.equal(square().wants({ black: true }), true);
});

test("an open gate leaves the doorway clear; a shut one blocks it", () => {
    const pen = square();
    const body = () => ({ x: 0, y: 50, vx: 0, vy: 0 });
    const open = body();
    pen.collide(open, 6);
    assert.deepEqual([open.x, open.y], [0, 50]);
    pen.open = 0;
    const shut = body();
    shut.x = -3;
    pen.collide(shut, 6);
    assert.ok(shut.x < -6);
});

test("random pens are convex, face the field and have room for the gate", () => {
    const rng = seeded(3);
    let made = 0;
    for (let i = 0; i < 60; i++) {
        const pen = Pen.random(rng, { x: 400, y: 300 }, 80, { x: 0, y: 300 }, 1, 50, "all");
        if (!pen) continue;
        made++;
        assert.ok(pen.contains(pen.centre.x, pen.centre.y));
        assert.ok(pen.gate.normal.x < 0, "gate faces the open field");
        assert.ok(pen.contains(pen.back.x, pen.back.y));
    }
    assert.ok(made > 40);
});

test("only shuts once the dog is away and every sheep is well inside", () => {
    const pen = square();
    const farDog = { x: -200, y: 50, pen: null };
    const deep = { x: 60, y: 50, pen };
    const onTheStep = { x: 5, y: 50, pen };
    assert.equal(pen.clearToShut([deep], farDog), true);
    assert.equal(pen.clearToShut([deep, onTheStep], farDog), false);
    assert.equal(pen.clearToShut([deep], { x: -10, y: 50, pen: null }), false);
});
