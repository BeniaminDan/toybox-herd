import { createToybar } from "../vendor/toybar/index.js";
import { clamp } from "./maths.js";
import { seeded, freshSeed, todaysSeed, todaysKey } from "./random.js";
import { Field } from "./field.js";
import { Flock } from "./flock.js";
import { Dog } from "./dog.js";
import { Bunny } from "./bunny.js";
import { Birds } from "./birds.js";
import { Wind } from "./wind.js";
import { Sky } from "./sky.js";
import { Effects } from "./effects.js";
import { FarmSound } from "./sound.js";
import { Pointer } from "./pointer.js";
import { Saved } from "./saved.js";
import { Badges } from "./badges.js";
import { Panels, formatTime } from "./panels.js";
import { Round } from "./round.js";

const SIZES = [12, 24, 48];
const BASE_SIZE = 520; // px; on a screen this size things are drawn at their natural size
const BARK_REACH = 230; // px a bark carries
const BARK_REST = 0.8; // seconds between barks, however fast the taps come
const CARD_DELAY = 0.9; // seconds between the last sheep getting in and the card showing
const BOLTING = 0.9; // fear at which a sheep counts as bolting

const HELP = [
    "Move to be the sheepdog. Creep up slowly to nudge the flock along; rush in and they scatter.",
    "Tap to bark. Hold still to whistle him down, and the flock settles.",
    "Get every sheep in and the gate shuts behind them. Some fields have two pens: white sheep in one, black in the other.",
    "Left alone, the sheep slowly spread out to graze.",
];

// Vibration patterns, in ms, for phones.
const BUZZ = { bark: 25, inside: 8, gate: 15, win: [30, 50, 30, 50, 90], badge: [12, 40, 12] };

// Where each best time is kept.
const bestKey = (flock, daily) => (daily ? `today-${todaysKey()}-${flock}` : `fields-${flock}`);

// Three stars for beating par, two for under double par, one for finishing at all.
function starsFor(time, par) {
    if (time < par) return 3;
    return time < par * 2 ? 2 : 1;
}

// The game: a field, a flock, a dog, and everything that happens between them.
// Sizes are in CSS pixels; S scales drawings and distances to the screen.
export class Herd {
    // `barks` lists the addresses of the bark recordings.
    constructor(host, canvas, { barks = [] } = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.W = 0;
        this.H = 0;
        this.S = 1;
        this.clock = 0;
        this.flockSize = 24;
        this.number = 1; // which field this is
        this.daily = false;
        this.streak = 0; // fields finished in a row
        this.audible = true;
        this.shown = "";
        this.touchScreen = matchMedia("(pointer: coarse)").matches;
        this.round = new Round();

        this.sound = new FarmSound(barks);
        this.saved = new Saved();
        this.badges = new Badges(this.saved);
        // Once a card has opened, the "how to play" line has done its job.
        this.panels = new Panels(host, () => this.bar.hint(""));
        this.flock = new Flock();
        this.dog = new Dog();
        this.bunny = new Bunny();
        this.birds = new Birds();
        this.wind = new Wind();
        this.sky = new Sky();
        this.effects = new Effects();
        this.pointer = new Pointer(canvas, {
            press: () => this.sound.wake(),
            tap: () => this.tap(),
            holdStart: () => this.whistle(true),
            holdEnd: () => this.whistle(false),
        });
        this.bar = this.makeToolbar(host);
        this.flockSize = this.bar.get("flock"); // the toolbar may remember or be told a size
        this.sound.set(this.bar.get("sound") === true);
    }

    makeToolbar(host) {
        const bar = createToybar(host, {
            name: "Herd",
            hint: "Herd the sheep into **the pen**",
            help: HELP,
            url: "https://herd.beniamindan.com/",
            backdrop: this.canvas,
            remember: true,
            readAddress: true,
            system: ["home", "sound", "help", "fullscreen", "share"],
            soundOn: true,
            items: [
                {
                    type: "choice",
                    id: "flock",
                    label: "Sheep",
                    value: this.flockSize,
                    options: SIZES.map((n) => ({ value: n, label: `${n} sheep` })),
                },
                { type: "sep" },
                { type: "readout", id: "status", value: "", variant: "tag" },
                { type: "action", id: "out", label: "Let them out", variant: "ghost" },
                { type: "action", id: "diary", label: "Diary", variant: "ghost" },
            ],
        });
        bar.on("flock", (size) => this.askToChangeFlock(size));
        bar.on("out", () => this.letOut());
        bar.on("diary", () => this.openDiary());
        bar.on("sound", (on) => this.sound.set(on));
        return bar;
    }

    get sheep() {
        return this.flock.sheep;
    }

    get won() {
        return this.round.done;
    }

    get whistling() {
        return this.dog.lying;
    }

    // Only the toy you're looking at makes noise. A page with several toys sets this.
    setAudible(audible) {
        this.audible = audible;
    }

    say(name, ...args) {
        if (this.audible) this.sound[name](...args);
    }

    buzz(kind) {
        if (this.touchScreen) navigator.vibrate?.(BUZZ[kind]);
    }

