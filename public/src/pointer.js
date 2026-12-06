const HOLD = 320; // ms of holding still that counts as a hold, not a tap
const STILL = 10; // px of movement still counted as holding still

// Where the pointer is over the canvas, and what it's doing: a tap, a hold, or just moving.
export class Pointer {
    constructor(canvas, { tap, holdStart, holdEnd, press }) {
        this.x = 0;
        this.y = 0;
        this.inside = false;
        this.holding = false;
        let start = null;
        let timer = 0;

        const place = (event) => {
            const box = canvas.getBoundingClientRect();
            this.x = event.clientX - box.left;
            this.y = event.clientY - box.top;
        };
        const cancelHold = () => {
            clearTimeout(timer);
            if (this.holding) holdEnd();
            this.holding = false;
        };

        canvas.addEventListener("pointermove", (event) => {
            place(event);
            this.inside = true;
            if (start && !this.holding && Math.hypot(this.x - start.x, this.y - start.y) > STILL) {
                clearTimeout(timer);
                start.moved = true;
            }
        });
        canvas.addEventListener("pointerdown", (event) => {
            place(event);
            this.inside = true;
            press();
            start = { x: this.x, y: this.y, moved: false };
            timer = setTimeout(() => {
                this.holding = true;
                holdStart();
            }, HOLD);
            try {
                canvas.setPointerCapture(event.pointerId);
            } catch {
                // Fine without: the pointer just stops being tracked outside the canvas.
            }
        });
        canvas.addEventListener("pointerup", () => {
            if (start && !start.moved && !this.holding) tap();
            cancelHold();
            start = null;
        });
        canvas.addEventListener("pointercancel", () => {
            cancelHold();
            start = null;
        });
        canvas.addEventListener("pointerleave", (event) => {
            if (event.pointerType === "mouse") this.inside = false;
        });
    }
}
