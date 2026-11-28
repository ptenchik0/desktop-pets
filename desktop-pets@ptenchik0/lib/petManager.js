/* Owns the pet(s), loads animal manifests and keeps them placed on the work area. */

const { Clutter, GLib, St } = imports.gi;
const Main = imports.ui.main;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const { FrameCache } = Me.imports.lib.vectorSprite;
const { Pet } = Me.imports.lib.pet;
const { Prop } = Me.imports.lib.prop;
const { Zzz } = Me.imports.lib.effects.zzz;
const { Emote } = Me.imports.lib.effects.emote;
const { Fly } = Me.imports.lib.effects.fly;
const { Activity } = Me.imports.lib.activity;
const { SpritePlayer } = Me.imports.lib.spritePlayer;
const { Brain } = Me.imports.lib.brain;

// Longest step we simulate at once on the frame clock, so a stall doesn't teleport the pet.
const MAX_DT = 0.1;

// The loop runs on the frame clock only while something moves or animates smoothly.
// When calm for CALM_DELAY seconds it drops to a timer: IDLE_INTERVAL ms when nothing
// changes, faster for slow animations (sleep breathing, floating Zzz). Hidden = paused.
const CALM_DELAY = 0.5;
const IDLE_INTERVAL = 250;
const SLOW_EFFECT_INTERVAL = 100;
const FRAME = 0;  // interval value meaning "every frame"

// How often the cursor position is read, seconds.
const POINTER_INTERVAL = 0.05;


// Reads animals/<id>/animal.json. Animations with missing frame files and props with
// missing images are dropped (logged) rather than breaking the whole extension later.
function loadAnimal(id) {
    const dir = Me.dir.get_child('animals').get_child(id);
    const [, bytes] = dir.get_child('animal.json').load_contents(null);
    const manifest = JSON.parse(new TextDecoder().decode(bytes));
    manifest.dir = dir;

    const exists = rel => dir.get_child(rel).query_exists(null);
    for (const [name, anim] of Object.entries(manifest.animations ?? {})) {
        const missing = anim.frames.filter(f => !exists(f));
        if (missing.length || anim.frames.length === 0) {
            log(`Desktop Pets: ${id}: animation "${name}" dropped, missing ${missing.join(', ')}`);
            delete manifest.animations[name];
        }
    }
    for (const [name, prop] of Object.entries(manifest.props ?? {})) {
        if (!exists(prop.back) || !exists(prop.front)) {
            log(`Desktop Pets: ${id}: prop "${name}" dropped, image missing`);
            delete manifest.props[name];
        }
    }
    if (!manifest.animations?.[manifest.defaultAnimation])
        throw new Error(`${id}: defaultAnimation "${manifest.defaultAnimation}" is missing`);
    return manifest;
}

