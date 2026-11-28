/* Picks the pet's next behavior by weight and drives the current one.
 *
 * Behaviors with a trigger(ctx, current) method are reactions (e.g. to the cursor): they
 * are never picked at random, but start as soon as they trigger, interrupting the current
 * behavior unless it reports itself busy via interruptible(ctx). An interrupted behavior
 * gets abort(ctx) to clean up (props, effects).
 *
 * Behaviors listed in ctx.disabled (user preference) are never started; one already
 * running when it gets disabled is allowed to finish. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { SitBehavior } = Me.imports.lib.behaviors.sit;
const { WalkBehavior } = Me.imports.lib.behaviors.walk;
const { SleepBehavior } = Me.imports.lib.behaviors.sleep;
const { LitterBehavior } = Me.imports.lib.behaviors.litter;
const { CursorBehavior } = Me.imports.lib.behaviors.cursor;
const { FlyBehavior } = Me.imports.lib.behaviors.fly;

// Behavior type -> implementation. An animal.json behavior uses its "type", or its id
// when there is none (so "run" can be a walk with other speed and animation).
const REGISTRY = {
    sit: SitBehavior,
    walk: WalkBehavior,
    sleep: SleepBehavior,
    litter: LitterBehavior,
    cursor: CursorBehavior,
    fly: FlyBehavior,
};

var Brain = class Brain {
    constructor(ctx) {
        this._ctx = ctx;
        this._entries = [];
        for (const [id, config] of Object.entries(ctx.animal.behaviors)) {
            const type = config.type ?? id;
            const Impl = REGISTRY[type];
            if (!Impl) {
                log(`Desktop Pets: unknown behavior type "${type}" in ${ctx.animal.id}, skipped`);
                continue;
            }
            // Activity tuning goes by id, so "run" is tuned apart from plain "walk".
            const behavior = new Impl(config, id);
            this._entries.push({ id, weight: config.weight ?? 1, behavior, reaction: Boolean(behavior.trigger) });
        }
        this._reactions = this._entries.filter(e => e.reaction);
        this._current = null;
    }

    _pick() {
        // Skip reactions and behaviors that can't run here (e.g. no bed), and avoid
        // repeating the same behavior twice in a row when there is a choice.
        const usable = this._entries.filter(e => !e.reaction && !this._ctx.disabled.has(e.id) &&
            (e.behavior.available?.(this._ctx) ?? true));
        const options = usable.length > 1
            ? usable.filter(e => e !== this._current)
            : usable;
        const weight = e => e.weight * this._ctx.activity.weight(e.id);
        const total = options.reduce((sum, e) => sum + weight(e), 0);
        let r = Math.random() * total;
        for (const entry of options) {
            r -= weight(entry);
            if (r <= 0)
                return entry;
        }
        return options[options.length - 1];
    }

    // The first reaction that wants to start now and is allowed to interrupt.
    _triggeredReaction() {
        const current = this._current;
        const busy = current && !current.behavior.done &&
            (current.reaction || current.behavior.interruptible?.(this._ctx) === false);
        for (const entry of this._reactions) {
            if (this._ctx.disabled.has(entry.id))
                continue;
            // Always ask, so triggers can track the cursor even while the pet is busy.
            if (entry !== current && entry.behavior.trigger(this._ctx, current?.behavior) && !busy)
                return entry;
        }
        return null;
    }

    _start(entry) {
        this._current = entry;
        entry.behavior.start(this._ctx);
    }

    update(dt) {
        if (this._entries.length === 0)
            return;
        const reaction = this._triggeredReaction();
        if (reaction) {
            if (this._current && !this._current.behavior.done)
                this._current.behavior.abort?.(this._ctx);
            this._start(reaction);
        } else if (!this._current || this._current.behavior.done) {
            this._start(this._pick());
        }
        this._current.behavior.update(this._ctx, dt);
        this._ctx.player.update(dt);
    }
};
