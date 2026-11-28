/* A fly shows up nearby: watch it, sneak under it, leap and press the paws on the screen.
 * Sometimes the fly gets away (it darts off at the last moment); a catch earns a happy face. */

const Me = imports.misc.extensionUtils.getCurrentExtension();
const { stepTowards, faceTowards, jumpTo } = Me.imports.lib.behaviors.locomotion;

var FlyBehavior = class FlyBehavior {
    constructor(config) {
        this._config = config;
        this.done = false;
    }

    available(ctx) {
        return Boolean(ctx.effects.fly);
    }

    // Busy hunting; the cursor can wait.
    interruptible() {
        return false;
    }

    start(ctx) {
        const { pet, world, effects } = ctx;
        const [minDist, maxDist] = this._config.spawnDistance;
        const dist = (minDist + Math.random() * (maxDist - minDist)) * pet.scale;
        let x = pet.x + (Math.random() < 0.5 ? -1 : 1) * dist;
        if (x < world.minX || x > world.maxX)
            x = pet.x * 2 - x;  // no room on that side: use the other one
        x = Math.min(Math.max(x, world.minX), world.maxX);
        const [minUp, maxUp] = this._config.spawnHeight;  // in pet heights above the ground
        const y = pet.groundY - (minUp + Math.random() * (maxUp - minUp)) * pet.height;
        effects.fly.spawn(x, y, pet.scale);

        this._fly = effects.fly;
        this._caught = false;
        this._jump = null;
        faceTowards(pet, x);
        ctx.player.play('sit');
        effects.emote.show(pet, 'alert');
        this._phase = 'watch';
        this._left = 1.2 + Math.random() * 1.5;
        this.done = false;
    }

    update(ctx, dt) {
        const { pet, player, animal } = ctx;
        const fly = this._fly;

        switch (this._phase) {
        case 'watch':
            faceTowards(pet, fly.x);
            this._left -= dt;
            if (this._left <= 0) {
                player.play('walk');
                this._phase = 'stalk';
            }
            break;

        case 'stalk':
            if (!fly.alive) {
                this._outro(ctx);
                break;
            }
            if (!stepTowards(ctx, fly.x, animal.physics.walkSpeed, dt) &&
                Math.abs(fly.x - pet.x) > pet.height * 0.35)
                break;
            this._jump = jumpTo(ctx, fly.y);
            this._escapes = Math.random() > this._config.catchChance;
            player.play('reach');
            this._phase = 'air';
            break;

        case 'air': {
            const jump = this._jump;
            jump.update(pet, dt);
            const drift = animal.physics.walkSpeed * pet.scale * dt;
            pet.x += Math.max(-drift, Math.min(drift, fly.x - pet.x));
            pet.x = Math.min(Math.max(pet.x, ctx.world.minX), ctx.world.maxX);

            // A lucky fly darts off just before the paws get there.
            if (this._escapes && jump.progress(pet) > 0.7)
                fly.flee();

            if (jump.phase === 'apex') {
                player.play('press');
                const pawsY = pet.groundY - pet.lift - pet.height * 0.85;
                if (fly.alive && Math.abs(fly.x - pet.x) < pet.height * 0.6 &&
                    Math.abs(fly.y - pawsY) < pet.height * 0.45) {
                    fly.catch();
                    this._caught = true;
                }
            } else if (jump.phase === 'down') {
                player.play('reach');
            } else if (jump.phase === 'landed') {
                this._outro(ctx);
            }
            break;
        }

        case 'outro':
            this._left -= dt;
            if (this._left <= 0)
                this.done = true;
            break;
        }
    }

    _outro(ctx) {
        // Missed and the fly is still around: it leaves now.
        this._fly.flee();
        if (this._caught) {
            ctx.player.play('happy');
            ctx.effects.emote.show(ctx.pet, 'heart');
            this._left = 1.6;
        } else {
            ctx.player.play('sit');
            this._left = 1.0;
        }
        this._phase = 'outro';
    }
};
