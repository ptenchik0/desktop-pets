/* Walk (or, with "animation"/"speed" overrides, run) to a random spot along the ground. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { stepTowards } = Me.imports.lib.behaviors.locomotion;

var WalkBehavior = class WalkBehavior {
    constructor(config) {
        this._config = config;
        this._animation = config.animation ?? 'walk';
        this._speedKey = config.speed ?? 'walkSpeed';
        this.done = false;
    }

    start(ctx) {
        const { pet, world } = ctx;
        const minDistance = this._config.minDistance * pet.scale;
        const span = world.maxX - world.minX;

        this.done = false;
        if (span < minDistance * 2) {
            this.done = true;
            return;
        }

        // Pick a target far enough away; terminates since span >= 2 * minDistance.
        do
            this._targetX = world.minX + Math.random() * span;
        while (Math.abs(this._targetX - pet.x) < minDistance);

        pet.facing = this._targetX > pet.x ? 1 : -1;
        ctx.player.play(this._animation);
    }

    update(ctx, dt) {
        if (this.done)
            return;
        if (stepTowards(ctx, this._targetX, ctx.animal.physics[this._speedKey], dt))
            this.done = true;
    }
};
