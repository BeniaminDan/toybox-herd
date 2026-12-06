import { TAU } from "./maths.js";
import { bounds, centroid, closestOnSegment, convexHull, insidePolygon, pushOut } from "./geometry.js";
import { glow } from "./canvas.js";

const RAIL = 5; // px either side of a rail that bodies can't enter
const LEAF = 2.2; // px either side of a gate half
const POST_GAP = 32; // px between fence posts
const SHUT_CLEARANCE = 18; // px inside the doorway that sheep must be before the gate shuts

// A fenced pen with a two-part gate. Its outline is any convex shape, and one side of it,
// the gate side, has the doorway in the middle.
export class Pen {
    // `accepts` is "all", "white" or "black": which sheep belong here.
    constructor(points, gateSide, doorway, S, accepts = "all") {
        this.points = points;
        this.S = S;
        this.accepts = accepts;
        this.centre = centroid(points);
        this.open = 1; // 1 folded right back, 0 shut
        this.shutting = false;
        this.gate = this.#makeGate(points[gateSide], points[(gateSide + 1) % points.length], doorway);

        // Every side is a wall, except for the doorway in the gate side.
        const [a, b] = [points[gateSide], points[(gateSide + 1) % points.length]];
        const { hingeA, hingeB } = this.gate;
        this.walls = points.map((p, i) => [...p, ...points[(i + 1) % points.length]]);
        this.walls.splice(gateSide, 1, [a[0], a[1], hingeA.x, hingeA.y], [hingeB.x, hingeB.y, b[0], b[1]]);

        // The back of the pen, where settled sheep like to stand.
        const { mid, normal } = this.gate;
        const depth = Math.max(...points.map(([x, y]) => (mid.x - x) * normal.x + (mid.y - y) * normal.y));
        this.back = { x: mid.x - normal.x * depth * 0.68, y: mid.y - normal.y * depth * 0.68 };
    }

