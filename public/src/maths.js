export const TAU = Math.PI * 2;

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const lerp = (from, to, t) => from + (to - from) * t;

// The shortest turn from one angle to another, between -PI and PI.
export const turnTowards = (from, to) => ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;

// True about `perSecond` times a second, for a frame that lasted `dt`.
export const chance = (perSecond, dt) => Math.random() < perSecond * dt;

// Eases `value` towards `target` at a rate that doesn't depend on the frame rate.
export const approach = (value, target, rate, dt) => lerp(value, target, 1 - Math.exp(-rate * dt));
