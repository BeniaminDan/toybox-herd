import { TAU } from "./maths.js";

export const RATIO = Math.min(2, globalThis.devicePixelRatio || 1);

// A canvas off the page for things painted once, at the same sharpness as the toy.
export function offscreen(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * RATIO));
    canvas.height = Math.max(1, Math.round(height * RATIO));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
    return { canvas, ctx };
}

export function glow(ctx, x, y, radius, rgb, alpha) {
    if (radius <= 0) return;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, radius);
    fade.addColorStop(0, `rgba(${rgb},${alpha})`);
    fade.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
}

export function circle(ctx, x, y, radius, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
}

export function ellipse(ctx, x, y, rx, ry, angle, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fill();
}
