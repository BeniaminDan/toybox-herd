// A small picture for each badge, drawn on a 48 × 48 grid. Each takes the badge's main
// colour and a second colour, and returns plain SVG (no style attributes, so it passes
// a strict content security policy).

const star = (cx, cy, r) =>
    Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const d = i % 2 ? r * 0.45 : r;
        return `${(cx + Math.cos(a) * d).toFixed(1)},${(cy + Math.sin(a) * d).toFixed(1)}`;
    }).join(" ");

// A sheep seen from the side: woolly body, dark head, ear and legs.
function sheep(wool, dark, eye) {
    return (
        `<g fill="${dark}"><rect x="13" y="31" width="3" height="9" rx="1.4"/><rect x="19" y="32" width="3" height="9" rx="1.4"/><rect x="25" y="32" width="3" height="9" rx="1.4"/><rect x="30" y="30" width="3" height="9" rx="1.4"/>` +
        `<ellipse cx="38" cy="21" rx="5.6" ry="6.6" transform="rotate(20 38 21)"/><ellipse cx="34.5" cy="15.5" rx="3.2" ry="1.6" transform="rotate(-25 34.5 15.5)"/></g>` +
        `<g fill="${wool}"><circle cx="13" cy="24" r="6.5"/><circle cx="20" cy="18.5" r="7.5"/><circle cx="28" cy="19" r="7"/><circle cx="16" cy="29" r="6"/><circle cx="25" cy="28" r="7"/><circle cx="31" cy="25" r="5.5"/></g>` +
        `<circle cx="39.5" cy="20" r="1.1" fill="${eye}"/>`
    );
}

const at = (x, y, scale, inner) => `<g transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`;

export const ICONS = {
    first: (c, two) => sheep(c, two, c),
    stars: (c) =>
        `<g fill="${c}"><polygon points="${star(24, 15, 9)}"/><polygon points="${star(12, 32, 6.5)}"/><polygon points="${star(36, 32, 6.5)}"/></g>`,
    quick: (c, two) =>
        `<circle cx="24" cy="27" r="14" fill="${c}"/><circle cx="24" cy="27" r="10.5" fill="${two}"/><rect x="21" y="7" width="6" height="5" rx="1.5" fill="${c}"/>` +
        `<path d="M24 27V19.5M24 27l5.5 3" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><path d="M4 22h6M2 28h7M5 34h5" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`,
    big: (c, two) =>
        at(-2, 6, 0.62, sheep(c, two, c)) + at(18, 4, 0.62, sheep(c, two, c)) + at(6, 18, 0.7, sheep(c, two, c)),
    quiet: (c, two) =>
        `<path d="M10 12h28a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H22l-8 7v-7h-4a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5z" fill="${c}"/>` +
        `<g fill="${two}"><circle cx="16" cy="23.5" r="2.5"/><circle cx="24" cy="23.5" r="2.5"/><circle cx="32" cy="23.5" r="2.5"/></g>` +
        `<path d="M8 40L40 8" stroke="${two}" stroke-width="7" stroke-linecap="round"/><path d="M8 40L40 8" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>`,
    gentle: (c, two) =>
        `<path d="M38 6C24 8 13 19 11 35l-3 7 4-4c13 1 23-8 27-22 1-4 0-7-1-10z" fill="${c}"/>` +
        `<path d="M33 13L14 36" stroke="${two}" stroke-width="2" stroke-linecap="round"/><path d="M26 22l6 1M22 27l6 1.5M18 31l5 1.5M29 17l5 .5" stroke="${two}" stroke-width="1.4" stroke-linecap="round"/>`,
    sorted: (c, two) =>
        `<g fill="none" stroke="${c}" stroke-width="3"><rect x="4" y="13" width="18" height="22" rx="2"/><rect x="26" y="13" width="18" height="22" rx="2"/></g>` +
        `<path d="M4 21v6M44 21v6" stroke="${two}" stroke-width="4"/><circle cx="13" cy="24" r="5" fill="${c}"/><circle cx="35" cy="24" r="5" fill="${two}" stroke="${c}" stroke-width="2"/>`,
    night: (c) =>
        `<path d="M30 6a17 17 0 1 0 12 26A14 14 0 0 1 30 6z" fill="${c}"/><polygon points="${star(36, 12.5, 3.2)}" fill="${c}"/><circle cx="41" cy="22" r="1.4" fill="${c}"/>`,
    daily: (c, two) =>
        `<rect x="7" y="10" width="34" height="31" rx="4" fill="${c}"/><path d="M15 6v8M33 6v8" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>` +
        `<rect x="11" y="14" width="26" height="3" rx="1.5" fill="${two}"/>` +
        at(10, 17, 0.55, sheep(two, two, c)),
    streak: (c) =>
        `<path d="M3 40h42" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/><g fill="${c}"><path d="M6 30l5 2-5 2z"/><path d="M14 25l6 2.5-6 2.5z"/><path d="M22 20l6 2.5-6 2.5z"/><path d="M30 15l6 2.5-6 2.5z"/><path d="M38 9l7 3-7 3z"/></g>` +
        `<path d="M6 40V30M14 40V25M22 40V20M30 40V15M38 40V9" stroke="${c}" stroke-width="2"/>`,
    wind: (c) =>
        `<g fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"><path d="M4 18h24a6 6 0 1 0-6-6"/><path d="M4 26h33a5.5 5.5 0 1 1-5.5 5.5"/><path d="M8 34h14"/></g>`,
    black: (c, two) =>
        sheep(c, c, two) +
        `<g transform="translate(22 24) scale(0.78) translate(-22 -24)" fill="${two}"><circle cx="13" cy="24" r="6.5"/><circle cx="20" cy="18.5" r="7.5"/><circle cx="28" cy="19" r="7"/><circle cx="16" cy="29" r="6"/><circle cx="25" cy="28" r="7"/><circle cx="31" cy="25" r="5.5"/></g>` +
        `<path d="M6 6l1.8 3.6 3.6 1-3.6 1L6 15.2l-1.8-3.6-3.6-1 3.6-1z" fill="${c}"/>`,
    family: (c, two) =>
        at(-2, 2, 0.78, sheep(c, two, c)) +
        at(25, 20, 0.5, sheep(c, two, c)) +
        `<path d="M37 6c1.4-2.6 4.6-2.6 5 0 .4-2.6 3.6-2.6 5 0-1.4 2.8-5 5.4-5 5.4s-3.6-2.6-5-5.4z" fill="${c}"/>`,
    bunny: (c, two) =>
        `<g fill="${c}"><ellipse cx="18" cy="13" rx="4.5" ry="11" transform="rotate(-12 18 13)"/><ellipse cx="30" cy="13" rx="4.5" ry="11" transform="rotate(12 30 13)"/><ellipse cx="24" cy="31" rx="13" ry="11.5"/></g>` +
        `<g fill="${two}"><ellipse cx="18" cy="13" rx="2" ry="7" transform="rotate(-12 18 13)"/><ellipse cx="30" cy="13" rx="2" ry="7" transform="rotate(12 30 13)"/><circle cx="19" cy="29" r="2"/><circle cx="29" cy="29" r="2"/><path d="M22 34.5h4l-2 2.2z"/></g>`,
};
