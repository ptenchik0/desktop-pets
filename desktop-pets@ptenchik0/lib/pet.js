/* A single pet on screen: its actor, current frame and position (feet anchored). */

const { Clutter } = imports.gi;

var Pet = class Pet {
    constructor(animal, frameCache) {
        this.animal = animal;
        this._cache = frameCache;
        this._framePath = null;
        this._scale = 1;   // pixels per SVG unit

        this.x = 0;        // horizontal center, stage coords
        this.groundY = 0;  // y of the ground under the pet, stage coords
        this.lift = 0;     // how high the feet are above the ground (jumps), pixels
        this.facing = 1;   // 1 = right, -1 = left

        this.actor = new Clutter.Actor({ reactive: false });
        this.actor.set_pivot_point(0.5, 1.0);
    }

    // Height in device pixels of a pose that is `referenceHeight` SVG units tall.
    setPixelHeight(height) {
        this._scale = height / this.animal.referenceHeight;
        if (this._framePath)
            this.setFrame(this._framePath, true);
    }

    // Device pixels per SVG unit; speeds in the manifest are in SVG units per second.
    get scale() {
        return this._scale;
    }

    // Nominal standing height in pixels (a `referenceHeight`-tall pose).
    get height() {
        return this.animal.referenceHeight * this._scale;
    }

    get width() {
        return this.actor.width;
    }

    setFrame(path, force = false) {
        if (!force && path === this._framePath)
            return;
        const frame = this._cache.get(path, this._scale);
        this._framePath = path;
        this.actor.set_content(frame.content);
        this.actor.set_size(frame.width, frame.height);
        this.sync();
    }

    sync() {
        const [w, h] = this.actor.get_size();
        this.actor.set_position(Math.round(this.x - w / 2), Math.round(this.groundY - this.lift - h));
        this.actor.scale_x = this.facing;
    }

    destroy() {
        this.actor.destroy();
        this.actor = null;
    }
};
