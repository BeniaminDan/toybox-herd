import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGES } from "../public/src/badges.js";
import { ICONS } from "../public/src/icons.js";
import { rosette, TIERS } from "../public/src/rosette.js";

test("every badge has a picture and a known tier", () => {
    for (const badge of BADGES) {
        assert.ok(ICONS[badge.id], `${badge.id} has a picture`);
        assert.ok(TIERS[badge.tier], `${badge.id} has a tier`);
    }
});

test("rosettes use no style attributes, so a strict page policy allows them", () => {
    for (const badge of BADGES) {
        for (const earned of [true, false]) assert.doesNotMatch(rosette(badge, earned), /style=/);
    }
});
