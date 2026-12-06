const TOGETHER = 3; // seconds apart that still counts as the lamb and its mum going in together

// One go at a field: the clock, what happened along the way, and the result once it's done.
export class Round {
    constructor() {
        this.time = 0;
        this.running = false; // the clock starts when the dog first moves
        this.done = false;
        this.result = null;
        this.sinceDone = 0;
        this.carded = false;
        this.barks = 0;
        this.bolted = false; // some sheep ran off in a panic
        this.firstIn = null;
        this.lastInDuringGust = false;
        this.entered = new Map(); // sheep → time it got into its pen
    }

    tick(dt) {
        if (this.running && !this.done) this.time += dt;
        if (this.done) this.sinceDone += dt;
    }

    // A sheep got into the right pen. Returns true if it's the first one this round.
    enter(sheep, gusting) {
        this.entered.set(sheep, this.time);
        this.lastInDuringGust = gusting;
        if (this.firstIn) return false;
        this.firstIn = sheep;
        return true;
    }

    // Both the lamb and its mum are in, close enough together in time.
    together(lamb) {
        const { entered } = this;
        if (!lamb || !entered.has(lamb) || !entered.has(lamb.mum)) return false;
        return Math.abs(entered.get(lamb) - entered.get(lamb.mum)) < TOGETHER;
    }
}
