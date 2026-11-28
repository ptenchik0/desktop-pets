/* Movement and prop helpers shared by behaviors. */

// Moves the pet toward targetX at `speed` (SVG units per second), facing the way it goes.
// Returns true once the pet stands at the target (clamped to the world bounds).
function stepTowards(ctx, targetX, speed, dt) {
    const { pet, world } = ctx;
    targetX = Math.min(Math.max(targetX, world.minX), world.maxX);

    const step = speed * pet.scale * dt;
    const remaining = targetX - pet.x;
    if (Math.abs(remaining) <= step) {
        pet.x = targetX;
        return true;
    }
    pet.facing = Math.sign(remaining);
    pet.x += pet.facing * step;
    return false;
}

// Pops a prop up next to the pet; the pet stops, turns to it and shows `emote`.
// Returns how long (seconds) the pet should keep looking before heading over.
function summonProp(ctx, prop, emote) {
    const { pet, world, player } = ctx;
    prop.placeNear(pet, world);
    prop.appear();
    pet.facing = prop.x >= pet.x ? 1 : -1;
    player.play('sit');
    if (emote)
        ctx.effects.emote.show(pet, emote);
    return 1.2;
}

// Turns the pet toward x, leaving it as is when x is right above it.
function faceTowards(pet, x) {
    if (Math.abs(x - pet.x) > 2)
        pet.facing = x > pet.x ? 1 : -1;
}

// Distance in pixels from a point (e.g. the cursor) to the pet's standing box.
function distanceToPet(pet, x, y) {
    const h = pet.height;
    const w = h * 0.9;
    const cy = pet.groundY - pet.lift - h / 2;
    const ax = Math.max(0, Math.abs(x - pet.x) - w / 2);
    const ay = Math.max(0, Math.abs(y - cy) - h / 2);
    return Math.hypot(ax, ay);
}

// A ballistic leap straight up: rises until the feet are `height` px above the ground,
// hangs for `hold` seconds (paws pressed on the screen), falls back and lands.
// phase: 'up' -> 'apex' -> 'down' -> 'landed'.
var Jump = class Jump {
    constructor(height, gravity, hold) {
        this.height = height;
        this._g = gravity;
        this._v = Math.sqrt(2 * gravity * height);
        this._hold = hold;
        this.phase = 'up';
    }

    // 0 at take-off, 1 at the top of the leap.
    progress(pet) {
        return this.height > 0 ? pet.lift / this.height : 1;
    }

    update(pet, dt) {
        switch (this.phase) {
        case 'up':
            pet.lift += this._v * dt;
            this._v -= this._g * dt;
            if (this._v <= 0) {
                pet.lift = this.height;
                this._v = 0;
                this.phase = 'apex';
            }
            break;
        case 'apex':
            this._hold -= dt;
            if (this._hold <= 0)
                this.phase = 'down';
            break;
        case 'down':
            this._v -= this._g * dt;
            pet.lift += this._v * dt;
            if (pet.lift <= 0) {
                pet.lift = 0;
                this.phase = 'landed';
            }
            break;
        }
    }
};

// Starts a leap that brings the pet's raised paws (~85% of its height) to screen y,
// within the animal's jumping ability.
function jumpTo(ctx, targetY) {
    const { pet, animal } = ctx;
    const want = pet.groundY - targetY - pet.height * 0.85;
    const height = Math.min(Math.max(want, pet.height * 0.25), animal.physics.maxJump * pet.scale);
    return new Jump(height, animal.physics.gravity * pet.scale, animal.physics.hangTime ?? 0.3);
}
