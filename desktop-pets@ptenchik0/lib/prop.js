/* Scenery an animal uses (bed, litter box): a back layer always behind the pet and a
 * front layer that is raised above the pet while it is inside, hiding its lower part.
 *
 * Props are invisible until a behavior summons one next to the pet; it pops up from the
 * ground and shrinks away again when the pet is done with it. Hidden means opacity 0,
 * because layoutManager's trackFullscreen owns the actors' `visible`. */

const { Clutter } = imports.gi;

var Prop = class Prop {
    constructor(id, config, frameCache) {
        this.id = id;
        this._config = config;
        this._cache = frameCache;

        this.x = 0;        // horizontal center, stage coords
        this.groundY = 0;  // y of the bottom edge, stage coords
        this.width = 0;

        this.back = new Clutter.Actor({ reactive: false, opacity: 0 });
        this.front = new Clutter.Actor({ reactive: false, opacity: 0 });
        for (const actor of [this.back, this.front])
            actor.set_pivot_point(0.5, 1.0);
    }

    // Puts the prop on the ground some distance from the pet, preferring the side with room,
    // so the pet has a short walk to it. Bounds are the pet's, so the pet can stand on it.
    placeNear(pet, world) {
        const [minDist, maxDist] = (this._config.appearDistance ?? [120, 360]).map(d => d * pet.scale);
        const sides = Math.random() < 0.5 ? [1, -1] : [-1, 1];
        const room = side => side > 0 ? world.maxX - pet.x : pet.x - world.minX;
        const side = sides.find(s => room(s) >= minDist) ??
            (room(1) > room(-1) ? 1 : -1);
        const dist = Math.min(minDist + Math.random() * (maxDist - minDist), room(side));
        this.x = pet.x + side * dist;
        this.sync();
    }

    appear() {
        for (const actor of [this.back, this.front]) {
            actor.remove_all_transitions();
            actor.set({ opacity: 0, scale_x: 0.3, scale_y: 0.1 });
            actor.ease({
                opacity: 255,
                scale_x: 1,
                scale_y: 1,
                duration: 450,
                mode: Clutter.AnimationMode.EASE_OUT_BACK,
            });
        }
    }

    vanish(delay = 0) {
        for (const actor of [this.back, this.front]) {
            actor.ease({
                opacity: 0,
                scale_x: 0.3,
                scale_y: 0.1,
                delay,
                duration: 350,
                mode: Clutter.AnimationMode.EASE_IN_BACK,
            });
        }
    }

    // Same scale as the pet (pixels per SVG unit), so props and pet keep proportions.
    setScale(scale) {
        for (const [actor, path] of [[this.back, this._config.back], [this.front, this._config.front]]) {
            const frame = this._cache.get(path, scale);
            actor.set_content(frame.content);
            actor.set_size(frame.width, frame.height);
        }
        this.width = Math.max(this.back.width, this.front.width);
        this.sync();
    }

    setOccupied(petActor, inside) {
        const parent = this.front.get_parent();
        if (inside)
            parent.set_child_above_sibling(this.front, petActor);
        else
            parent.set_child_below_sibling(this.front, petActor);
    }

    sync() {
        for (const actor of [this.back, this.front]) {
            const [w, h] = actor.get_size();
            actor.set_position(Math.round(this.x - w / 2), Math.round(this.groundY - h));
        }
    }

    destroy() {
        this.back.destroy();
        this.front.destroy();
        this.back = this.front = null;
    }
};
