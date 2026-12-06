import { approach, turnTowards } from "./maths.js";
import { ellipse, circle } from "./canvas.js";

const SIZE = 9; // px, the dog's body for bumping into things
const STALK_RANGE = 150; // px from the nearest sheep within which he creeps
const CREEP = 80; // px/s; slower than this near sheep, he's stalking
const TOP_SPEED = 420; // px/s; fast enough to run round a stampede, never a blur
const AUTO_BARK = 360; // px/s of dashing at the flock that can get a bark out of him
const FOLLOW = 9; // how eagerly he closes the gap to the pointer
const SPEED_UP = 7; // how quickly he gets going
const SLOW_DOWN = 18; // how quickly he brakes, so he stops where the pointer stops
const TURN = 12; // how quickly he swings round to face where he's going
const FACING = 30; // px/s below which he keeps facing the way he was going

// The sheepdog. He trots after the pointer, crouches when he stalks, lies down when whistled.
export class Dog {
    constructor() {
        this.x = -100;
        this.y = -100;
        this.vx = 0;
        this.vy = 0;
        this.angle = 0;
        this.speed = 0;
        this.seen = false;
        this.lying = false;
        this.pen = null;
        this.stalk = 0; // 0 standing, 1 low and creeping
        this.rest = 0; // 0 standing, 1 lying flat
        this.wag = 0;
        this.idle = 0;
        this.sinceBark = 9;
    }

    radius(S) {
        return SIZE * S;
    }

    // Moves him for this frame. Returns true when he barks of his own accord.
    update(world, pointer, dt) {
        const { S } = world;
        if (pointer.inside && !this.lying) {
            if (!this.seen) Object.assign(this, { x: pointer.x, y: pointer.y });
            this.seen = true;
            this.chase(pointer, S, dt);
        } else {
            this.vx *= Math.exp(-dt * 10);
            this.vy *= Math.exp(-dt * 10);
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        world.field.collide(this, this.radius(S));
        this.pen = world.field.penAt(this.x, this.y);

        this.speed = Math.hypot(this.vx, this.vy);
        this.face(S, dt);
        const near = world.sheep.some((sheep) => Math.hypot(sheep.x - this.x, sheep.y - this.y) < STALK_RANGE * S);
        this.stalk = approach(this.stalk, near && this.speed < CREEP * S && !world.won ? 1 : 0, 6, dt);
        this.rest = approach(this.rest, this.lying ? 1 : 0, 8, dt);
        this.idle = this.speed < 10 ? this.idle + dt : 0;
        this.wag += dt * (world.won ? 22 : 6 + Math.min(14, this.speed / 20));
        this.sinceBark += dt;
        // A dash at the flock sometimes gets a bark out of him.
        return near && this.speed > AUTO_BARK * S && this.sinceBark > 2.5 && Math.random() < dt * 3;
    }

    // Runs towards the pointer, up to his top speed. He brakes harder than he speeds up,
    // so when the pointer stops he pulls up on it instead of running past and turning back.
    chase(pointer, S, dt) {
        const dx = pointer.x - this.x;
        const dy = pointer.y - this.y;
        const gap = Math.hypot(dx, dy);
        if (gap < 0.5) {
            this.vx = 0;
            this.vy = 0;
            return;
        }
        const wanted = Math.min(gap * FOLLOW, TOP_SPEED * S) / gap;
        const tx = dx * wanted;
        const ty = dy * wanted;
        const braking = tx * this.vx + ty * this.vy < this.vx ** 2 + this.vy ** 2;
        const rate = braking ? SLOW_DOWN : SPEED_UP;
        this.vx = approach(this.vx, tx, rate, dt);
        this.vy = approach(this.vy, ty, rate, dt);
        // Never step past the pointer in one frame.
        const step = Math.hypot(this.vx, this.vy) * dt;
        if (step > gap) {
            this.vx *= gap / step;
            this.vy *= gap / step;
        }
    }

    // Swings round to face where he's running. Standing still, he keeps the way he was facing.
    face(S, dt) {
        if (this.speed < FACING * S) return;
        const heading = Math.atan2(this.vy, this.vx);
        this.angle += turnTowards(this.angle, heading) * (1 - Math.exp(-TURN * dt));
    }

    draw(ctx, S, time) {
        if (!this.seen) return;
        const k = S;
        const low = Math.max(this.stalk * 0.8, this.rest);
        ctx.save();
        ctx.translate(this.x, this.y);
        ellipse(
            ctx,
            2.5 * k,
            3.5 * k,
            (12 + this.rest * 2) * k,
            (6 + this.rest * 2) * k,
            this.angle,
            "rgba(10,20,14,0.3)",
        );
        ctx.rotate(this.angle);
        ctx.scale(1 + low * 0.08, 1 - this.stalk * 0.12 + this.rest * 0.18);

        // Tail: still when he's creeping or lying down.
        const swing = 1 - low * 0.85;
        ctx.strokeStyle = "#1d1b2a";
        ctx.lineWidth = 3 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-9 * k, 0);
        ctx.quadraticCurveTo(
            -15 * k,
            Math.sin(this.wag) * 5 * k * swing,
            -19 * k,
            Math.sin(this.wag + 0.8) * 7 * k * swing,
        );
        ctx.stroke();
        // Lying down, his front paws stick out ahead.
        if (this.rest > 0.1) {
            for (const side of [-1, 1]) {
                ellipse(ctx, (11 + this.rest * 4) * k, side * 3 * k, 3.2 * k * this.rest, 1.5 * k, 0, "#f4efe6");
            }
        }
        ellipse(ctx, -1 * k, 0, 10 * k, 5.6 * k, 0, "#1d1b2a");
        ellipse(ctx, 6 * k, 0, 3.6 * k, 4.4 * k, 0, "#f4efe6");
        circle(ctx, 10.5 * k, 0, 4.4 * k, "#1d1b2a");
        // Ears flatten when he stalks.
        ellipse(ctx, (9.5 - low * 2) * k, -4 * k, 2.4 * k, 1.4 * k, -0.6 - low * 0.6, "#1d1b2a");
        ellipse(ctx, (9.5 - low * 2) * k, 4 * k, 2.4 * k, 1.4 * k, 0.6 + low * 0.6, "#1d1b2a");
        ellipse(ctx, 14.2 * k, 0, 2.2 * k, 1.5 * k, 0, "#f4efe6");
        // Waiting about, he pants.
        if (this.idle > 1.2 && !this.rest) {
            const pant = 0.6 + Math.abs(Math.sin(time * 9)) * 0.6;
            ellipse(ctx, 16.6 * k, 1.4 * k, 1.8 * k * pant, 1.1 * k, 0.2, "#e8828f");
        }
        ctx.restore();
    }
}
