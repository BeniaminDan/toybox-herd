import { clamp } from "./maths.js";

const SCALE = [523, 587, 659, 784, 880]; // C major pentatonic, from C5

// Every sound in the toy. The barks are short recordings of a real dog; everything else is
// made on the fly. Nothing plays until sound is switched on.
export class FarmSound {
    #audio = null;
    #master = null;
    #barkFiles;
    #barks = [];
    #voices = 0; // bleats playing right now, so a big flock doesn't drown everything
    on = false;

    constructor(barkFiles = []) {
        this.#barkFiles = barkFiles;
    }

    set(on) {
        this.on = on;
        if (on) this.#ready();
    }

    // Browsers only start audio after a tap, so the first one wakes it up.
    wake() {
        this.#ready();
    }

    #ready() {
        if (!this.on) return null;
        try {
            if (!this.#audio) {
                this.#audio = new AudioContext();
                this.#master = this.#audio.createGain();
                this.#master.gain.value = 0.75;
                this.#master.connect(this.#audio.destination);
                this.#loadBarks();
            }
            if (this.#audio.state === "suspended") this.#audio.resume();
            return this.#audio;
        } catch {
            return null;
        }
    }

    async #loadBarks() {
        for (const file of this.#barkFiles) {
            try {
                this.#barks.push(await this.#audio.decodeAudioData(await readFile(file)));
            } catch {
                // A missing take just means fewer takes to pick from.
            }
        }
    }

    // A gain for one sound, placed left or right by where it happened (0 to 1).
    #out(where, at) {
        const audio = this.#audio;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        const pan = audio.createStereoPanner();
        pan.pan.value = clamp(where * 2 - 1, -1, 1) * 0.7;
        gain.connect(pan).connect(this.#master);
        return gain;
    }

    #filter(type, frequency, q) {
        const f = this.#audio.createBiquadFilter();
        f.type = type;
        f.frequency.value = frequency;
        f.Q.value = q;
        return f;
    }

    #noise(seconds) {
        const audio = this.#audio;
        const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        return source;
    }

    // A plucked note: a triangle with a quiet octave above, fading fast.
    #pluck(freq, at, loud, where = 0.5, long = 0.5) {
        const gain = this.#out(where, at);
        for (const [mult, type, level] of [
            [1, "triangle", 1],
            [2, "sine", 0.3],
        ]) {
            const tone = this.#audio.createOscillator();
            tone.type = type;
            tone.frequency.value = freq * mult;
            const mix = this.#audio.createGain();
            mix.gain.value = level;
            tone.connect(mix).connect(gain);
            tone.start(at);
            tone.stop(at + long + 0.05);
        }
        gain.gain.exponentialRampToValueAtTime(loud, at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    }

    // "Meh-eh-eh": a buzzy voice through mouth-like filters, with the wobble that makes it a bleat.
    bleat(where, pitch, scared) {
        const audio = this.#ready();
        if (!audio || this.#voices > 3) return;
        const t = audio.currentTime + 0.01;
        const long = 0.45 + Math.random() * 0.35 - scared * 0.12;
        const base = 300 * pitch * (1 + scared * 0.15);
        const voice = audio.createOscillator();
        voice.type = "sawtooth";
        voice.frequency.setValueAtTime(base * 1.05, t);
        voice.frequency.linearRampToValueAtTime(base * 1.12, t + long * 0.25);
        voice.frequency.linearRampToValueAtTime(base * 0.9, t + long);
        const wobble = audio.createOscillator();
        wobble.frequency.value = 9 + Math.random() * 4;
        const depth = audio.createGain();
        depth.gain.value = 0.45;
        const shaped = audio.createGain();
        shaped.gain.value = 0.55;
        wobble.connect(depth).connect(shaped.gain);
        for (const [freq, q, level] of [
            [750, 5, 1],
            [1700, 7, 0.55],
            [2900, 9, 0.2],
        ]) {
            const mix = audio.createGain();
            mix.gain.value = level;
            voice
                .connect(this.#filter("bandpass", freq * (0.95 + pitch * 0.05), q))
                .connect(mix)
                .connect(shaped);
        }
        const gain = this.#out(where, t);
        shaped.connect(gain);
        const loud = 0.16 + scared * 0.08;
        gain.gain.exponentialRampToValueAtTime(loud, t + 0.05);
        gain.gain.setValueAtTime(loud, t + long * 0.7);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
        voice.start(t);
        wobble.start(t);
        voice.stop(t + long + 0.05);
        wobble.stop(t + long + 0.05);
        this.#voices++;
        voice.onended = () => this.#voices--;
    }

    // A bark from across the field: a recorded take, softened, with a little echo off the
    // far side. Sometimes two in a row.
    bark(where) {
        const audio = this.#ready();
        if (!audio || !this.#barks.length) return;
        const times = Math.random() < 0.35 ? 2 : 1;
        const take = Math.floor(Math.random() * this.#barks.length);
        for (let k = 0; k < times; k++) {
            const at = audio.currentTime + 0.01 + k * (0.22 + Math.random() * 0.05);
            const play = audio.createBufferSource();
            play.buffer = this.#barks[(take + k) % this.#barks.length];
            play.playbackRate.value = (0.97 + Math.random() * 0.06) * (k ? 0.97 : 1);
            const muffle = this.#filter("lowpass", 2200, 0.7);
            const echo = audio.createDelay(0.5);
            echo.delayTime.value = 0.14;
            const fade = audio.createGain();
            fade.gain.value = 0.28;
            const gain = this.#out(where, at);
            gain.gain.setValueAtTime(0.6, at);
            play.connect(muffle).connect(gain);
            muffle.connect(echo).connect(fade).connect(echo);
            fade.connect(gain);
            play.start(at);
        }
    }

    // The shepherd's whistle: "lie down" falls, "walk on" rises.
    whistle(down) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const long = down ? 0.7 : 0.35;
        const tone = audio.createOscillator();
        const [from, peak, to] = down ? [2300, 2900, 1900] : [1900, 2200, 3000];
        tone.frequency.setValueAtTime(from, t);
        tone.frequency.linearRampToValueAtTime(peak, t + long * 0.3);
        tone.frequency.linearRampToValueAtTime(to, t + long);
        const breath = this.#noise(long);
        const gain = this.#out(0.5, t);
        tone.connect(gain);
        const airy = audio.createGain();
        airy.gain.value = 0.06;
        breath
            .connect(this.#filter("bandpass", 2600, 2))
            .connect(airy)
            .connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.09, t + 0.04);
        gain.gain.setValueAtTime(0.09, t + long - 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
        tone.start(t);
        breath.start(t);
        tone.stop(t + long + 0.02);
        breath.stop(t + long + 0.02);
    }

    // The bellwether's bell: a few clangy partials.
    bell(where) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const gain = this.#out(where, t);
        for (const [freq, level] of [
            [1180, 1],
            [1830, 0.5],
            [2650, 0.25],
        ]) {
            const tone = audio.createOscillator();
            tone.frequency.value = freq * (0.98 + Math.random() * 0.04);
            const mix = audio.createGain();
            mix.gain.value = level;
            tone.connect(mix).connect(gain);
            tone.start(t);
            tone.stop(t + 0.45);
        }
        gain.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    }

    // One note per sheep that gets in, climbing the scale as the pen fills.
    inside(count, where, low) {
        const audio = this.#ready();
        if (!audio) return;
        const octave = Math.min(4, 2 ** Math.floor(count / SCALE.length));
        const freq = SCALE[count % SCALE.length] * octave * (low ? 0.5 : 1);
        this.#pluck(Math.min(freq, 3200), audio.currentTime + 0.01, 0.09, where, 0.45);
    }

    // The gate swinging shut: a wooden clack and a low thud.
    clack(where) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const knock = this.#noise(0.08);
        const gain = this.#out(where, t);
        knock.connect(this.#filter("bandpass", 700, 3)).connect(gain);
        const thud = audio.createOscillator();
        thud.frequency.setValueAtTime(150, t);
        thud.frequency.exponentialRampToValueAtTime(70, t + 0.12);
        thud.connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.5, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        knock.start(t);
        thud.start(t);
        knock.stop(t + 0.1);
        thud.stop(t + 0.18);
    }

    // A gust: noise that swells and sweeps.
    gust() {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const long = 4.5;
        const air = this.#noise(long);
        const sweep = this.#filter("bandpass", 300, 1.2);
        sweep.frequency.setValueAtTime(260, t);
        sweep.frequency.linearRampToValueAtTime(900, t + long * 0.5);
        sweep.frequency.linearRampToValueAtTime(300, t + long);
        const gain = this.#out(0.5, t);
        air.connect(sweep).connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.16, t + long * 0.45);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
        air.start(t);
        air.stop(t + long);
    }

    // The rabbit caught: a springy rising boing.
    boing(where) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const tone = audio.createOscillator();
        tone.type = "triangle";
        tone.frequency.setValueAtTime(380, t);
        tone.frequency.exponentialRampToValueAtTime(980, t + 0.18);
        const gain = this.#out(where, t);
        tone.connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        tone.start(t);
        tone.stop(t + 0.32);
    }

    // A new badge: four quick rising notes.
    badge() {
        const audio = this.#ready();
        if (!audio) return;
        const start = audio.currentTime + 0.02;
        [784, 988, 1175, 1568].forEach((freq, k) => this.#pluck(freq, start + k * 0.07, 0.08, 0.5, 0.7));
    }

    // A little tune for a full pen, then a ding for every star.
    fanfare(stars) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.05;
        const tune = [523, 659, 784, 1047, 784, 1047];
        tune.forEach((freq, k) => this.#pluck(freq, t + k * 0.09 + (k > 3 ? 0.08 : 0), 0.12, 0.5, 0.6));
        for (const freq of [523, 659, 784]) this.#pluck(freq, t + 0.66, 0.06, 0.5, 1.4); // a closing chord
        for (let k = 0; k < stars; k++) this.#pluck(1319 * 1.12 ** k, t + 1.25 + k * 0.28, 0.08, 0.35 + k * 0.15, 0.7);
    }
}

// The bytes of a sound file: from the page itself for a data: address, otherwise fetched.
async function readFile(address) {
    if (address.startsWith("data:")) {
        const text = atob(address.slice(address.indexOf(",") + 1));
        return Uint8Array.from(text, (c) => c.charCodeAt(0)).buffer;
    }
    const response = await fetch(address);
    if (!response.ok) throw new Error(`${address}: ${response.status}`);
    return response.arrayBuffer();
}