    // ---- Fields ----

    newField({ next = false, daily = false } = {}) {
        if (next && !this.daily) this.number++;
        this.daily = daily;
        this.seed = daily ? todaysSeed() * 7 + this.flockSize : freshSeed();
        this.layField();
        this.flock.spawn(this.field, seeded(this.seed + 1));
        this.sky.setField(this.number, daily);
        this.round = new Round();
        this.bunny = new Bunny();
        this.panels.close();
        this.refresh();
    }

    // The same seed lays out the same field, so this also redraws it after a resize.
    layField() {
        const { W: width, H: height, S, flockSize: flock, number, daily } = this;
        this.field = new Field({ width, height, S, flock, number, daily, rng: seeded(this.seed) });
    }

    askToChangeFlock(size) {
        if (size === this.flockSize) return;
        if (!this.round.running || this.won) {
            this.changeFlock(size);
            return;
        }
        // Changing the flock starts the field over, so check first.
        this.bar.set("flock", this.flockSize);
        this.panels.confirm(`Start over with ${size} sheep?`, "This field will be set up again from the start.", {
            yesLabel: "Start over",
            noLabel: "Keep herding",
            yes: () => this.changeFlock(size),
        });
    }

    changeFlock(size) {
        this.flockSize = size;
        this.bar.set("flock", size);
        this.streak = 0;
        this.newField({ daily: this.daily });
    }

    letOut() {
        this.flock.letOut(this.field);
        for (const pen of this.field.pens) pen.shutting = false;
        this.round = new Round();
        this.panels.close();
        this.refresh();
    }

    openDiary() {
        this.panels.diary({
            best: SIZES.map((n) => [`${n} sheep`, this.saved.best(bestKey(n, false))]),
            today: this.saved.best(bestKey(this.flockSize, true)),
            penned: this.saved.penned,
            badges: this.badges.list(),
            earned: this.badges.earned,
            onToday: () => this.newField({ daily: true }),
        });
    }

    // ---- Input ----

    tap() {
        if (this.panels.open) return;
        if (this.won && this.round.result) this.showCard();
        else if (this.dog.seen) this.bark();
    }

    bark() {
        const { dog, S } = this;
        if (dog.sinceBark < BARK_REST) return;
        dog.sinceBark = 0;
        this.round.barks++;
        this.effects.bark(dog);
        this.birds.scatter(dog);
        this.say("bark", dog.x / this.W);
        this.buzz("bark");
        // Everyone on the dog's side of the fence and in earshot gets a fright.
        const reach = BARK_REACH * S;
        for (const sheep of this.sheep) {
            const away = Math.hypot(sheep.x - dog.x, sheep.y - dog.y);
            if (away < reach && sheep.pen === dog.pen) sheep.startle(1 - (away / reach) * 0.6);
        }
    }

    whistle(down) {
        if (down && this.panels.open) return;
        this.dog.lying = down;
        this.say("whistle", down);
        if (down) this.effects.add("note", this.dog.x, this.dog.y - 14 * this.S);
    }

    // ---- Each frame ----

    resize(width, height) {
        const first = !this.W;
        const sx = width / (this.W || width);
        const sy = height / (this.H || height);
        this.W = width;
        this.H = height;
        this.S = clamp(Math.min(width, height) / BASE_SIZE, 0.7, 1.35);
        this.effects.S = this.S;
        if (first) {
            this.newField();
            return;
        }
        this.layField();
        this.flock.scale(sx, sy);
        for (const sheep of this.sheep) this.field.collide(sheep, sheep.radius(this.S));
    }

    frame(dt) {
        this.clock += dt;
        this.update(dt);
        this.draw();
    }

    update(dt) {
        const { dog, round } = this;
        if (dog.update(this, this.pointer, dt) && !this.won) this.bark();
        if (dog.speed > 20 && !this.won) round.running = true;
        this.moveSheep(dt);

        if (this.bunny.update(this, dt) === "caught") this.caughtBunny();
        this.birds.update(this, dt);
        if (this.wind.update(dt) === "gust") this.gust();
        this.sky.update(dt);
        this.field.update(dt);
        this.effects.update(dt);

        round.tick(dt);
        if (this.sheep.some((sheep) => sheep.fear > BOLTING)) round.bolted = true;
        if (!this.won && round.running && this.flock.home) this.finish();
        if (this.won) this.celebrate(dt);
        this.refresh();
    }

    moveSheep(dt) {
        const { field, S } = this;
        for (const sheep of this.sheep) sheep.think(this, dt);
        for (const sheep of this.sheep) sheep.move(dt);
        this.flock.bump(S, this.dog);
        for (const sheep of this.sheep) {
            field.collide(sheep, sheep.radius(S));
            sheep.settle(this, dt);
            this.notice(sheep, field.penAt(sheep.x, sheep.y));
        }
    }