    #makeGate(a, b, doorway) {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const along = { x: (b[0] - a[0]) / length, y: (b[1] - a[1]) / length };
        const mid = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
        // Of the two directions square to the side, the one pointing away from the middle.
        let normal = { x: along.y, y: -along.x };
        if ((mid.x - this.centre.x) * normal.x + (mid.y - this.centre.y) * normal.y < 0) {
            normal = { x: -normal.x, y: -normal.y };
        }
        const half = doorway / 2;
        return {
            mid,
            along,
            normal,
            hingeA: { x: mid.x - along.x * half, y: mid.y - along.y * half },
            hingeB: { x: mid.x + along.x * half, y: mid.y + along.y * half },
            leaf: half - this.S, // each half of the gate, a little short of meeting
        };
    }

    // A pen of a random size and shape around a centre, with its gate side facing
    // `towards`. Returns null if the shape came out unusable.
    static random(rng, centre, size, towards, S, doorway, accepts) {
        const facing = Math.atan2(towards.y - centre.y, towards.x - centre.x);
        const { points, gateSide } = rng.chance(0.35)
            ? rectangle(rng, centre, size, facing)
            : roundish(rng, centre, size, facing, doorway, S);
        const [a, b] = [points[gateSide], points[(gateSide + 1) % points.length]];
        const convex = convexHull(points).length === points.length;
        const roomForGate = Math.hypot(b[0] - a[0], b[1] - a[1]) >= doorway * 2 + 12 * S;
        return convex && roomForGate ? new Pen(points, gateSide, doorway, S, accepts) : null;
    }

    contains(x, y) {
        return insidePolygon(x, y, this.points);
    }

    wants(sheep) {
        return this.accepts === "all" || (this.accepts === "black") === sheep.black;
    }

    // The two halves of the gate as line segments. Open, each folds back flat against the
    // fence; shutting, they swing round through the field side and meet across the doorway.
    leaves() {
        const { hingeA, hingeB, along, normal, leaf } = this.gate;
        const swing = this.open * Math.PI;
        const c = Math.cos(swing);
        const s = Math.sin(swing);
        return [
            [
                hingeA.x,
                hingeA.y,
                hingeA.x + (along.x * c + normal.x * s) * leaf,
                hingeA.y + (along.y * c + normal.y * s) * leaf,
            ],
            [
                hingeB.x,
                hingeB.y,
                hingeB.x + (-along.x * c + normal.x * s) * leaf,
                hingeB.y + (-along.y * c + normal.y * s) * leaf,
            ],
        ];
    }

    // Keeps a round body out of the rails and the gate.
    collide(body, radius) {
        for (const wall of this.walls) {
            const p = closestOnSegment(body.x, body.y, wall);
            pushOut(body, p.x, p.y, radius + RAIL * this.S);
        }
        for (const leaf of this.leaves()) {
            const p = closestOnSegment(body.x, body.y, leaf);
            pushOut(body, p.x, p.y, radius + LEAF * this.S);
        }
    }

    // The nearest point on the fence, and how far away it is.
    closest(x, y) {
        let best = { x, y, distance: Infinity };
        for (const wall of this.walls) {
            const p = closestOnSegment(x, y, wall);
            const distance = Math.hypot(x - p.x, y - p.y);
            if (distance < best.distance) best = { ...p, distance };
        }
        return best;
    }

    distanceTo(x, y) {
        return this.closest(x, y).distance;
    }

    // A point a little way out from the doorway, or in from it with a negative step.
    doorstep(step) {
        const { mid, normal } = this.gate;
        return { x: mid.x + normal.x * step, y: mid.y + normal.y * step };
    }

    // The gate may shut once every sheep in here is clear of the doorway and the dog is
    // outside, beyond where the gate swings.
    clearToShut(sheep, dog) {
        const { mid, normal, leaf } = this.gate;
        const S = this.S;
        const dogClear = dog.pen !== this && Math.hypot(dog.x - mid.x, dog.y - mid.y) > leaf * 2 + 14 * S;
        const depthInside = (s) => (mid.x - s.x) * normal.x + (mid.y - s.y) * normal.y;
        return dogClear && sheep.every((s) => s.pen !== this || depthInside(s) > SHUT_CLEARANCE * S);
    }

    update(dt) {
        const target = this.shutting ? 0 : 1;
        this.open += (target - this.open) * Math.min(1, dt * 5);
    }

    // Trampled ground and loose straw inside, and the fence's shadow on the grass.
    paintGround(g) {
        const { S } = this;
        g.save();
        outline(g, this.points);
        g.fillStyle = "rgba(60,48,26,0.35)";
        g.fill();
        g.clip();
        const box = bounds(this.points);
        const width = box.right - box.left;
        const height = box.bottom - box.top;
        g.lineWidth = 1;
        for (let i = 0; i < (width * height) / 110; i++) {
            const x = box.left + Math.random() * width;
            const y = box.top + Math.random() * height;
            const angle = Math.random() * TAU;
            const length = (2 + Math.random() * 4) * S;
            g.strokeStyle = Math.random() < 0.5 ? "rgba(226,196,120,0.38)" : "rgba(180,150,80,0.32)";
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
            g.stroke();
        }
        g.restore();

        g.save();
        g.lineCap = "round";
        g.strokeStyle = "rgba(10,24,14,0.3)";
        g.lineWidth = (RAIL * 2 + 3) * S;
        g.filter = `blur(${3 * S}px)`;
        for (const [x1, y1, x2, y2] of this.walls) {
            g.beginPath();
            g.moveTo(x1 + 4 * S, y1 + 6 * S);
            g.lineTo(x2 + 4 * S, y2 + 6 * S);
            g.stroke();
        }
        g.restore();
    }

    // Two rails along every wall, with square posts along them.
    paintFence(g) {
        const { S } = this;
        for (const [x1, y1, x2, y2] of this.walls) {
            const length = Math.hypot(x2 - x1, y2 - y1);
            if (length < 1) continue;
            const nx = -(y2 - y1) / length;
            const ny = (x2 - x1) / length;
            for (const side of [-1, 1]) {
                const ox = nx * side * 2.6 * S;
                const oy = ny * side * 2.6 * S;
                for (const [colour, width, shift] of [
                    ["#7d5634", 3.2, 0],
                    ["#c69a68", 1.3, -0.4],
                ]) {
                    g.strokeStyle = colour;
                    g.lineWidth = width * S;
                    g.beginPath();
                    g.moveTo(x1 + ox + shift, y1 + oy + shift);
                    g.lineTo(x2 + ox + shift, y2 + oy + shift);
                    g.stroke();
                }
            }
            const steps = Math.max(1, Math.round(length / (POST_GAP * S)));
            for (let k = 0; k <= steps; k++) post(g, x1 + ((x2 - x1) * k) / steps, y1 + ((y2 - y1) * k) / steps, 8 * S);
        }
        if (this.accepts !== "all") this.paintSign(g);
    }

    // On a field with two pens, a little board by the gate shows whose pen it is.
    paintSign(g) {
        const { gate } = this;
        const k = this.S * 1.4;
        const x = gate.hingeB.x + (gate.along.x + gate.normal.x) * 14 * k;
        const y = gate.hingeB.y + (gate.along.y + gate.normal.y) * 14 * k;
        g.fillStyle = "rgba(10,24,14,0.3)";
        g.beginPath();
        g.roundRect(x - 6 * k, y - 3 * k, 18 * k, 14 * k, 3 * k);
        g.fill();
        g.fillStyle = "#8a6440";
        g.beginPath();
        g.roundRect(x - 9 * k, y - 7 * k, 18 * k, 14 * k, 3 * k);
        g.fill();
        // A tiny sheep in the colour this pen is for.
        g.fillStyle = this.accepts === "black" ? "#3a3532" : "#f7f2e8";
        for (const [dx, dy, r] of [
            [-2.5, 0, 3.4],
            [1, -1, 3],
            [1, 1.5, 3],
        ]) {
            g.beginPath();
            g.arc(x + dx * k, y + dy * k, r * k, 0, TAU);
            g.fill();
        }
        g.fillStyle = "#1d1a17";
        g.beginPath();
        g.ellipse(x + 5 * k, y, 2 * k, 1.6 * k, 0, 0, TAU);
        g.fill();
    }

    drawGate(ctx) {
        const { S } = this;
        ctx.save();
        ctx.lineCap = "round";
        for (const [x1, y1, x2, y2] of this.leaves()) {
            // Shadow, then the plank, then its lit top edge.
            for (const [colour, width, dx, dy] of [
                ["rgba(10,24,14,0.3)", 4, 3, 5],
                ["#6e4c2f", 4.4, 0, 0],
                ["#d9b98c", 1.8, 0, 0],
            ]) {
                ctx.strokeStyle = colour;
                ctx.lineWidth = width * S;
                ctx.beginPath();
                ctx.moveTo(x1 + dx * S, y1 + dy * S);
                ctx.lineTo(x2 + dx * S, y2 + dy * S);
                ctx.stroke();
            }
        }
        ctx.restore();
        post(ctx, this.gate.hingeA.x, this.gate.hingeA.y, 9 * S);
        post(ctx, this.gate.hingeB.x, this.gate.hingeB.y, 9 * S);
    }

    // A lantern on the gate post, lit in the evening.
    drawLamp(ctx, light) {
        if (light <= 0.02) return;
        const { x, y } = this.gate.hingeA;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        glow(ctx, x, y, 90 * this.S, "255,190,110", 0.32 * light);
        glow(ctx, x, y, 14 * this.S, "255,226,170", 0.8 * light);
        ctx.restore();
    }
}

