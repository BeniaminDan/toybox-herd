import { TAU } from "./maths.js";

const CALM = [22, 45]; // seconds between gusts
const GUST = 4.5; // seconds a gust lasts

// Now and then a gust sweeps the field and makes the flock jumpy.
export class Wind {
    constructor() {
        this.strength = 0;
        this.angle = 0;
        this.wait = CALM[0] + Math.random() * 10;
        this.age = -1;
    }

    // Returns "gust" on the frame one starts.
    update(dt) {
        if (this.age >= 0) {
            this.age += dt;
            // Swells in, then dies away.
            this.strength = Math.sin(Math.min(1, this.age / GUST) * Math.PI);
            if (this.age > GUST) {
                this.age = -1;
                this.strength = 0;
                this.wait = CALM[0] + Math.random() * (CALM[1] - CALM[0]);
            }
            return null;
        }
        this.wait -= dt;
        if (this.wait > 0) return null;
        this.age = 0;
        this.angle = Math.random() * TAU;
        return "gust";
    }

    // The little shove a gust gives anything standing in the open.
    push(S) {
        const force = this.strength * 30 * S;
        return { x: Math.cos(this.angle) * force, y: Math.sin(this.angle) * force };
    }
}
