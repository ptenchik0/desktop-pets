/* The "activity" slider (0..100) turned into behavior tuning.
 *
 * 0 = sleepy: long naps, rarely reacts to the cursor, hardly runs or hunts.
 * 100 = hyperactive: short naps, almost always plays with the cursor, runs and hunts flies. */

function lerp(a, b, t) {
    return a + (b - a) * t;
}

// Interpolates multipliers on a log scale, so the middle of the slider is neutral-ish
// (e.g. x6 .. x0.3 gives ~x1.3 at 50 instead of ~x3).
function scale(lo, hi, t) {
    return lo * Math.pow(hi / lo, t);
}

// Weight multipliers per behavior type, as [at 0, at 100].
const WEIGHTS = {
    sit: [1.5, 0.6],
    walk: [0.6, 1.4],
    run: [0.15, 2.5],
    sleep: [3.5, 0.3],
    fly: [0.1, 3],
};

// Duration multipliers per behavior type, as [at 0, at 100].
const DURATIONS = {
    sit: [2.5, 0.4],
    sleep: [6, 0.3],
};

var Activity = class Activity {
    constructor(settings) {
        this._settings = settings;
    }

    get level() {
        return this._settings.get_int('activity') / 100;
    }

    weight(type) {
        const [lo, hi] = WEIGHTS[type] ?? [1, 1];
        return scale(lo, hi, this.level);
    }

    duration(type) {
        const [lo, hi] = DURATIONS[type] ?? [1, 1];
        return scale(lo, hi, this.level);
    }

    // Chance to react when the cursor comes close.
    get cursorChance() {
        return lerp(0.05, 0.95, this.level);
    }

    // Seconds before the pet may react to the cursor again.
    get cursorCooldown() {
        return scale(240, 3, this.level);
    }

    // Extra factor on cursorChance while the pet is asleep.
    get wakeChance() {
        return this.level * this.level;
    }
};
