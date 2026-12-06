import { TAU } from "./maths.js";
import { ellipse } from "./canvas.js";

const SPOOK = 90; // px at which they take off
const AWAY = [15, 30]; // seconds before a new lot lands

// A few small birds pecking in the grass. They take off when the dog comes near.
export class Birds {
    constructor() {
        this.flock = [];
        this.wait = 4;
    }

    update(world, dt) {
        const { S, field, dog } = world;
        if (!this.flock.length) {
            this.wait -= dt;
            if (this.wait < 0) this.land(field, S);
            return;
        }
        for (const bird of this.flock) {
            if (!bird.flying && dog.seen && Math.hypot(bird.x - dog.x, bird.y - dog.y) < SPOOK * S) this.scatter(dog);
            if (bird.flying) {
                bird.x += bird.vx * dt;
                bird.y += bird.vy * dt;
                bird.vy -= 20 * S * dt;
                bird.flap += dt * 22;
            } else {
                bird.peck -= dt;
                if (bird.peck < 0) {
                    bird.peck = 0.3 + Math.random() * 1.2;
                    bird.angle += (Math.random() - 0.5) * 2;
                    bird.x += Math.cos(bird.angle) * 3 * S;
                    bird.y += Math.sin(bird.angle) * 3 * S;
                }
            }
        }
        const gone = (b) => b.x < -40 || b.y < -40 || b.x > field.width + 40 || b.y > field.height + 40;
        if (this.flock.every(gone)) {
            this.flock = [];
            this.wait = AWAY[0] + Math.random() * (AWAY[1] - AWAY[0]);
        }
    }

    // A new lot lands together somewhere open.
    land(field, S) {
        const { left, right, top, bottom } = field.pasture;
        for (let tries = 0; tries < 30; tries++) {
            const x = left + Math.random() * (right - left);
            const y = top + Math.random() * (bottom - top);
            if (!field.clearOfPens(x, y, 30 * S) || !field.clearOfObstacles(x, y, 20 * S)) continue;
            this.flock = Array.from({ length: 4 + Math.floor(Math.random() * 4) }, () => ({
                x: x + (Math.random() - 0.5) * 50 * S,
                y: y + (Math.random() - 0.5) * 34 * S,
                vx: 0,
                vy: 0,
                angle: Math.random() * TAU,
                peck: Math.random(),
                flying: false,
                flap: 0,
            }));
            return;
        }
    }

    // Everyone up at once, away from whatever spooked them.
    scatter(from) {
        for (const bird of this.flock) {
            if (bird.flying) continue;
            const a = Math.atan2(bird.y - from.y, bird.x - from.x) + (Math.random() - 0.5) * 0.9;
            const pace = 160 + Math.random() * 80;
            Object.assign(bird, { flying: true, vx: Math.cos(a) * pace, vy: Math.sin(a) * pace, angle: a });
        }
    }

    draw(ctx, S) {
        for (const bird of this.flock) {
            ctx.save();
            ctx.translate(bird.x, bird.y);
            ctx.rotate(bird.angle);
            if (bird.flying) {
                const wing = Math.sin(bird.flap) * 4 * S;
                ctx.strokeStyle = "#2b2420";
                ctx.lineWidth = 1.6 * S;
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.moveTo(-2 * S, -wing - 2 * S);
                ctx.lineTo(S, 0);
                ctx.lineTo(-2 * S, wing + 2 * S);
                ctx.stroke();
            } else {
                ellipse(ctx, 0.6 * S, 1.2 * S, 3 * S, 1.8 * S, 0, "rgba(10,20,14,0.25)");
                ellipse(ctx, 0, 0, 3 * S, 1.9 * S, 0, "#4a3b30");
                ellipse(ctx, 2.6 * S, 0, 1.3 * S, 1.2 * S, 0, "#2b2420");
            }
            ctx.restore();
        }
    }
}
