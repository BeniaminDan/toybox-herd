import { Herd } from "./herd.js";
import { RATIO } from "./canvas.js";

const BARKS = [1, 2, 3, 4].map((n) => `sounds/bark-${n}.mp3`);

const canvas = document.getElementById("field");
const ctx = canvas.getContext("2d");
const game = new Herd(document.body, canvas, { barks: BARKS });

// Keeps the canvas as sharp as the screen, and tells the game its new size.
function fit() {
    canvas.width = Math.round(innerWidth * RATIO);
    canvas.height = Math.round(innerHeight * RATIO);
    game.resize(innerWidth, innerHeight);
}

let last = performance.now();
function frame(now) {
    const seconds = Math.min(0.05, (now - last) / 1000); // a long pause doesn't fling everything
    last = now;
    ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
    game.frame(seconds);
    requestAnimationFrame(frame);
}

addEventListener("resize", fit);
fit();
requestAnimationFrame(frame);
