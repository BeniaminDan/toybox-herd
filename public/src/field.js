import { distance } from "./geometry.js";
import { offscreen, circle } from "./canvas.js";
import { Pen } from "./pen.js";
import { Obstacle, Burrow } from "./scenery.js";

const ROOM_PER_SHEEP = 620; // px² of pen per sheep, before scaling
// px kept clear along each edge: the corner buttons sit at the top, the toolbar at the bottom.
const CLEAR = { side: 24, top: 64, bottom: 96 };
// Where sheep like to graze: a little further in than that.
const GRAZING = { side: 56, top: 64, bottom: 110 };
const SORTING_EVERY = 5; // every fifth field, from the third, has two pens
const TRIES = 80; // pen layouts to try before keeping the best

// One field to herd in: where the pens, bushes, rocks and burrows are, and where the sheep start.
// Everything comes from `rng`, so a seed always lays out the same field.
export class Field {
    constructor({ width, height, S, flock, number, daily, rng }) {
        Object.assign(this, { width, height, S, flock, number, daily });
        this.sorting = !daily && number % SORTING_EVERY === 3;
        this.middle = { x: width / 2, y: (height - 60 * S) / 2 };
        this.doorway = (46 + flock * 0.25) * S;
        this.black = this.blackSheepCount();
        this.pens = this.placePens(rng);
        this.obstacles = this.placeObstacles(rng, this.obstacleCount(rng));
        this.burrows = this.placeBurrows(rng);
        this.groups = this.placeGroups(rng);
        this.ground = this.paintGround();
        this.top = this.paintTop();
    }

    // Sorting fields have a few black sheep to keep apart; bigger flocks have one for fun.
    blackSheepCount() {
        if (this.sorting) return Math.max(2, Math.round(this.flock / 8));
        return this.flock >= 24 ? 1 : 0;
    }

    // Is a point at least `margin` inside the usable part of the field?
    fits(x, y, margin) {
        const { width, height, S } = this;
        const inside = (value, low, high) => value > low + margin && value < high - margin;
        return inside(x, CLEAR.side * S, width - CLEAR.side * S) && inside(y, CLEAR.top * S, height - CLEAR.bottom * S);
    }

    // The part of the field sheep keep to when nothing chases them.
    get pasture() {
        const { width, height, S } = this;
        return {
            left: GRAZING.side * S,
            right: width - GRAZING.side * S,
            top: GRAZING.top * S,
            bottom: height - GRAZING.bottom * S,
        };
    }

    // One pen, or on sorting fields a big one for the white sheep and a small one for the black.
    placePens(rng) {
        const plan = this.sorting
            ? [
                  { count: this.flock - this.black, accepts: "white" },
                  { count: this.black + 3, accepts: "black" },
              ]
            : [{ count: this.flock, accepts: "all" }];
        const pens = [];
        for (const { count, accepts } of plan) {
            const size =
                Math.max(58 * this.S, Math.sqrt((count * ROOM_PER_SHEEP) / Math.PI) * this.S) * rng.range(1, 1.3);
            pens.push(this.bestPen(rng, size, accepts, pens) ?? this.fallbackPen(size, accepts, pens.length));
        }
        return pens;
    }

    // Tries a number of random pens and keeps the one furthest out, leaving the middle open.
    bestPen(rng, size, accepts, others) {
        let best = null;
        let bestScore = -Infinity;
        for (let tries = 0; tries < TRIES; tries++) {
            const centre = { x: rng.range(0, this.width), y: rng.range(0, this.height) };
            const pen = Pen.random(rng, centre, size, this.middle, this.S, this.doorway, accepts);
            if (!pen || !pen.points.every(([x, y]) => this.fits(x, y, 6 * this.S))) continue;
            if (others.some((other) => distance(other.centre, pen.centre) < size * 2.6 + 90 * this.S)) continue;
            const score = distance(pen.centre, this.middle) + rng.range(0, 60) * this.S;
            if (score > bestScore) [best, bestScore] = [pen, score];
        }
        return best;
    }

    // A plain square pen in a top corner, for screens so small that nothing random fits.
    fallbackPen(size, accepts, index) {
        const { width, height, S } = this;
        const side = Math.min(size * 1.6, width * 0.3, height * 0.36);
        const x = index ? 30 * S : width - side - 30 * S;
        const y = 56 * S;
        const points = [
            [x, y],
            [x + side, y],
            [x + side, y + side],
            [x, y + side],
        ];
        const gateSide = index ? 1 : 3; // the side facing the middle: right for the left pen, left for the right one
        return new Pen(points, gateSide, Math.min(this.doorway, side * 0.4), S, accepts);
    }

    // The first field is open grass; later ones get more in the way.
    obstacleCount(rng) {
        if (this.daily) return rng.int(2, 3);
        return this.number === 1 ? 0 : Math.min(4, this.number - 1 + rng.int(0, 1));
    }