// A rectangle of random proportions; the gate goes in the side that best faces `facing`.
function rectangle(rng, centre, size, facing) {
    const ratio = rng.range(0.7, 1.45);
    const w = size * 1.8 * Math.sqrt(ratio);
    const h = (size * 1.8) / Math.sqrt(ratio);
    const { x, y } = centre;
    const points = [
        [x - w / 2, y - h / 2],
        [x + w / 2, y - h / 2],
        [x + w / 2, y + h / 2],
        [x - w / 2, y + h / 2],
    ];
    const outwards = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // the way each side faces: up, right, down, left
    const gateSide = outwards.reduce(
        (best, angle, i) => (Math.cos(angle - facing) > Math.cos(outwards[best] - facing) ? i : best),
        0,
    );
    return { points, gateSide };
}

// A rounder shape with four to six sides: first the gate side, square to `facing` and long
// enough for the doorway, then corners spread round the back. Some come out long, some short.
function roundish(rng, centre, size, facing, doorway, S) {
    const radius = size * rng.range(1, 1.1);
    const half = Math.asin(Math.min(0.92, (doorway * 1.15 + 10 * S) / radius));
    const corners = rng.int(3, 5);
    const stretch = rng.range(0.85, 1.2);
    const cos = Math.cos(facing);
    const sin = Math.sin(facing);
    const corner = (angle, reach) => {
        const along = Math.cos(angle - facing) * reach;
        const across = Math.sin(angle - facing) * reach * stretch;
        return [centre.x + along * cos - across * sin, centre.y + along * sin + across * cos];
    };
    const points = [corner(facing - half, radius), corner(facing + half, radius)];
    const spread = TAU - half * 2;
    for (let i = 1; i <= corners; i++) {
        const angle = facing + half + (spread * (i + rng.range(-0.2, 0.2))) / (corners + 1);
        points.push(corner(angle, radius * rng.range(0.9, 1.1)));
    }
    return { points, gateSide: 0 };
}

function outline(g, points) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
}

// A square fence post seen from above, lit from the top left.
function post(g, x, y, size) {
    const left = x - size / 2;
    const top = y - size / 2;
    g.fillStyle = "#4e3622";
    g.fillRect(left, top, size, size);
    g.fillStyle = "#8a6440";
    g.fillRect(left + 1, top + 1, size - 2.5, size - 2.5);
    g.fillStyle = "rgba(255,230,190,0.25)";
    g.fillRect(left + 1, top + 1, size - 2.5, 1.2);
}
