import { Sheep } from "./sheep.js";

// All the sheep together: who they are, where they start, and how they bump into each other.
export class Flock {
    constructor() {
        this.sheep = [];
        this.lamb = null;
    }

    // A fresh flock in the field's starting groups. The first sheep wears the bell, the last
    // few are black, and any flock of 12 or more has a lamb that sticks close to its mum.
    spawn(field, rng) {
        const { flock, S } = field;
        this.sheep = Array.from({ length: flock }, (_, i) => {
            const group = field.groups[i % field.groups.length];
            const angle = rng.range(0, Math.PI * 2);
            const reach = Math.sqrt(rng.next()) * (30 + flock) * S;
            return new Sheep(
                group.x + Math.cos(angle) * reach * 1.3,
                group.y + Math.sin(angle) * reach,
                rng.range(0.88, 1.16),
            );
        });
        this.sheep[0].bell = true;
        for (const sheep of this.sheep.slice(flock - field.black)) sheep.makeBlack();
        this.lamb = null;
        if (flock >= 12) {
            this.lamb = this.sheep[1];
            this.lamb.makeLamb(this.sheep[2], S);
        }
        // Everyone starts out on the pasture: not under the toolbar, off the edge or in a pen.
        const { left, right, top, bottom } = field.pasture;
        for (const sheep of this.sheep) {
            sheep.x = Math.min(right, Math.max(left, sheep.x));
            sheep.y = Math.min(bottom, Math.max(top, sheep.y));
            if (field.penAt(sheep.x, sheep.y)) Object.assign(sheep, field.groups[0]);
            field.collide(sheep, sheep.radius(S));
            sheep.pen = field.penAt(sheep.x, sheep.y);
        }
    }

    // Sheep are solid: they shove each other apart, and nobody walks through the dog.
    bump(S, dog) {
        const all = this.sheep;
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < all.length; i++) {
                for (let j = i + 1; j < all.length; j++) separate(all[i], all[j], S);
            }
        }
        if (!dog.seen) return;
        for (const sheep of all) {
            const gap = sheep.radius(S) + dog.radius(S);
            const dx = sheep.x - dog.x;
            const dy = sheep.y - dog.y;
            const d = Math.hypot(dx, dy);
            if (d < gap && d > 0.001) {
                sheep.x = dog.x + (dx / d) * gap;
                sheep.y = dog.y + (dy / d) * gap;
            }
        }
    }

    // Every sheep is in a pen that wants it, and none is still being let out.
    get home() {
        return this.sheep.every((sheep) => sheep.pen?.wants(sheep) && !sheep.target);
    }

    get penned() {
        return this.sheep.filter((sheep) => sheep.pen?.wants(sheep)).length;
    }

    // Everyone in a pen trots out to a spot in the open, on the far side of the field.
    letOut(field) {
        const { width, height, S } = field;
        for (const sheep of this.sheep) {
            if (!sheep.pen) continue;
            const across = { x: width - sheep.pen.centre.x, y: height - 60 * S - sheep.pen.centre.y };
            const x = across.x + (Math.random() - 0.5) * width * 0.3;
            const y = across.y + (Math.random() - 0.5) * height * 0.3;
            sheep.target = {
                x: Math.min(width - 70 * S, Math.max(70 * S, x)),
                y: Math.min(height - 120 * S, Math.max(70 * S, y)),
            };
        }
    }

    // Keeps sheep in the same place on the field when the toy changes size.
    scale(sx, sy) {
        for (const sheep of this.sheep) {
            sheep.x *= sx;
            sheep.y *= sy;
        }
    }

    // Back to front, so nearer sheep overlap farther ones.
    inDrawingOrder() {
        return [...this.sheep].sort((a, b) => a.y - b.y);
    }
}

// Pushes two overlapping sheep apart, half each.
function separate(a, b, S) {
    const gap = a.radius(S) + b.radius(S);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) > gap || Math.abs(dy) > gap) return;
    const d = Math.hypot(dx, dy);
    if (d >= gap || d < 0.001) return;
    const half = (gap - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * half;
    a.y -= ny * half;
    b.x += nx * half;
    b.y += ny * half;
}
