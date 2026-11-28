/* Reaction to the cursor coming close: notice it, get under it, then either leap up and press
 * the paws on the screen next to it (cursor high), or roll over and bat at it (cursor low).
 * Ends when the cursor stays away for a moment or after maxDuration. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { stepTowards, faceTowards, distanceToPet, jumpTo } = Me.imports.lib.behaviors.locomotion;

// Seconds the cursor may stay out of reach before the pet loses interest.
const GIVE_UP = 1.5;

var CursorBehavior = class CursorBehavior {
    constructor(config) {
        this._config = config;
        this._wasNear = false;
        this._readyAt = 0;
        this.done = true;
    }

    // Rolls once each time the cursor enters the reaction radius.
    trigger(ctx, current) {
        const { pointer, activity } = ctx;
        const near = distanceToPet(ctx.pet, pointer.x, pointer.y) <= ctx.reactionDistance;
        const entered = near && !this._wasNear;
        this._wasNear = near;
        if (!entered || ctx.time < this._readyAt)
            return false;

        let chance = activity.cursorChance;
        if (current?.sleeping)
            chance *= activity.wakeChance;
        return Math.random() < chance;
    }

    start(ctx) {
        this.done = false;
        this._elapsed = 0;
        this._away = 0;
        this._jumps = 0;
        this._jump = null;
        faceTowards(ctx.pet, ctx.pointer.x);
        ctx.player.play('sit');
        ctx.effects.emote.show(ctx.pet, 'alert');
        this._phase = 'notice';
        this._left = 0.5;
    }

    _finish(ctx) {
        ctx.player.play('happy');
        this._phase = 'outro';
        this._left = 0.8;
    }

    // Cursor well above the pet's head: jump at it rather than play on the back.
    _cursorIsHigh(ctx) {
        const { pet, pointer } = ctx;
        return pet.groundY - pointer.y > pet.height * 1.3;
    }

    update(ctx, dt) {
        const { pet, player, pointer, animal } = ctx;
        this._elapsed += dt;
        const near = distanceToPet(pet, pointer.x, pointer.y) <= ctx.reactionDistance * 1.6;
        this._away = near ? 0 : this._away + dt;

        const playing = this._phase === 'approach' || this._phase === 'play' || this._phase === 'rest';
        if (playing && (this._away > GIVE_UP || this._elapsed > this._config.maxDuration)) {
            this._finish(ctx);
            return;
        }

        switch (this._phase) {
        case 'notice':
        case 'rest':
            this._left -= dt;
            if (this._left <= 0)
                this._phase = 'approach';
            break;

        case 'approach': {
            const far = Math.abs(pointer.x - pet.x) > pet.height * 2.5;
            player.play(far ? 'run' : 'walk');
            const speed = far ? animal.physics.runSpeed : animal.physics.walkSpeed;
            const arrived = stepTowards(ctx, pointer.x, speed, dt) ||
                Math.abs(pointer.x - pet.x) < pet.height * 0.3;
            if (!arrived)
                break;
            if (this._cursorIsHigh(ctx) && this._jumps < this._config.maxJumps) {
                this._jump = jumpTo(ctx, pointer.y);
                player.play('reach');
                this._phase = 'air';
            } else {
                faceTowards(pet, pointer.x);
                player.play('play');
                this._phase = 'play';
            }
            break;
        }

        case 'air': {
            const jump = this._jump;
            jump.update(pet, dt);
            // Drift toward the cursor a little while airborne.
            const drift = animal.physics.walkSpeed * pet.scale * dt;
            const dx = Math.max(-drift, Math.min(drift, pointer.x - pet.x));
            pet.x = Math.min(Math.max(pet.x + dx, ctx.world.minX), ctx.world.maxX);
            if (jump.phase === 'apex')
                player.play('press');
            else if (jump.phase === 'down')
                player.play('reach');
            else if (jump.phase === 'landed') {
                this._jumps++;
                player.play('sit');
                this._phase = 'rest';
                this._left = 0.5;
            }
            break;
        }

        case 'play':
            faceTowards(pet, pointer.x);
            if (Math.abs(pointer.x - pet.x) > pet.height * 1.2 ||
                (this._cursorIsHigh(ctx) && this._jumps < this._config.maxJumps))
                this._phase = 'approach';
            break;

        case 'outro':
            this._left -= dt;
            if (this._left <= 0) {
                this._readyAt = ctx.time + ctx.activity.cursorCooldown;
                this.done = true;
            }
            break;
        }
    }
};
