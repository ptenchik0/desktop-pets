/* Sit still for a random while (or play another idle animation, e.g. a dog's "wag"). */

var SitBehavior = class SitBehavior {
    constructor(config, id) {
        this._config = config;
        this._id = id;
        this.done = false;
    }

    start(ctx) {
        const { minDuration, maxDuration } = this._config;
        this._left = (minDuration + Math.random() * (maxDuration - minDuration)) *
            ctx.activity.duration(this._id);
        this.done = false;
        ctx.player.play(this._config.animation ?? 'sit');
    }

    update(ctx, dt) {
        this._left -= dt;
        if (this._left <= 0)
            this.done = true;
    }
};
