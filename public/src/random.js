// Random numbers that can be replayed: the same seed always lays out the same field.
export function seeded(seed) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        next,
        range: (low, high) => low + next() * (high - low),
        int: (low, high) => Math.floor(low + next() * (high - low + 1)), // both ends included
        chance: (p) => next() < p,
    };
}

// Today's date as a seed, so everyone gets the same daily field: 6 Dec 2026 → 20261206.
export function todaysSeed(date = new Date()) {
    return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

// Today's date as text for saving the day's best time, on the same local calendar as the seed.
export const todaysKey = (date = new Date()) => String(todaysSeed(date));

export const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
