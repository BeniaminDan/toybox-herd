// Badges to earn. Most are checked when a field is finished, using that field's results;
// a few are earned the moment something happens ("bunny", "family", "black-first").
// The tier says how hard each one is, and picks its rosette's colour.
export const BADGES = [
    { id: "first", tier: "easy", name: "First flock", text: "Pen a whole flock.", when: "done", test: () => true },
    {
        id: "stars",
        tier: "harder",
        name: "Top dog",
        text: "Three stars on a field.",
        when: "done",
        test: (r) => r.stars === 3,
    },
    {
        id: "quick",
        tier: "tricky",
        name: "Quick paws",
        text: "24 sheep or more in under 45 seconds.",
        when: "done",
        test: (r) => r.flock >= 24 && r.time < 45,
    },
    { id: "big", tier: "harder", name: "Big flock", text: "Pen 48 sheep.", when: "done", test: (r) => r.flock === 48 },
    {
        id: "quiet",
        tier: "tricky",
        name: "Not a word",
        text: "Finish a field without barking.",
        when: "done",
        test: (r) => r.barks === 0,
    },
    {
        id: "gentle",
        tier: "tricky",
        name: "Easy does it",
        text: "Finish a field without a single sheep bolting.",
        when: "done",
        test: (r) => !r.bolted,
    },
    {
        id: "sorted",
        tier: "harder",
        name: "Sorted",
        text: "Finish a field with two pens: white sheep in one, black in the other.",
        when: "done",
        test: (r) => r.sorting,
    },
    {
        id: "night",
        tier: "harder",
        name: "Night shift",
        text: "Finish a field at night.",
        when: "done",
        test: (r) => r.night,
    },
    {
        id: "daily",
        tier: "easy",
        name: "Daily shepherd",
        text: "Finish today's field.",
        when: "done",
        test: (r) => r.daily,
    },
    {
        id: "streak",
        tier: "hardest",
        name: "Five fields",
        text: "Finish five fields in a row.",
        when: "done",
        test: (r) => r.streak >= 5,
    },
    {
        id: "wind",
        tier: "hardest",
        name: "Into the wind",
        text: "Get the last sheep in during a gust.",
        when: "done",
        test: (r) => r.gustAtEnd,
    },
    { id: "black", tier: "tricky", name: "Black sheep", text: "The black sheep goes in first.", when: "black-first" },
    { id: "family", tier: "harder", name: "Family", text: "The lamb and its mum go in together.", when: "family" },
    { id: "bunny", tier: "tricky", name: "Bunny chaser", text: "Catch the rabbit.", when: "bunny" },
];

export class Badges {
    constructor(saved) {
        this.saved = saved;
    }

    // Awards everything that `when` and the results earn. Returns the new ones.
    check(when, results = {}) {
        const earnedNow = (badge) => badge.when === when && (!badge.test || badge.test(results));
        return BADGES.filter((badge) => earnedNow(badge) && this.saved.addBadge(badge.id));
    }

    list() {
        return BADGES.map((badge) => ({ ...badge, earned: this.saved.hasBadge(badge.id) }));
    }

    get earned() {
        return BADGES.filter((badge) => this.saved.hasBadge(badge.id)).length;
    }
}
