// What the toy remembers between visits: badges, best times, how many sheep have been penned.
// Storage can be missing or full (private windows, some embeds), so every call is allowed to fail.
const KEY = "herd";

export class Saved {
    constructor(storage = globalThis.localStorage) {
        this.storage = storage;
        this.data = { badges: [], best: {}, penned: 0, ...this.#read() };
    }

    #read() {
        try {
            return JSON.parse(this.storage?.getItem(KEY) ?? "{}") ?? {};
        } catch {
            return {};
        }
    }

    #write() {
        try {
            this.storage?.setItem(KEY, JSON.stringify(this.data));
        } catch {
            // Nothing to do: the toy still works, it just forgets.
        }
    }

    best(key) {
        return this.data.best[key] ?? null;
    }

    // Keeps a time if it beats the old one. Returns true for a new best.
    offerBest(key, seconds) {
        const old = this.best(key);
        if (old !== null && old <= seconds) return false;
        this.data.best[key] = Math.round(seconds * 10) / 10;
        this.#write();
        return true;
    }

    hasBadge(id) {
        return this.data.badges.includes(id);
    }

    addBadge(id) {
        if (this.hasBadge(id)) return false;
        this.data.badges.push(id);
        this.#write();
        return true;
    }

    addPenned(count) {
        this.data.penned += count;
        this.#write();
    }

    get penned() {
        return this.data.penned;
    }
}
