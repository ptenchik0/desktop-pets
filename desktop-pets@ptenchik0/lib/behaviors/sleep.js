/* A bed pops up nearby; walk to it, curl up, sleep with floating Zzz, wake up, bed goes away. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { stepTowards, summonProp } = Me.imports.lib.behaviors.locomotion;

var SleepBehavior = class SleepBehavior {
    constructor(config, id) {
        this._config = config;
        this._id = id;
        this.done = false;
    }

    // Lets the cursor reaction know it has to wake the pet up first.
    get sleeping() {
        return !this.done && (this._phase === 'curl' || this._phase === 'sleep');
    }

    // Woken up (or called away) mid-way: put away the Zzz and the bed.
    abort(ctx) {
        ctx.effects.zzz.stop();
        this._bed.setOccupied(ctx.pet.actor, false);
        this._bed.vanish(300);
        this.done = true;
    }

    available(ctx) {
        return Boolean(ctx.props[this._config.prop]);
    }

    start(ctx) {
        this._bed = ctx.props[this._config.prop];
        this._left = summonProp(ctx, this._bed, this._config.emote);
        this._phase = 'notice';
        this.done = false;
    }

    update(ctx, dt) {
        const { pet, player } = ctx;
        switch (this._phase) {
        case 'notice':
            this._left -= dt;
            if (this._left > 0)
                return;
            player.play('walk');
            this._phase = 'approach';
            break;

        case 'approach':
            if (!stepTowards(ctx, this._bed.x, ctx.animal.physics.walkSpeed, dt))
                return;
            this._bed.setOccupied(pet.actor, true);
            player.play('curl');
            this._phase = 'curl';
            break;

        case 'curl': {
            if (!player.finished)
                return;
            const { minDuration, maxDuration, zzzOffset } = this._config;
            this._left = (minDuration + Math.random() * (maxDuration - minDuration)) *
                ctx.activity.duration(this._id);
            player.play('sleep');
            ctx.effects.zzz.start(pet, zzzOffset);
            this._phase = 'sleep';
            break;
        }

        case 'sleep':
            this._left -= dt;
            if (this._left > 0)
                return;
            ctx.effects.zzz.stop();
            player.play('wake');
            this._phase = 'wake';
            break;

        case 'wake':
            if (!player.finished)
                return;
            this._bed.setOccupied(pet.actor, false);
            this._bed.vanish(600);
            this.done = true;
            break;
        }
    }
};
