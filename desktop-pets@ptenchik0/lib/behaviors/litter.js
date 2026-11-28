/* A litter box pops up nearby; walk to it, sit a bit, scratch the sand, leave; box goes away. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { stepTowards, summonProp } = Me.imports.lib.behaviors.locomotion;

var LitterBehavior = class LitterBehavior {
    constructor(config) {
        this._config = config;
        this.done = false;
    }

    // Not to be disturbed once in the box.
    interruptible() {
        return this._phase === 'notice' || this._phase === 'approach';
    }

    abort(ctx) {
        this._box.setOccupied(ctx.pet.actor, false);
        this._box.vanish(0);
        this.done = true;
    }

    available(ctx) {
        return Boolean(ctx.props[this._config.prop]);
    }

    start(ctx) {
        this._box = ctx.props[this._config.prop];
        this._left = summonProp(ctx, this._box, this._config.emote);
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
            if (!stepTowards(ctx, this._box.x, ctx.animal.physics.walkSpeed, dt))
                return;
            this._box.setOccupied(pet.actor, true);
            player.play('sit');
            this._left = this._config.sitDuration;
            this._phase = 'sit';
            break;

        case 'sit':
            this._left -= dt;
            if (this._left > 0)
                return;
            player.play('dig');
            this._left = this._config.digDuration;
            this._phase = 'dig';
            break;

        case 'dig':
            this._left -= dt;
            if (this._left > 0)
                return;
            this._box.setOccupied(pet.actor, false);
            this._box.vanish(900);
            this.done = true;
            break;
        }
    }
};
