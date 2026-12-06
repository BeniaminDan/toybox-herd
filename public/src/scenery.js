import { TAU } from "./maths.js";
import { pushOut } from "./geometry.js";
import { circle, ellipse } from "./canvas.js";

// A bush or a rock standing in the field: a solid circle sheep walk round.
export class Obstacle {
    constructor(x, y, radius, kind) {
        this.x = x;
        this.y = y;
        this.r = radius;
        this.kind = kind; // "bush" or "rock"
        this.seed = Math.random() * TAU;
    }

    collide(body, radius) {
        pushOut(body, this.x, this.y, radius + this.r * 0.9);
    }

    paintShadow(g, S) {
        g.save();
        g.filter = `blur(${4 * S}px)`;
        ellipse(g, this.x + 5 * S, this.y + 7 * S, this.r * 1.02, this.r * 0.92, 0, "rgba(10,24,14,0.35)");
        g.restore();
    }

    paint(g, S) {
        if (this.kind === "rock") {
            const { x, y, r } = this;
            ellipse(g, x, y, r, r * 0.86, 0.4, "#6f6d66");
            ellipse(g, x - r * 0.18, y - r * 0.2, r * 0.7, r * 0.55, 0.4, "#9a978c");
            ellipse(g, x - r * 0.35, y - r * 0.38, r * 0.28, r * 0.16, 0.4, "rgba(255,255,245,0.25)");
            return;
        }
        // A round bush: dark leafy clumps underneath, lighter ones on top, a few berries.
        for (const [colour, grow, lift, count] of [
            ["#1f3d27", 1, 0, 9],
            ["#2f5d37", 0.72, -2, 7],
            ["#4f854a", 0.4, -4, 5],
        ]) {
            for (let k = 0; k < count; k++) {
                const a = this.seed + (k / count) * TAU;
                const d = this.r * grow * 0.55;
                circle(g, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d + lift * S, this.r * grow * 0.55, colour);
            }
        }
        for (let k = 0; k < 5; k++) {
            const a = this.seed * 3 + k * 2.4;
            const d = this.r * 0.5 * ((k % 3) / 3 + 0.3);
            circle(g, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, 1.6 * S, "#b4436c");
        }
    }
}

// A rabbit hole: a dark opening with a little heap of dug-out earth.
export class Burrow {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    paint(g, S) {
        ellipse(g, this.x + 4 * S, this.y + 3 * S, 9 * S, 6 * S, 0.3, "rgba(120,92,58,0.7)");
        ellipse(g, this.x, this.y, 5.5 * S, 4 * S, 0, "#1d140c");
    }
}
