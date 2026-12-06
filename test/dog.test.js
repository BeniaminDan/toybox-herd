import { test } from "node:test";
import assert from "node:assert/strict";
import { Dog } from "../public/src/dog.js";
import { turnTowards } from "../public/src/maths.js";

const world = { S: 1, won: false, sheep: [], field: { collide() {}, penAt: () => null } };

function run(dog, pointerAt, seconds) {
    for (let i = 0; i < seconds * 60; i++) dog.update(world, { inside: true, ...pointerAt(i / 60) }, 1 / 60);
}

test("has a top speed however far away the pointer is", () => {
    const dog = new Dog();
    let fastest = 0;
    run(dog, (t) => ({ x: t < 0.05 ? 0 : 5000, y: 0 }), 1);
    for (let i = 0; i < 60; i++) {
        dog.update(world, { inside: true, x: 5000, y: 0 }, 1 / 60);
        fastest = Math.max(fastest, dog.speed);
    }
    assert.ok(fastest <= 420.01);
});

test("stops where the pointer stops, still facing the way he ran", () => {
    const dog = new Dog();
    run(dog, (t) => ({ x: 100 + Math.min(t, 1) * 400, y: 300 }), 3);
    assert.ok(Math.abs(dog.x - 500) < 1);
    assert.ok(Math.cos(dog.angle) > 0.99);
});

test("turns the short way round", () => {
    assert.ok(Math.abs(turnTowards(0, Math.PI / 2) - Math.PI / 2) < 1e-9);
    assert.ok(Math.abs(turnTowards(3, -3) - (2 * Math.PI - 6)) < 1e-9);
    assert.ok(Math.abs(turnTowards(20 * Math.PI, 0.1) - 0.1) < 1e-9);
});
