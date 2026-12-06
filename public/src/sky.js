import { approach } from "./maths.js";
import { glow } from "./canvas.js";

// The light changes field by field, from morning to night and round again.
const TIMES = [
    { name: "morning", tint: [255, 214, 170, 0.07], shade: 0, lamp: 0 },
    { name: "midday", tint: [255, 255, 255, 0], shade: 0, lamp: 0 },
    { name: "afternoon", tint: [255, 168, 80, 0.13], shade: 0.05, lamp: 0 },
    { name: "evening", tint: [96, 60, 120, 0.3], shade: 0.22, lamp: 0.75 },
    { name: "night", tint: [14, 24, 62, 0.46], shade: 0.36, lamp: 1 },
];
const CLOUDS = 3;
const FIREFLIES = 16;
const FADE = 1.5; // how quickly the light moves to the next time of day

// Positions here are fractions of the field's width and height.
export class Sky {
    constructor() {
        this.now = { ...TIMES[0], tint: [...TIMES[0].tint] };
        this.time = TIMES[0];
        this.clouds = Array.from({ length: CLOUDS }, () => ({
            x: Math.random(),
            y: Math.random(),
            size: 0.18 + Math.random() * 0.14,
        }));
        this.fireflies = Array.from({ length: FIREFLIES }, () => ({
            x: Math.random(),
            y: Math.random(),
            seed: Math.random() * 10,
        }));
    }

    setField(number, daily) {
        this.time = daily ? TIMES[1] : TIMES[(number - 1) % TIMES.length];
    }

    get night() {
        return this.time.name === "night";
    }

    update(dt) {
        // Fades to the new light rather than jumping.
        const { now, time } = this;
        now.tint = now.tint.map((value, i) => approach(value, time.tint[i], FADE, dt));
        now.shade = approach(now.shade, time.shade, FADE, dt);
        now.lamp = approach(now.lamp, time.lamp, FADE, dt);
        for (const cloud of this.clouds) {
            cloud.x += dt * 0.006;
            if (cloud.x > 1.4) Object.assign(cloud, { x: -0.4, y: Math.random() });
        }
    }

    // Shadows of passing clouds, only by day.
    drawClouds(ctx, W, H) {
        const day = 1 - Math.min(1, this.now.shade * 3);
        if (day <= 0.02) return;
        for (const cloud of this.clouds) {
            glow(ctx, cloud.x * W, cloud.y * H, cloud.size * Math.max(W, H), "10,24,14", 0.13 * day);
        }
    }

    // The tint of the hour over everything, darker corners as it gets late, and fireflies.
    drawLight(ctx, W, H, clock) {
        const [r, g, b, a] = this.now.tint;
        if (a > 0.005) {
            ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a})`;
            ctx.fillRect(0, 0, W, H);
        }
        // Darker towards the corners as the light goes.
        if (this.now.shade > 0.01) {
            const edge = ctx.createRadialGradient(
                W / 2,
                H / 2,
                Math.min(W, H) * 0.3,
                W / 2,
                H / 2,
                Math.hypot(W, H) * 0.6,
            );
            edge.addColorStop(0, "rgba(5,8,20,0)");
            edge.addColorStop(1, `rgba(5,8,20,${this.now.shade})`);
            ctx.fillStyle = edge;
            ctx.fillRect(0, 0, W, H);
        }
        const dark = Math.max(0, this.now.lamp - 0.5) * 2;
        if (dark > 0.02) this.drawFireflies(ctx, W, H, clock, dark);
    }

    drawFireflies(ctx, W, H, clock, dark) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const fly of this.fireflies) {
            const x = (fly.x + Math.sin(clock * 0.3 + fly.seed) * 0.03) * W;
            const y = (fly.y + Math.cos(clock * 0.23 + fly.seed) * 0.03) * H;
            const blink = Math.max(0, Math.sin(clock * 1.7 + fly.seed * 3));
            glow(ctx, x, y, 7, "220,255,140", 0.7 * blink * dark);
        }
        ctx.restore();
    }

    get lamp() {
        return this.now.lamp;
    }
}
