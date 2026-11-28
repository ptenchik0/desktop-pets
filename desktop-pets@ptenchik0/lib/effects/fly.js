/* A little fly buzzing around a spot, drawn live with Cairo: it wanders, can flee
 * (darts away and fades) or get caught (vanishes).
 *
 * Like the other effects, the actor stays visible (trackFullscreen owns that) and draws
 * nothing while there is no fly. */

const { St } = imports.gi;
const Cairo = imports.cairo;

// Sizes and speeds in SVG units of the pet (scaled with it).
const AREA = 22;
const WANDER_X = 70;
const WANDER_Y = 35;
const SPEED = 110;
const FLEE_SPEED = 420;
const FLEE_TIME = 1.2;  // seconds to fade out while fleeing

var Fly = class Fly {
    constructor() {
        this.actor = new St.DrawingArea({ reactive: false });
        this.actor.connect('repaint', area => this._draw(area));
        this.state = 'gone';  // 'wander' | 'flee' | 'gone'
        this.x = 0;
        this.y = 0;
        this._unit = 1;
        this._t = 0;
    }

    // Anything on screen (wandering or fleeing).
    get active() {
        return this.state !== 'gone';
    }

    get alive() {
        return this.state === 'wander';
    }

    spawn(x, y, unit) {
        this.x = this._homeX = x;
        this.y = this._homeY = y;
        this._unit = unit;
        this._t = 0;
        this._alpha = 1;
        this._retarget = 0;
        this.state = 'wander';
        const size = Math.ceil(AREA * unit);
        this.actor.set_size(size, size);
        this._place();
    }

    flee() {
        if (!this.alive)
            return;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;  // mostly upwards
        this._vx = Math.cos(angle) * FLEE_SPEED * this._unit;
        this._vy = Math.sin(angle) * FLEE_SPEED * this._unit;
        this._fled = 0;
        this.state = 'flee';
    }

    catch() {
        this.state = 'gone';
        this.actor.queue_repaint();
    }

    update(dt) {
        if (this.state === 'gone')
            return;
        this._t += dt;
        const u = this._unit;

        if (this.state === 'wander') {
            this._retarget -= dt;
            if (this._retarget <= 0) {
                this._retarget = 0.25 + Math.random() * 0.6;
                this._tx = this._homeX + (Math.random() * 2 - 1) * WANDER_X * u;
                this._ty = this._homeY + (Math.random() * 2 - 1) * WANDER_Y * u;
            }
            const dx = this._tx - this.x;
            const dy = this._ty - this.y;
            const dist = Math.hypot(dx, dy);
            const step = Math.min(dist, SPEED * u * dt);
            if (dist > 0) {
                this.x += dx / dist * step;
                this.y += dy / dist * step;
            }
            // A bit of buzzing jitter on top of the path.
            this.y += Math.sin(this._t * 23) * 0.6 * u;
        } else {
            this._fled += dt;
            this.x += this._vx * dt;
            this.y += this._vy * dt;
            this._alpha = Math.max(0, 1 - this._fled / FLEE_TIME);
            if (this._alpha === 0)
                this.state = 'gone';
        }
        this._place();
        this.actor.queue_repaint();
    }

    _place() {
        const size = this.actor.width;
        this.actor.set_position(Math.round(this.x - size / 2), Math.round(this.y - size / 2));
    }

    _ellipse(cr, x, y, rx, ry, angle) {
        cr.save();
        cr.translate(x, y);
        cr.rotate(angle);
        cr.scale(rx, ry);
        cr.arc(0, 0, 1, 0, 2 * Math.PI);
        cr.restore();
    }

    _draw(area) {
        const cr = area.get_context();
        if (this.state !== 'gone') {
            const [w, h] = area.get_surface_size();
            const u = this._unit;
            const a = this._alpha;
            const flap = 0.35 + 0.65 * Math.abs(Math.sin(this._t * 45));
            cr.translate(w / 2, h / 2);
            cr.setLineWidth(1.3 * u);

            // Wings: white with ink outline, flapping by squashing their height.
            for (const side of [-1, 1]) {
                this._ellipse(cr, side * 2.6 * u, -2.6 * u, 3.4 * u, 2.2 * u * flap + 0.4 * u, side * 0.5);
                cr.setSourceRGBA(1, 1, 1, a * 0.95);
                cr.fillPreserve();
                cr.setSourceRGBA(0.07, 0.07, 0.07, a);
                cr.stroke();
            }
            // Body
            this._ellipse(cr, 0, 0, 3.2 * u, 2.4 * u, 0);
            cr.setSourceRGBA(0.07, 0.07, 0.07, a);
            cr.fill();
        }
        cr.$dispose();
    }

    destroy() {
        this.actor.destroy();
        this.actor = null;
        this.state = 'gone';
    }
};
