import { test } from "node:test";
import assert from "node:assert/strict";
import { closestOnSegment, convexHull, insidePolygon, pushOut } from "../public/src/geometry.js";

test("finds the closest point on a fence rail", () => {
    assert.deepEqual(closestOnSegment(5, 5, [0, 0, 10, 0]), { x: 5, y: 0 });
    assert.deepEqual(closestOnSegment(-4, 3, [0, 0, 10, 0]), { x: 0, y: 0 });
});

test("pushes a body out to the right distance and stops it moving in", () => {
    const body = { x: 3, y: 0, vx: -10, vy: 2 };
    assert.equal(pushOut(body, 0, 0, 5), true);
    assert.equal(body.x, 5);
    assert.equal(body.vx, 0);
    assert.equal(body.vy, 2);
    assert.equal(pushOut(body, 0, 0, 5), false);
});

test("tells inside from outside a polygon", () => {
    const square = [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
    ];
    assert.equal(insidePolygon(5, 5, square), true);
    assert.equal(insidePolygon(15, 5, square), false);
});

test("drops points that make a shape dent inwards", () => {
    const hull = convexHull([
        [0, 0],
        [10, 0],
        [5, 2],
        [10, 10],
        [0, 10],
    ]);
    assert.equal(hull.length, 4);
});