    // Away from every pen, and from the space in front of each doorway.
    clearOfPens(x, y, room) {
        return this.pens.every((pen) => {
            if (pen.contains(x, y) || pen.distanceTo(x, y) < room) return false;
            return distance({ x, y }, pen.doorstep(60 * this.S)) > room + 60 * this.S;
        });
    }

    clearOfObstacles(x, y, room) {
        return this.obstacles.every((obstacle) => Math.hypot(obstacle.x - x, obstacle.y - y) > obstacle.r + room);
    }

    placeObstacles(rng, count) {
        const placed = [];
        for (let tries = 0; placed.length < count && tries < 200; tries++) {
            const rock = rng.chance(0.35);
            const r = (rock ? rng.range(11, 18) : rng.range(20, 32)) * this.S;
            const x = rng.range(0, this.width);
            const y = rng.range(0, this.height);
            if (!this.fits(x, y, r) || !this.clearOfPens(x, y, r + 40 * this.S)) continue;
            if (placed.some((other) => Math.hypot(other.x - x, other.y - y) < other.r + r + 70 * this.S)) continue;
            placed.push(new Obstacle(x, y, r, rock ? "rock" : "bush"));
        }
        return placed;
    }

    placeBurrows(rng) {
        const burrows = [];
        for (let tries = 0; burrows.length < 2 && tries < 100; tries++) {
            const x = rng.range(0, this.width);
            const y = rng.range(0, this.height);
            const free =
                this.fits(x, y, 10 * this.S) &&
                this.clearOfPens(x, y, 40 * this.S) &&
                this.clearOfObstacles(x, y, 30 * this.S);
            if (free) burrows.push(new Burrow(x, y));
        }
        return burrows;
    }

    // Where the sheep start: a few small groups grazing apart.
    placeGroups(rng) {
        const groups = [];
        const wanted = 3 + Math.floor(this.flock / 16);
        for (let tries = 0; groups.length < wanted && tries < 300; tries++) {
            const x = rng.range(0, this.width);
            const y = rng.range(0, this.height);
            const free =
                this.fits(x, y, 20 * this.S) &&
                this.clearOfPens(x, y, 70 * this.S) &&
                this.clearOfObstacles(x, y, 40 * this.S);
            if (!free || groups.some((group) => Math.hypot(group.x - x, group.y - y) < 110 * this.S)) continue;
            groups.push({ x, y });
        }
        return groups.length ? groups : [{ x: this.width * 0.3, y: this.height * 0.5 }];
    }

    // Keeps a round body inside the field and out of fences and obstacles.
    collide(body, radius) {
        for (const pen of this.pens) pen.collide(body, radius);
        for (const obstacle of this.obstacles) obstacle.collide(body, radius);
        body.x = Math.max(radius, Math.min(this.width - radius, body.x));
        body.y = Math.max(radius, Math.min(this.height - radius, body.y));
    }

    penAt(x, y) {
        return this.pens.find((pen) => pen.contains(x, y)) ?? null;
    }

    update(dt) {
        for (const pen of this.pens) pen.update(dt);
    }

    // Grass, flowers, the pens' floors and shadows, burrows: everything under the animals.
    paintGround() {
        const { width: W, height: H, S } = this;
        const { canvas, ctx: g } = offscreen(W, H);
        const grass = g.createLinearGradient(0, 0, W, H);
        grass.addColorStop(0, "#3f6b4b");
        grass.addColorStop(1, "#2c4f3c");
        g.fillStyle = grass;
        g.fillRect(0, 0, W, H);
        g.lineWidth = 1.2;
        for (let i = 0; i < (W * H) / 900; i++) {
            const x = Math.random() * W;
            const y = Math.random() * H;
            const blade = (3 + Math.random() * 5) * S;
            g.strokeStyle = Math.random() < 0.5 ? "rgba(127,176,105,0.22)" : "rgba(20,40,28,0.25)";
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (Math.random() - 0.5) * 3, y - blade);
            g.stroke();
        }
        for (let i = 0; i < (W * H) / 9000; i++) {
            const colour = Math.random() < 0.6 ? "rgba(244,239,230,0.55)" : "rgba(242,193,78,0.6)";
            circle(g, Math.random() * W, Math.random() * H, 1.4 * S, colour);
        }
        for (const pen of this.pens) pen.paintGround(g);
        for (const obstacle of this.obstacles) obstacle.paintShadow(g, S);
        for (const burrow of this.burrows) burrow.paint(g, S);
        return canvas;
    }

    // What stands above the animals: the fences and the tops of the bushes.
    paintTop() {
        const { canvas, ctx: g } = offscreen(this.width, this.height);
        for (const pen of this.pens) pen.paintFence(g);
        for (const obstacle of this.obstacles) obstacle.paint(g, this.S);
        return canvas;
    }
}
