import { test } from "node:test";
import assert from "node:assert/strict";
import { Badges, BADGES } from "../public/src/badges.js";
import { Saved } from "../public/src/saved.js";

const memory = () => {
    const data = new Map();
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test("a badge is only awarded once", () => {
    const badges = new Badges(new Saved(memory()));
    const results = { stars: 3, flock: 24, time: 40, barks: 0, bolted: false, streak: 1 };
    const first = badges.check("done", results).map((b) => b.id);
    assert.deepEqual(first, ["first", "stars", "quick", "quiet", "gentle"]);
    assert.deepEqual(badges.check("done", results), []);
    assert.equal(badges.earned, 5);
});

test("badges for things that happen are awarded on the spot", () => {
    const badges = new Badges(new Saved(memory()));
    assert.deepEqual(
        badges.check("bunny").map((b) => b.id),
        ["bunny"],
    );
    assert.equal(badges.list().length, BADGES.length);
});

test("best times only improve, and broken storage doesn't break the toy", () => {
    const saved = new Saved(memory());
    assert.equal(saved.offerBest("fields-24", 50), true);
    assert.equal(saved.offerBest("fields-24", 60), false);
    assert.equal(saved.best("fields-24"), 50);
    const broken = new Saved({
        getItem: () => {
            throw new Error("no");
        },
        setItem: () => {
            throw new Error("no");
        },
    });
    assert.equal(broken.addBadge("first"), true);
});
