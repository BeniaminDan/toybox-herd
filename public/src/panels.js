import { rosette, ROSETTE_DEFS } from "./rosette.js";

// The cards that open over the field: the end of a field, "start over?", the diary, and the
// little pop-up when a badge is won. They're plain HTML, styled by the page (.herd-*), so
// they stay sharp and keyboard friendly.

const STAR =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
const CONFETTI = ["#f2c14e", "#f78154", "#b4436c", "#3e7cb1", "#7fb069"];
const POP_TIME = 3200; // ms a badge pop-up stays
const SHORT = 520; // px of height below which cards get more room at the top

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(label, solid, onClick) {
    const node = el("button", `herd-button${solid ? " solid" : ""}`, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
}

// A row of two buttons, the main one last; both close the card before doing their thing.
function actions(panels, [quietLabel, onQuiet], [mainLabel, onMain]) {
    const row = el("div", "herd-actions");
    row.append(
        button(quietLabel, false, () => (panels.close(), onQuiet())),
        button(mainLabel, true, () => (panels.close(), onMain())),
    );
    return row;
}

function badgeTile(badge, earned) {
    const tile = el("li", `herd-badge${earned ? "" : " locked"}`);
    tile.title = earned ? `${badge.name}: ${badge.text}` : badge.text;
    tile.innerHTML = rosette(badge, earned);
    tile.append(el("b", "", earned ? badge.name : "???"), el("span", "", badge.text));
    return tile;
}

// 83.4 seconds → "1:23".
export const formatTime = (seconds) =>
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const nothing = () => {};

export class Panels {
    constructor(host, onOpen = nothing) {
        this.onOpen = onOpen;
        this.layer = el("div", "herd-layer");
        this.layer.innerHTML = ROSETTE_DEFS;
        host.append(this.layer);
        this.card = null;
        this.pops = el("div", "herd-pops");
        this.layer.append(this.pops);
        // Taps on a card shouldn't also bark at the sheep underneath.
        this.layer.addEventListener("pointerdown", (event) => event.stopPropagation());
        // On short screens the cards get a little more of the height.
        new ResizeObserver(() => this.layer.classList.toggle("short", this.layer.clientHeight < SHORT)).observe(
            this.layer,
        );
    }

    get open() {
        return this.card !== null;
    }

    #show(card) {
        this.close();
        this.card = card;
        this.layer.append(card);
        this.onOpen();
        requestAnimationFrame(() => card.classList.add("shown"));
        card.querySelector(".herd-button.solid")?.focus({ preventScroll: true });
    }

    close() {
        this.card?.remove();
        this.card = null;
    }

    // Bits of coloured paper flying out from the middle of an element.
    confetti(around) {
        const box = around.getBoundingClientRect();
        const layer = this.layer.getBoundingClientRect();
        const burst = el("div", "herd-burst");
        burst.style.left = `${box.left - layer.left + box.width / 2}px`;
        burst.style.top = `${box.top - layer.top + box.height / 2}px`;
        for (let k = 0; k < 22; k++) {
            const bit = el("i");
            const angle = Math.random() * Math.PI * 2;
            const reach = 50 + Math.random() * 70;
            bit.style.background = CONFETTI[k % CONFETTI.length];
            bit.style.setProperty("--x", `${Math.cos(angle) * reach}px`);
            bit.style.setProperty("--y", `${Math.sin(angle) * reach - 30}px`);
            burst.append(bit);
        }
        this.layer.append(burst);
        setTimeout(() => burst.remove(), 1000);
    }

    // A badge won in the middle of a field: the rosette pops in at the top for a moment.
    badgeWon(badge) {
        const pop = el("div", "herd-pop");
        pop.setAttribute("role", "status");
        const art = el("div", "herd-pop-art");
        art.innerHTML = rosette(badge, true);
        const words = el("div", "herd-pop-words");
        words.append(el("p", "herd-eyebrow", "// new badge"), el("b", "", badge.name), el("span", "", badge.text));
        pop.append(art, words);
        this.pops.append(pop);
        requestAnimationFrame(() => {
            pop.classList.add("shown");
            setTimeout(() => this.confetti(art), 450);
        });
        setTimeout(() => {
            pop.classList.remove("shown");
            setTimeout(() => pop.remove(), 400);
        }, POP_TIME);
    }

    // The end of a field: time, stars, best, any new badges, and what next.
    finished(result, { onNext, onStay = nothing }) {
        const card = el("div", `herd-card${result.badges.length ? " has-won" : ""}`);
        card.setAttribute("role", "dialog");
        const main = el("div", "herd-end-main");
        main.append(el("p", "herd-eyebrow", result.daily ? "// today's field" : `// field ${result.number}`));
        const title = el("h2", "herd-title", "All in, ");
        title.append(el("b", "", result.sorting ? "all sorted!" : "good dog!"));
        main.append(title);

        const stars = el("div", "herd-stars");
        stars.setAttribute("aria-label", `${result.stars} of 3 stars`);
        for (let i = 0; i < 3; i++) {
            const star = el("span", i < result.stars ? "lit" : "");
            star.innerHTML = STAR;
            star.style.animationDelay = `${0.35 + i * 0.25}s`;
            stars.append(star);
        }
        main.append(stars);
        const best = result.record ? "new best!" : `best ${formatTime(result.best)}`;
        main.append(el("p", "herd-facts", `${result.flock} sheep · ${formatTime(result.time)} · ${best}`));
        card.append(main);

        if (result.badges.length) {
            const won = el("ul", "herd-won");
            result.badges.forEach((badge, i) => {
                const tile = badgeTile(badge, true);
                tile.style.animationDelay = `${1.1 + i * 0.3}s`;
                won.append(tile);
            });
            const side = el("div", "herd-end-won");
            side.append(el("p", "herd-won-label", result.badges.length > 1 ? "New badges" : "New badge"), won);
            card.append(side);
            setTimeout(() => this.card === card && this.confetti(won), 1300);
        }
        main.append(
            actions(this, ["Stay a while", onStay], [result.daily ? "Back to the fields" : "Next field", onNext]),
        );
        this.#show(card);
    }

    confirm(question, detail, { yesLabel, noLabel, yes, no = nothing }) {
        const card = el("div", "herd-card");
        card.setAttribute("role", "alertdialog");
        card.append(
            el("h2", "herd-title small", question),
            el("p", "herd-detail", detail),
            actions(this, [noLabel, no], [yesLabel, yes]),
        );
        this.#show(card);
    }

    // Best times, today's field, and every badge pinned on a cork board, won or not.
    diary({ best, today, penned, badges, earned, onToday, onClose = nothing }) {
        const card = el("div", "herd-card wide");
        card.setAttribute("role", "dialog");
        const side = el("div", "herd-diary-side");
        side.append(el("p", "herd-eyebrow", "// the shepherd's diary"));
        const title = el("h2", "herd-title", "Your ");
        title.append(el("b", "", "farm book"));
        side.append(title);

        const times = el("dl", "herd-times");
        for (const [label, seconds] of [...best, ["Today", today]]) {
            const row = el("div");
            row.append(el("dt", "", label), el("dd", "", seconds === null ? "–" : formatTime(seconds)));
            times.append(row);
        }
        side.append(times, el("p", "herd-facts", `${penned} sheep penned so far`));
        card.append(side);

        const board = el("div", "herd-board");
        const progress = el("div", "herd-progress");
        const bar = el("span", "herd-progress-bar");
        const fill = el("i");
        fill.style.width = `${(earned / badges.length) * 100}%`;
        bar.append(fill);
        progress.append(el("span", "", `${earned} of ${badges.length}`), bar, el("span", "", "collected"));
        const grid = el("ul", "herd-badges");
        for (const badge of badges) grid.append(badgeTile(badge, badge.earned));
        board.append(progress, grid);
        card.append(board);

        side.append(actions(this, ["Close", onClose], ["Play today's field", onToday]));
        this.#show(card);
    }
}
