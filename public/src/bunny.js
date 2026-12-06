import { TAU, turnTowards } from "./maths.js";
import { ellipse, circle } from "./canvas.js";

const WAIT = [18, 40]; // seconds between visits
const VISIT = 14; // seconds out before heading home
const WARY = 110; // px at which it bolts from the dog
const CAUGHT = 14; // px the dog has to get within

// A rabbit that pops out of a burrow now and then. Fast, and it zigzags.
export class Bunny {
    constructor() {
        this.out = false;
        this.wait = WAIT[0] * 0.5 + Math.random() * 10;
        this.x = 0;
        this.y = 0;
        this.vx = 0; // it never builds up speed, but collisions read these
        this.vy = 0;
        this.angle = 0;
        this.time = 0;
        this.seed = 0;
        this.hop = 0;
    }

    // Returns "caught" on the frame the dog gets it.
    update(world, dt) {
        const { S, field, dog } = world;
        if (!field.burrows.length) return null;
        if (!this.out) {
            this.wait -= dt;
            if (this.wait < 0) this.appear(field);
            return null;
        }
        this.time += dt;
        const fromDog = Math.hypot(this.x - dog.x, this.y - dog.y);
        if (dog.seen && !dog.lying && fromDog < CAUGHT * S + dog.radius(S)) {
            this.hide();
            return "caught";
        }
        const away = (spot) => Math.hypot(spot.x - this.x, spot.y - this.y);
        const home = field.burrows.reduce((nearest, burrow) => (away(burrow) < away(nearest) ? burrow : nearest));
        let want = this.angle;
        let pace = 0; // px/s
        if (dog.seen && fromDog < WARY * S) {
            // Bolt, with a jink now and then.
            want = Math.atan2(this.y - dog.y, this.x - dog.x) + Math.sin(this.time * 7) * 0.6;
            pace = 175;
        } else if (this.time > VISIT) {
            want = Math.atan2(home.y - this.y, home.x - this.x);
            pace = 70;
            if (away(home) < 6 * S) this.hide();
        } else if (Math.sin(this.time * 2.3 + this.seed) > 0.4) {
            // Little hops between nibbles.
            want = this.angle + Math.sin(this.time + this.seed) * 0.8;
            pace = 34;
        }
        this.angle += turnTowards(this.angle, want) * Math.min(1, dt * 8);
        this.x += Math.cos(this.angle) * pace * S * dt;
        this.y += Math.sin(this.angle) * pace * S * dt;
        field.collide(this, 5 * S);
        this.hop += dt * (pace ? 3 + pace / 25 : 0);
        return null;
    }

    appear(field) {
        const burrow = field.burrows[Math.floor(Math.random() * field.burrows.length)];
        Object.assign(this, {
            out: true,
            x: burrow.x,
            y: burrow.y,
            time: 0,
            angle: Math.random() * TAU,
            seed: Math.random() * TAU,
        });
    }

    hide() {
        this.out = false;
        this.wait = WAIT[0] + Math.random() * (WAIT[1] - WAIT[0]);
    }

    draw(ctx, S) {
        if (!this.out) return;
        const k = S * 0.95;
        const lift = Math.abs(Math.sin(this.hop)) * 3 * k;
        ctx.save();
        ctx.translate(this.x, this.y);
        ellipse(ctx, 2 * k, 3 * k, 6 * k, 4 * k, this.angle, "rgba(10,20,14,0.28)");
        ctx.translate(0, -lift);
        ctx.rotate(this.angle);
        ellipse(ctx, -1 * k, 0, 6 * k, 4.2 * k, 0, "#9c8366");
        ellipse(ctx, 4.5 * k, 0, 3.2 * k, 2.8 * k, 0, "#a88f71");
        ellipse(ctx, 2 * k, -2 * k, 4 * k, 1.1 * k, -0.35, "#8c7358");
        ellipse(ctx, 2 * k, 2 * k, 4 * k, 1.1 * k, 0.35, "#8c7358");
        circle(ctx, -6.5 * k, 0, 2 * k, "#f4efe6");
        ctx.restore();
    }
}
