/* Plays named animations from an animal manifest on a Pet.
 *
 * Behaviors ask for animations by standard names (see animals/README.md). An animal that
 * lacks one shows its defaultAnimation instead, so a partly drawn animal still works. */

var SpritePlayer = class SpritePlayer {
    constructor(pet, animations) {
        this._pet = pet;
        this._animations = animations;
        this._missing = new Set();
        this._name = null;
        this._anim = null;
        this._index = 0;
        this._elapsed = 0;
        this.finished = false;
    }

    get current() {
        return this._name;
    }

    // Frames per second the current animation still needs; 0 when it shows a still frame.
    get fps() {
        const anim = this._anim;
        return anim && !this.finished && anim.frames.length > 1 ? anim.fps : 0;
    }

    play(name, restart = false) {
        if (!restart && name === this._name)
            return;
        let anim = this._animations[name];
        if (!anim) {
            if (!this._missing.has(name)) {
                this._missing.add(name);
                log(`Desktop Pets: ${this._pet.animal.id} has no "${name}" animation, using default`);
            }
            anim = this._animations[this._pet.animal.defaultAnimation];
        }

        this._name = name;
        this._anim = anim;
        this._index = 0;
        this._elapsed = 0;
        this.finished = false;
        this._pet.setFrame(anim.frames[0]);
    }

    update(dt) {
        const anim = this._anim;
        if (!anim || this.finished || anim.frames.length < 2)
            return;

        const frameTime = 1 / anim.fps;
        this._elapsed += dt;
        while (this._elapsed >= frameTime) {
            this._elapsed -= frameTime;
            if (this._index + 1 < anim.frames.length) {
                this._index++;
            } else if (anim.loop) {
                this._index = 0;
            } else {
                this.finished = true;
                break;
            }
        }
        this._pet.setFrame(anim.frames[this._index]);
    }
};
