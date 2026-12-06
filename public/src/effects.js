import { TAU } from "./maths.js";
import { circle } from "./canvas.js";

// Short-lived bits drawn over the field: dust, sparkles, hearts, bark rings, gusts.
// Each kind lives for `life` seconds. "under" bits sit beneath the animals; the rest go on top.
const KINDS = {
    dust: { life: 0.7, under: true },
    spark: { life: 0.8 },
    heart: { life: 1.6 },
    bark: { life: 0.6 },
    streak: { life: 1.1 },
    puff: { life: 0.6 },
    note: { life: 1.2 },
};

export class Effects {
    constructor(S = 1) {
        this.S = S;
        this.bits = [];
        this.shake = 0;
        this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    // `extra` can carry what a kind needs, like a streak's angle, or a negative age to start late.
    add(kind, x, y, extra = {}) {
        if (this.calm && (kind === "dust" || kind === "streak")) return;
        this.bits.push({ kind, x, y, age: 0, life: KINDS[kind].life, seed: Math.random() * TAU, ...extra });
    }

    // Rings that leave the dog's mouth and follow him as he runs.
    bark(dog) {
        this.add("bark", dog.x, dog.y, { from: dog });
        if (!this.calm) this.shake = 1;
    }

    update(dt) {
        for (const bit of this.bits) bit.age += dt;
        this.bits = this.bits.filter((bit) => bit.age < bit.life);
        this.shake = Math.max(0, this.shake - dt * 7);
    }

    // A small jolt for the whole scene after a bark.
    offset() {
        const k = this.shake * 3 * this.S;
        return k ? [(Math.random() - 0.5) * k, (Math.random() - 0.5) * k] : [0, 0];
    }

    draw(ctx, { under }) {
        const { S } = this;
        for (const bit of this.bits) {
            if (bit.age < 0 || Boolean(KINDS[bit.kind].under) !== under) continue;
            const t = bit.age / bit.life; // 0 when it appears, 1 as it goes
            switch (bit.kind) {
                case "dust":
                    circle(ctx, bit.x, bit.y, (2 + t * 6) * S, `rgba(214,200,160,${(1 - t) * 0.35})`);
                    break;
                case "spark":
                    ctx.fillStyle = `rgba(242,193,78,${1 - t})`;
                    star(ctx, bit.x, bit.y - t * 16 * S, (3 + (1 - t) * 3) * S);
                    break;
                case "heart":
                    ctx.fillStyle = `rgba(247,129,84,${Math.min(1, (1 - t) * 2)})`;
                    heart(ctx, bit.x + Math.sin(bit.age * 5 + bit.seed) * 4 * S, bit.y - t * 40 * S, (4 + t * 2) * S);
                    break;
                case "bark":
                    arcs(ctx, bit, t, S);
                    break;
                case "streak":
                    streak(ctx, bit, t, S);
                    break;
                case "puff":
                    puff(ctx, bit, t, S);
                    break;
                case "note":
                    ctx.fillStyle = `rgba(244,239,230,${(1 - t) * 0.9})`;
                    note(ctx, bit.x + Math.sin(bit.age * 4 + bit.seed) * 5 * S, bit.y - t * 30 * S, 4 * S);
                    break;
            }
        }
    }
}

function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const d = i % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
}

function heart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.35);
    ctx.bezierCurveTo(x - size, y - size * 0.35, x - size * 0.45, y - size, x, y - size * 0.45);
    ctx.bezierCurveTo(x + size * 0.45, y - size, x + size, y - size * 0.35, x, y + size * 0.35);
    ctx.fill();
}

// A bark spreads out as two soft arcs in front of the dog.
function arcs(ctx, bit, t, S) {
    ctx.strokeStyle = `rgba(244,239,230,${(1 - t) * 0.55})`;
    ctx.lineWidth = 2 * S;
    ctx.lineCap = "round";
    for (const lag of [0, 0.25]) {
        if (t < lag) continue;
        ctx.beginPath();
        ctx.arc(bit.from.x, bit.from.y, (14 + (t - lag) * 60) * S, bit.from.angle - 0.7, bit.from.angle + 0.7);
        ctx.stroke();
    }
}

// A ring of dust as the rabbit vanishes.
function puff(ctx, bit, t, S) {
    for (let k = 0; k < 6; k++) {
        const angle = bit.seed + (k / 6) * TAU;
        const out = t * 14 * S;
        circle(
            ctx,
            bit.x + Math.cos(angle) * out,
            bit.y + Math.sin(angle) * out,
            (3 - t * 2) * S,
            `rgba(214,200,160,${1 - t})`,
        );
    }
}

// A thin pale line racing across the grass with the wind.
function streak(ctx, bit, t, S) {
    const x = bit.x + Math.cos(bit.angle) * t * 260 * S;
    const y = bit.y + Math.sin(bit.angle) * t * 260 * S;
    ctx.strokeStyle = `rgba(230,240,220,${Math.sin(t * Math.PI) * 0.35})`;
    ctx.lineWidth = 1.2 * S;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(bit.angle) * 40 * S, y - Math.sin(bit.angle) * 40 * S);
    ctx.stroke();
}

// A tiny musical note, for the whistle.
function note(ctx, x, y, size) {
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.6, size * 0.45, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillRect(x + size * 0.45, y - size * 1.8, size * 0.18, size * 1.8);
}
