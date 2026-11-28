/* "Zzz" rising from a sleeping pet, drawn live with Cairo.
 *
 * The actor stays visible all the time (layoutManager's trackFullscreen owns its
 * visibility); when idle it simply has nothing to draw. */

const { St } = imports.gi;
const Cairo = imports.cairo;

const SPAWN_INTERVAL = 1.2; // seconds between letters
const LIFETIME = 3.2;       // seconds a letter floats
// Drawing area and letter motion, in SVG units of the pet (scaled with it).
const AREA_WIDTH = 70;
const AREA_HEIGHT = 90;
const RISE = 70;
const DRIFT = 30;

var Zzz = class Zzz {
    constructor() {
        this.actor = new St.DrawingArea({ reactive: false });
        this.actor.connect('repaint', area => this._draw(area));
        this._letters = [];
        this._pet = null;
        this._offset = [0, 0];
        this._spawnIn = 0;
        this._unit = 1;
        this._dir = 1;
    }

    // Emit letters from `offset` (SVG units from the pet's feet center, mirrored by facing).
    start(pet, offset) {
        this._pet = pet;
        this._offset = offset ?? [0, 0];
        this._spawnIn = 0;
    }

    // Letters on screen (or about to be): they float slowly, so a few updates a second do.
    get active() {
        return Boolean(this._pet) || this._letters.length > 0;
    }

    // Stop emitting; letters already in the air finish floating.
    stop() {
        this._pet = null;
    }

    update(dt) {
        if (!this._pet && this._letters.length === 0)
            return;

        if (this._pet) {
            this._place();
            this._spawnIn -= dt;
            if (this._spawnIn <= 0) {
                this._spawnIn += SPAWN_INTERVAL;
                this._letters.push({ age: 0, big: this._letters.length % 2 === 1 });
            }
        }
        for (const letter of this._letters)
            letter.age += dt;
        this._letters = this._letters.filter(l => l.age < LIFETIME);
        this.actor.queue_repaint();
    }

    _place() {
        const pet = this._pet;
        const unit = pet.scale;
        const w = Math.ceil(AREA_WIDTH * unit);
        const h = Math.ceil(AREA_HEIGHT * unit);
        this._unit = unit;
        this._dir = pet.facing;
        const x = pet.x + pet.facing * this._offset[0] * unit;
        const y = pet.groundY + this._offset[1] * unit;
        this.actor.set_size(w, h);
        this.actor.set_position(Math.round(this._dir > 0 ? x : x - w), Math.round(y - h));
    }

    _draw(area) {
        const cr = area.get_context();
        const [w, h] = area.get_surface_size();
        const unit = this._unit;

        cr.setLineCap(Cairo.LineCap.ROUND);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        for (const { age, big } of this._letters) {
            const t = age / LIFETIME;
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const size = (big ? 16 : 11) * (0.7 + 0.5 * t) * unit;
            let x = (4 + DRIFT * t + 4 * Math.sin(t * 7)) * unit;
            if (this._dir < 0)
                x = w - x - size;
            const y = h - 4 * unit - RISE * t * unit - size;

            // A "Z" is three strokes; white halo first so it reads on dark backgrounds.
            cr.moveTo(x, y);
            cr.lineTo(x + size, y);
            cr.lineTo(x, y + size);
            cr.lineTo(x + size, y + size);
            cr.setSourceRGBA(1, 1, 1, alpha);
            cr.setLineWidth(5 * unit);
            cr.strokePreserve();
            cr.setSourceRGBA(0.07, 0.07, 0.07, alpha);
            cr.setLineWidth(2.4 * unit);
            cr.stroke();
        }
        cr.$dispose();
    }

    destroy() {
        this.actor.destroy();
        this.actor = null;
        this._pet = null;
    }
};