var PetManager = class PetManager {
    constructor(settings) {
        this._settings = settings;
        this._signals = [];
        this._pet = null;
        this._props = {};
        this._zzz = null;
        this._emote = null;
        this._fly = null;
        this._ctx = null;
        this._activity = new Activity(settings);
        this._cache = null;
        this._brain = null;
        this._player = null;
        this._timeline = null;
        this._timerId = 0;
        this._interval = null;  // FRAME, a timer interval in ms, or null when paused
        // Shared with behaviors; bounds are where the pet's center may go.
        this._world = { minX: 0, maxX: 0 };
        this._halfWidth = 0;

        this._createPet();

        this._connect(this._settings, 'changed::animal', () => this._createPet());
        this._connect(this._settings, 'changed::size', () => this._applySize());
        this._connect(this._settings, 'changed::reaction-distance', () => this._applySize());
        this._connect(this._settings, 'changed::disabled-behaviors', () => this._loadDisabled());
        // trackFullscreen is fixed when an actor is added to the chrome, so rebuild.
        this._connect(this._settings, 'changed::hide-in-fullscreen', () => this._createPet());
        this._connect(Main.layoutManager, 'monitors-changed', () => this._place());
        this._connect(global.display, 'workareas-changed', () => this._place());
        this._connect(St.ThemeContext.get_for_stage(global.stage),
            'notify::scale-factor', () => this._applySize());
    }

    _connect(obj, signal, handler) {
        this._signals.push([obj, obj.connect(signal, handler)]);
    }

    _loadDisabled() {
        if (this._ctx)
            this._ctx.disabled = new Set(this._settings.get_strv('disabled-behaviors'));
    }

    _createPet() {
        // Keep the pet where it was when rebuilding for a settings change.
        const oldX = this._pet?.x;
        this._destroyPet();

        // Above windows and click-through; optionally hidden over fullscreen apps.
        const chrome = {
            affectsInputRegion: false,
            trackFullscreen: this._settings.get_boolean('hide-in-fullscreen'),
        };

        let animal;
        try {
            animal = loadAnimal(this._settings.get_string('animal'));
        } catch (e) {
            logError(e, 'Desktop Pets: falling back to cat');
            animal = loadAnimal('cat');
        }

        this._cache = new FrameCache(animal.dir);

        // Stacking, bottom to top: prop backs, prop fronts, pet, effects.
        // A prop raises its front above the pet while the pet is inside it.
        for (const [id, config] of Object.entries(animal.props ?? {}))
            this._props[id] = new Prop(id, config, this._cache);
        for (const prop of Object.values(this._props))
            Main.layoutManager.addTopChrome(prop.back, chrome);
        for (const prop of Object.values(this._props))
            Main.layoutManager.addTopChrome(prop.front, chrome);

        this._pet = new Pet(animal, this._cache);
        Main.layoutManager.addTopChrome(this._pet.actor, chrome);

        this._zzz = new Zzz();
        Main.layoutManager.addTopChrome(this._zzz.actor, chrome);
        this._emote = new Emote();
        Main.layoutManager.addTopChrome(this._emote.actor, chrome);
        this._fly = new Fly();
        Main.layoutManager.addTopChrome(this._fly.actor, chrome);

        const player = this._player = new SpritePlayer(this._pet, animal.animations);
        const [px, py] = global.get_pointer();
        this._ctx = {
            pet: this._pet,
            player,
            animal,
            world: this._world,
            props: this._props,
            effects: { zzz: this._zzz, emote: this._emote, fly: this._fly },
            activity: this._activity,
            disabled: new Set(),
            pointer: { x: px, y: py },
            reactionDistance: 0,  // pixels, set in _applySize()
            time: GLib.get_monotonic_time() / 1e6,
        };
        this._loadDisabled();
        this._pointerIn = 0;
        this._brain = new Brain(this._ctx);

        this._applySize();
        player.play(animal.defaultAnimation);

        const wa = this._workArea();
        this._pet.x = oldX ?? wa.x + wa.width / 2;
        this._place();

        // Frame-clock driven loop; duration is irrelevant since it repeats forever.
        this._timeline = new Clutter.Timeline({
            actor: this._pet.actor,
            duration: 1000,
            repeat_count: -1,
        });
        this._timeline.connect('new-frame', () => this._tick());
        this._calm = 0;
        this._lastX = this._pet.x;
        this._lastLift = 0;
        this._lastTime = GLib.get_monotonic_time();
        // trackFullscreen hides the pet over fullscreen windows: no need to run then.
        this._pet.actor.connect('notify::visible', () => this._setInterval(this._pet.actor.visible ? FRAME : null));
        this._setInterval(this._pet.actor.visible ? FRAME : null);
    }

    _setInterval(interval) {
        if (interval === this._interval)
            return;
        if (this._interval === null)
            this._lastTime = GLib.get_monotonic_time();  // don't count the paused time
        this._interval = interval;
        this._calm = 0;

        this._timeline.stop();
        if (this._timerId) {
            GLib.source_remove(this._timerId);
            this._timerId = 0;
        }
        if (interval === FRAME) {
            this._timeline.start();
        } else if (interval !== null) {
            this._timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, interval, () => {
                this._tick();
                return GLib.SOURCE_CONTINUE;
            });
        }
    }

    // How often the next ticks are needed, judging by what happened in this one.
    _wantedInterval() {
        const moved = this._pet.x !== this._lastX || this._pet.lift !== this._lastLift;
        this._lastX = this._pet.x;
        this._lastLift = this._pet.lift;
        if (moved || this._emote.active || this._fly.active)
            return FRAME;

        let interval = IDLE_INTERVAL;
        if (this._zzz.active)
            interval = SLOW_EFFECT_INTERVAL;
        const fps = this._player.fps;
        if (fps > 0)
            interval = Math.min(interval, 1000 / (fps * 2));
        return interval < 34 ? FRAME : Math.round(interval);
    }

    _tick() {
        const now = GLib.get_monotonic_time();
        const maxDt = this._interval === FRAME ? MAX_DT : this._interval * 1.5 / 1000;
        const dt = Math.min((now - this._lastTime) / 1e6, maxDt);
        this._lastTime = now;
        this._ctx.time = now / 1e6;

        this._pointerIn -= dt;
        if (this._pointerIn <= 0) {
            this._pointerIn = POINTER_INTERVAL;
            [this._ctx.pointer.x, this._ctx.pointer.y] = global.get_pointer();
        }

        this._brain.update(dt);
        this._zzz.update(dt);
        this._emote.update(dt);
        this._fly.update(dt);
        this._pet.sync();

        // Speed up at once, slow down only after a calm moment.
        const wanted = this._wantedInterval();
        if (wanted === FRAME) {
            this._setInterval(FRAME);
            this._calm = 0;
        } else {
            this._calm += dt;
            if (this._calm >= CALM_DELAY)
                this._setInterval(wanted);
        }
    }

    _applySize() {
        if (!this._pet)
            return;
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._cache.clear();
        this._pet.setPixelHeight(this._settings.get_int('size') * scale);
        this._ctx.reactionDistance = this._settings.get_int('reaction-distance') * scale;
        for (const prop of Object.values(this._props))
            prop.setScale(this._pet.scale);

        // Keep the widest pose fully on screen.
        let maxWidth = 0;
        for (const anim of Object.values(this._pet.animal.animations)) {
            for (const path of anim.frames)
                maxWidth = Math.max(maxWidth, this._cache.get(path, this._pet.scale).width);
        }
        this._halfWidth = maxWidth / 2;
        this._place();
    }

    _workArea() {
        return Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.primaryIndex);
    }

    _place() {
        if (!this._pet)
            return;
        const wa = this._workArea();
        this._world.minX = wa.x + this._halfWidth;
        this._world.maxX = Math.max(this._world.minX, wa.x + wa.width - this._halfWidth);
        this._pet.x = Math.min(Math.max(this._pet.x, this._world.minX), this._world.maxX);
        this._pet.groundY = wa.y + wa.height;
        this._pet.sync();

        for (const prop of Object.values(this._props)) {
            prop.x = Math.min(Math.max(prop.x, this._world.minX), this._world.maxX);
            prop.groundY = wa.y + wa.height;
            prop.sync();
        }
    }

    _destroyPet() {
        if (this._timeline) {
            this._timeline.stop();
            this._timeline = null;
        }
        if (this._timerId) {
            GLib.source_remove(this._timerId);
            this._timerId = 0;
        }
        this._interval = null;
        this._brain = null;
        this._player = null;
        for (const effect of [this._zzz, this._emote, this._fly].filter(Boolean)) {
            Main.layoutManager.removeChrome(effect.actor);
            effect.destroy();
        }
        this._zzz = this._emote = this._fly = null;
        this._ctx = null;
        for (const prop of Object.values(this._props)) {
            Main.layoutManager.removeChrome(prop.back);
            Main.layoutManager.removeChrome(prop.front);
            prop.destroy();
        }
        this._props = {};
        if (this._pet) {
            Main.layoutManager.removeChrome(this._pet.actor);
            this._pet.destroy();
            this._pet = null;
        }
        if (this._cache) {
            this._cache.clear();
            this._cache = null;
        }
    }

    destroy() {
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._signals = [];
        this._destroyPet();
        this._settings = null;
    }
};
