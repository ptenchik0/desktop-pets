/* A small symbol popping up over the pet's head (♥, !), drawn live with Cairo.
 *
 * Like Zzz, the actor stays visible (trackFullscreen owns that) and draws nothing when idle. */

const { St } = imports.gi;
const Cairo = imports.cairo;

const DURATION = 1.3; // seconds on screen
const POP = 0.25;     // seconds of the overshooting pop-in
const FADE = 0.3;     // seconds of fading out at the end
const SIZE = 26;      // symbol size in SVG units of the pet
const LIFT = 6;       // gap above the pet's head, SVG units

// Ease-out with overshoot, 0..1 -> 0..~1.1..1.
function easeOutBack(t) {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

var Emote = class Emote {
    constructor() {
        this.actor = new St.DrawingArea({ reactive: false });
        this.actor.connect('repaint', area => this._draw(area));
        this._pet = null;
        this._kind = null;
        this._age = 0;
    }

    get active() {
        return Boolean(this._pet);
    }

    show(pet, kind) {
        this._pet = pet;
        this._kind = kind;
        this._age = 0;
    }

    update(dt) {
        if (!this._pet)
            return;
        this._age += dt;
        if (this._age >= DURATION) {
            this._pet = null;
            this.actor.queue_repaint();
            return;
        }
        const pet = this._pet;
        const size = Math.ceil(SIZE * 1.3 * pet.scale);
        this.actor.set_size(size, size);
        this.actor.set_position(
            Math.round(pet.x - size / 2),
            Math.round(pet.groundY - pet.lift - pet.actor.height - LIFT * pet.scale - size));
        this.actor.queue_repaint();
    }

    _draw(area) {
        const cr = area.get_context();
        if (this._pet) {
            const [w, h] = area.get_surface_size();
            const t = this._age;
            const scale = t < POP ? easeOutBack(t / POP) : 1;
            const alpha = t > DURATION - FADE ? (DURATION - t) / FADE : 1;
            const unit = this._pet.scale;

            // Symbols are drawn in a 0..1 box, anchored at the bottom center (they grow upwards).
            const s = SIZE * unit * Math.max(scale, 0.01);
            cr.translate(w / 2, h);
            cr.scale(s, s);
            cr.translate(-0.5, -1.05);
            cr.setLineCap(Cairo.LineCap.ROUND);
            cr.setLineJoin(Cairo.LineJoin.ROUND);
            if (this._kind === 'heart')
                this._heart(cr);
            else
                this._alert(cr);
            this._outline(cr, unit / s, alpha);
        }
        cr.$dispose();
    }

    _heart(cr) {
        cr.moveTo(0.5, 0.95);
        cr.curveTo(0.15, 0.7, 0.0, 0.5, 0.05, 0.3);
        cr.curveTo(0.1, 0.08, 0.42, 0.05, 0.5, 0.3);
        cr.curveTo(0.58, 0.05, 0.9, 0.08, 0.95, 0.3);
        cr.curveTo(1.0, 0.5, 0.85, 0.7, 0.5, 0.95);
        cr.closePath();
    }

    _alert(cr) {
        cr.moveTo(0.4, 0.05);
        cr.lineTo(0.6, 0.05);
        cr.lineTo(0.55, 0.68);
        cr.lineTo(0.45, 0.68);
        cr.closePath();
        cr.newSubPath();
        cr.arc(0.5, 0.86, 0.1, 0, 2 * Math.PI);
    }

    // White fill with the pet's ink outline, matching the line-art sprites.
    // `px` is one SVG unit expressed in the current (symbol-box) user space.
    _outline(cr, px, alpha) {
        cr.setSourceRGBA(1, 1, 1, alpha);
        cr.fillPreserve();
        cr.setSourceRGBA(0.07, 0.07, 0.07, alpha);
        cr.setLineWidth(3.2 * px);
        cr.stroke();
    }

    destroy() {
        this.actor.destroy();
        this.actor = null;
        this._pet = null;
    }
};