    // A sheep stepping into or out of a pen.
    notice(sheep, pen) {
        const was = sheep.pen;
        sheep.pen = pen;
        if (!pen || pen === was || sheep.target || this.won) return;
        const where = sheep.x / this.W;
        if (!pen.wants(sheep)) {
            this.say("inside", 0, where, true);
            return;
        }
        this.say("inside", this.flock.penned, where, sheep.black);
        this.effects.add("spark", sheep.x, sheep.y - 10 * this.S);
        this.buzz("inside");
        const first = this.round.enter(sheep, this.wind.strength > 0.3);
        if (first && sheep.black) this.award("black-first");
        if (this.round.together(this.flock.lamb)) this.award("family");
    }

    caughtBunny() {
        const { bunny, S } = this;
        this.effects.add("puff", bunny.x, bunny.y);
        for (const shift of [-8, 0, 8]) this.effects.add("spark", bunny.x + shift * S, bunny.y - 6 * S);
        this.say("boing", bunny.x / this.W);
        this.buzz("badge");
        if (!this.award("bunny")) this.bar.toast("Got the rabbit!");
    }

    // Pale streaks race across the field with the gust.
    gust() {
        const { W, H, wind } = this;
        const upwind = wind.angle + Math.PI;
        this.say("gust");
        for (let k = 0; k < 14; k++) {
            const x = W / 2 + Math.cos(upwind) * W * 0.6 + (Math.random() - 0.5) * W;
            const y = H / 2 + Math.sin(upwind) * H * 0.6 + (Math.random() - 0.5) * H;
            this.effects.add("streak", x, y, { angle: wind.angle, age: -Math.random() * 2.5 });
        }
    }

    // Badges won at the end of a field go on its card; ones won mid-field pop up at once.
    // Returns how many were new.
    award(when, results) {
        const won = this.badges.check(when, results);
        for (const badge of won) {
            this.say("badge");
            this.buzz("badge");
            if (this.round.result) this.round.result.badges.push(badge);
            else this.panels.badgeWon(badge);
        }
        return won.length;
    }

    // ---- The reward ----

    finish() {
        const { round, flockSize: flock, daily } = this;
        round.done = true;
        const stars = starsFor(round.time, flock * (this.field.sorting ? 4 : 2.5));
        const key = bestKey(flock, daily);
        const old = this.saved.best(key);
        const record = this.saved.offerBest(key, round.time) && old !== null;
        if (!daily) this.streak++;
        this.saved.addPenned(flock);
        round.result = {
            number: this.number,
            daily,
            sorting: this.field.sorting,
            night: this.sky.night,
            flock,
            time: round.time,
            stars,
            best: Math.min(old ?? Infinity, round.time),
            record,
            barks: round.barks,
            bolted: round.bolted,
            streak: this.streak,
            gustAtEnd: round.lastInDuringGust,
            badges: [],
        };
        this.say("fanfare", stars);
        this.buzz("win");
        this.award("done", round.result);
    }

    celebrate(dt) {
        const { round, S } = this;
        if (round.sinceDone > CARD_DELAY && !round.carded) {
            round.carded = true;
            this.showCard();
        }
        for (const pen of this.field.pens) {
            if (pen.shutting || !pen.clearToShut(this.sheep, this.dog)) continue;
            pen.shutting = true;
            this.say("clack", pen.gate.mid.x / this.W);
            this.buzz("gate");
        }
        // Happy hops, and for a few seconds hearts drifting up from the flock.
        for (const sheep of this.sheep) if (sheep.pen && !sheep.hop && Math.random() < dt * 0.9) sheep.hop = 0.35;
        if (round.sinceDone < 4 && Math.random() < dt * 5) {
            const sheep = this.sheep[Math.floor(Math.random() * this.sheep.length)];
            this.effects.add("heart", sheep.x, sheep.y - 10 * S);
        }
    }

    showCard() {
        this.panels.finished(this.round.result, { onNext: () => this.newField({ next: true }) });
    }

    // The readout shows the count while herding (so it only bounces when a sheep gets in)
    // and the time once the field is done.
    status() {
        if (this.won) return `Done · ${formatTime(this.round.time)}`;
        return `${this.daily ? "Today · " : ""}${this.flock.penned} / ${this.flockSize} penned`;
    }

    refresh() {
        const text = this.status();
        if (text === this.shown) return;
        this.shown = text;
        this.bar.set("status", text);
    }

    draw() {
        const { ctx, field, W, H, S } = this;
        ctx.save();
        ctx.translate(...this.effects.offset());
        ctx.drawImage(field.ground, 0, 0, W, H);
        this.sky.drawClouds(ctx, W, H);
        this.effects.draw(ctx, { under: true });
        for (const sheep of this.flock.inDrawingOrder()) sheep.draw(ctx, S);
        this.bunny.draw(ctx, S);
        this.dog.draw(ctx, S, this.clock);
        ctx.drawImage(field.top, 0, 0, W, H);
        for (const pen of field.pens) pen.drawGate(ctx);
        this.birds.draw(ctx, S);
        this.effects.draw(ctx, { under: false });
        ctx.restore();
        this.sky.drawLight(ctx, W, H, this.clock);
        for (const pen of field.pens) pen.drawLamp(ctx, this.sky.lamp);
    }
}
