import { TAU, clamp, lerp, approach, turnTowards, chance } from "./maths.js";
import { ellipse, circle } from "./canvas.js";

// Distances are in px and speeds in px/s, on a screen of the base size (they scale with S).
const SCARE = 150; // how close the dog can come before a sheep worries
const RUSH = 380; // how fast the dog must run to be at his scariest
const SIGHT = 115; // how far a sheep keeps an eye on its neighbours
const ELBOW_ROOM = 21; // the space a sheep keeps from the next one
const GRAZING_ROOM = 38; // how far apart calm sheep drift while they graze
const FLEE = 300; // how hard a frightened sheep runs from the dog
const TROT = 75; // speed when let out of the pen
const AMBLE = 16; // top speed of a calm sheep in the open
const STAMPEDE = 120; // top speed of a terrified one
const SHUFFLE = 48; // top speed inside a pen, where sheep wander to the back
const SETTLED = 10; // top speed while the dog lies down

const WOOL = { white: ["#e4dccb", "#efe8d9", "#f7f2e8"], black: ["#3a3532", "#46403c", "#544d48"] };

export class Sheep {
    constructor(x, y, size = 0.88 + Math.random() * 0.28) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.size = size;
        this.heading = Math.random() * TAU;
        this.pitch = 2.05 - size; // smaller sheep bleat higher
        this.black = false;
        this.lamb = false;
        this.mum = null; // a lamb's mother
        this.bell = false;
        this.fear = 0; // 0 calm to 1 terrified
        this.pen = null;
        this.target = null; // a spot to trot to after being let out
        this.graze = Math.random() * 3; // seconds until it picks a new direction to amble
        this.wander = Math.random() * TAU;
        this.bob = Math.random() * TAU;
        this.walked = 0;
        this.hop = 0;
        this.calling = 0;
    }

    makeBlack() {
        this.black = true;
        this.pitch = 0.8;
    }

    makeLamb(mum, S) {
        Object.assign(this, { lamb: true, mum, size: 0.6, pitch: 1.75, x: mum.x + 10 * S, y: mum.y });
    }

    radius(S) {
        return 7.6 * S * this.size;
    }

    get speed() {
        return Math.hypot(this.vx, this.vy);
    }

    get calm() {
        return this.fear < 0.15 && !this.target;
    }

    // A sudden fright, like a bark: at least this scared, and no more wandering off.
    startle(level) {
        this.fear = Math.max(this.fear, level);
        this.target = null;
    }

    // Decides where to go this frame. `world` is the game: the dog, the flock, the field, the weather.
    think(world, dt) {
        const { S } = world;
        this.feelScared(world, dt);
        if (this.fear > 0.35) this.target = null;

        const pushes = [
            this.neighbours(world),
            this.fleeing(world.dog, S),
            this.boundaries(world.field, S),
            this.pens(world),
            this.pen ? { x: 0, y: 0 } : world.wind.push(S),
            this.followingMum(S),
            this.wandering(dt, S),
        ];
        for (const push of pushes) {
            this.vx += push.x * dt;
            this.vy += push.y * dt;
        }
        this.limitSpeed(world, dt);
    }

    move(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
    }

    feelScared(world, dt) {
        const { S, dog, bunny } = world;
        let scared = 0;
        // The fence stands between them unless they're on the same side. A rushing dog is scarier.
        if (dog.seen && !dog.lying && dog.pen === this.pen) {
            const near = clamp(1 - Math.hypot(this.x - dog.x, this.y - dog.y) / (SCARE * S), 0, 1);
            scared = near * (0.55 + 0.45 * clamp(dog.speed / (RUSH * S), 0, 1));
        }
        if (!this.pen) scared = Math.max(scared, world.wind.strength * 0.32);
        if (bunny.out && Math.hypot(this.x - bunny.x, this.y - bunny.y) < 40 * S) scared = Math.max(scared, 0.4);

        const before = this.fear;
        let rate = scared > this.fear ? 6 : 0.8; // fear comes fast and fades slowly
        if (world.whistling) rate = 3;
        this.fear = approach(this.fear, scared, rate, dt);
        if (before < 0.35 && this.fear > 0.5 && Math.random() < 0.3) {
            world.say("bleat", this.x / world.field.width, this.pitch, 1);
        }
    }

    // Keep some room from the others; when scared, huddle up and move together, which is
    // what makes herding possible. The black sheep cares less about the flock.
    neighbours(world) {
        const { S } = world;
        const room = (this.calm && !this.pen ? GRAZING_ROOM : ELBOW_ROOM) * S;
        const elbow = ELBOW_ROOM * S;
        const push = { x: 0, y: 0 };
        let cx = 0;
        let cy = 0;
        let vx = 0;
        let vy = 0;
        let count = 0;
        for (const other of world.sheep) {
            if (other === this || (this.pen && other.pen !== this.pen)) continue;
            const dx = other.x - this.x;
            const dy = other.y - this.y;
            const d = Math.hypot(dx, dy);
            if (d > SIGHT * S) continue;
            cx += other.x;
            cy += other.y;
            vx += other.vx;
            vy += other.vy;
            count++;
            if (d < room && d > 0.01) {
                const shove = (room - d) * (d < elbow ? 9 : 1.4);
                push.x -= (dx / d) * shove;
                push.y -= (dy / d) * shove;
            }
        }
        if (!count) return push;
        const social = this.black ? 0.35 : 1;
        const huddle = (this.calm ? 0.04 : 0.3 + this.fear * 3.6) * social;
        const match = this.fear * 2.6 * social;
        push.x += (cx / count - this.x) * huddle + (vx / count - this.vx) * match;
        push.y += (cy / count - this.y) * huddle + (vy / count - this.vy) * match;
        return push;
    }

    fleeing(dog, S) {
        const dx = this.x - dog.x;
        const dy = this.y - dog.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.01) return { x: 0, y: 0 };
        const run = this.fear * FLEE * S;
        return { x: (dx / d) * run, y: (dy / d) * run };
    }

    // Keep to the pasture and walk round bushes and rocks.
    boundaries(field, S) {
        const push = { x: 0, y: 0 };
        const { left, right, top, bottom } = field.pasture;
        if (this.x < left) push.x += (left - this.x) * 7;
        if (this.x > right) push.x += (right - this.x) * 7;
        if (this.y < top) push.y += (top - this.y) * 7;
        if (this.y > bottom) push.y += (bottom - this.y) * 7;
        for (const obstacle of field.obstacles) {
            const dx = this.x - obstacle.x;
            const dy = this.y - obstacle.y;
            const d = Math.hypot(dx, dy) || 1;
            const clear = obstacle.r + 28 * S;
            if (d < clear) {
                push.x += (dx / d) * (clear - d) * 6;
                push.y += (dy / d) * (clear - d) * 6;
            }
        }
        return push;
    }

    // Inside a pen that wants it, a sheep drifts to the back. Outside, a frightened sheep near
    // the fence works its way to the doorway, and right at the doorway it goes in.
    pens(world) {
        const { S, field } = world;
        const push = { x: 0, y: 0 };
        if (this.target) return push;
        if (this.pen) {
            if (this.pen.wants(this)) {
                push.x = (this.pen.back.x - this.x) * 1.6;
                push.y = (this.pen.back.y - this.y) * 1.6;
            }
            return push;
        }
        for (const pen of field.pens) {
            if (!pen.wants(this) || pen.shutting) continue;
            const outside = pen.doorstep(30 * S);
            const fence = pen.closest(this.x, this.y);
            if (this.fear > 0.12 && fence.distance < 70 * S) {
                const way = slideAlongFence(this, outside, fence);
                const pull = Math.min(Math.hypot(outside.x - this.x, outside.y - this.y), 80 * S) * 2.2;
                push.x += way.x * pull;
                push.y += way.y * pull;
            }
            if (Math.hypot(outside.x - this.x, outside.y - this.y) < 60 * S) {
                const inside = pen.doorstep(-30 * S);
                push.x += (inside.x - this.x) * 2.5;
                push.y += (inside.y - this.y) * 2.5;
            }
        }
        return push;
    }

    // A lamb stays close to its mum, as long as no fence is between them.
    followingMum(S) {
        if (!this.lamb || !this.mum || this.mum.pen !== this.pen) return { x: 0, y: 0 };
        const dx = this.mum.x - this.x;
        const dy = this.mum.y - this.y;
        const d = Math.hypot(dx, dy);
        if (d < 18 * S) return { x: 0, y: 0 };
        const pull = Math.min(d, 90 * S) * 1.4;
        return { x: (dx / d) * pull, y: (dy / d) * pull };
    }

    // Moving of its own accord: trotting out after being let out, or ambling about to graze.
    wandering(dt, S) {
        if (this.target) return this.trotting(S);
        return this.calm ? this.ambling(dt, S) : { x: 0, y: 0 };
    }

    // Let out: a brisk trot through the gate, then on to a spot in the field.
    trotting(S) {
        const aim = this.pen ? this.pen.doorstep(40 * S) : this.target;
        const dx = aim.x - this.x;
        const dy = aim.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        if (!this.pen && d < 24 * S) {
            this.target = null;
            return { x: 0, y: 0 };
        }
        return { x: (dx / d) * 140 * S, y: (dy / d) * 140 * S };
    }

    // Calm sheep amble about and stop to graze. The black sheep wanders further.
    ambling(dt, S) {
        this.graze -= dt;
        if (this.graze < 0) {
            this.graze = 1.5 + Math.random() * 4;
            const stays = Math.random() < (this.black ? 0.2 : 0.45);
            this.wander = stays ? null : this.heading + (Math.random() - 0.5) * 2;
        }
        if (this.wander === null) return { x: 0, y: 0 };
        const pace = (this.black ? 22 : 12) * S;
        return { x: Math.cos(this.wander) * pace, y: Math.sin(this.wander) * pace };
    }

    limitSpeed(world, dt) {
        let fastest = this.target ? TROT : Math.max(this.pen ? SHUFFLE : AMBLE, lerp(AMBLE, STAMPEDE, this.fear));
        if (world.whistling) fastest = SETTLED;
        const limit = fastest * world.S;
        const speed = this.speed;
        if (speed > limit) {
            this.vx *= limit / speed;
            this.vy *= limit / speed;
        }
        const drag = Math.exp(-dt * (this.fear > 0.2 || this.target ? 1.5 : 3.5));
        this.vx *= drag;
        this.vy *= drag;
    }

    // After moving: face the way it's going, kick up dust, ring the bell, call for family.
    settle(world, dt) {
        const { S } = world;
        const speed = this.speed;
        if (speed > 4 * S) {
            this.heading += turnTowards(this.heading, Math.atan2(this.vy, this.vx)) * Math.min(1, dt * 5);
        }
        this.bob += dt * (speed > 6 * S ? 9 : 2.2);
        this.hop = Math.max(0, this.hop - dt);
        if (speed > 60 * S && chance(6, dt)) {
            world.effects.add("dust", this.x - Math.cos(this.heading) * 8 * S, this.y - Math.sin(this.heading) * 8 * S);
        }
        if (this.bell) this.ringBell(world, speed, dt);
        if (this.lamb && this.mum) this.callForMum(world, dt);
    }

    // The bell clinks every few steps: often when she trots, now and then when she grazes.
    ringBell(world, speed, dt) {
        this.walked += speed * dt;
        if (this.walked < (speed > 40 * world.S ? 26 : 60) * world.S) return;
        this.walked = 0;
        world.say("bell", this.x / world.field.width);
    }

    // A lamb that loses its mum bleats until they're back together, and she answers.
    callForMum(world, dt) {
        const apart = this.mum.pen !== this.pen || Math.hypot(this.mum.x - this.x, this.mum.y - this.y) > 100 * world.S;
        this.calling -= dt;
        if (!apart || this.calling > 0) return;
        this.calling = 1.6 + Math.random() * 1.4;
        world.say("bleat", this.x / world.field.width, this.pitch, 0.3);
        setTimeout(() => world.say("bleat", this.mum.x / world.field.width, this.mum.pitch, 0), 450);
    }

    draw(ctx, S) {
        const k = S * this.size;
        const hop = this.hop > 0 ? Math.abs(Math.sin(this.hop * 9)) : 0;
        ctx.save();
        ctx.translate(this.x, this.y);
        ellipse(
            ctx,
            (2.5 + hop * 3) * k,
            (3.5 + hop * 5) * k,
            11 * k,
            8 * k,
            this.heading,
            `rgba(10,20,14,${0.28 - hop * 0.12})`,
        );
        ctx.translate(0, -hop * 5 * k);
        ctx.scale(1 + hop * 0.08, 1 + hop * 0.08);
        ctx.rotate(this.heading);

        // Head and ears, nodding while it grazes.
        const nod = this.calm && this.speed < 5 * S && !this.hop ? Math.sin(this.bob) * 1.4 * k : 0;
        ellipse(ctx, (11 + nod) * k, 0, 4.6 * k, 3.6 * k, 0, "#2d2a26");
        ellipse(ctx, (9 + nod) * k, -3.6 * k, 2 * k, 1.1 * k, -0.5, "#2d2a26");
        ellipse(ctx, (9 + nod) * k, 3.6 * k, 2 * k, 1.1 * k, 0.5, "#2d2a26");

        // Wool: darker puffs underneath, lighter on top.
        const [under, middle, top] = WOOL[this.black ? "black" : "white"];
        const puffs = [
            [-4, -3, 5.2, under],
            [-4, 3, 5.2, under],
            [2, -3.2, 5, middle],
            [2, 3.2, 5, middle],
            [-1, 0, 6.4, top],
            [5, 0, 4.8, top],
        ];
        for (const [x, y, r, colour] of puffs) circle(ctx, x * k, y * k, r * k, colour);

        if (this.bell) {
            // A small brass bell on a red collar.
            ctx.strokeStyle = "#b4436c";
            ctx.lineWidth = 1.4 * k;
            ctx.beginPath();
            ctx.moveTo(8 * k, -4 * k);
            ctx.lineTo(8 * k, 4 * k);
            ctx.stroke();
            circle(ctx, 9.5 * k, 0, 1.9 * k, "#f2c14e");
        }
        ctx.restore();
    }
}

// The direction to head for a point; if the fence is in the way, along the fence instead.
function slideAlongFence(from, goal, fence) {
    const d = Math.hypot(goal.x - from.x, goal.y - from.y) || 1;
    let x = (goal.x - from.x) / d;
    let y = (goal.y - from.y) / d;
    const nx = (from.x - fence.x) / (fence.distance || 1);
    const ny = (from.y - fence.y) / (fence.distance || 1);
    const into = x * nx + y * ny;
    if (into >= 0) return { x, y };
    x -= into * nx;
    y -= into * ny;
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
}
