/* Desktop Pets preferences (GTK4 + libadwaita, GNOME 42). */

const { Adw, Gio, Gtk } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const _ = ExtensionUtils.gettext;

// Activity slider value -> what the pet will be like, shown under the slider.
const TEMPERS = [
    [15, () => _('Sleepyhead: sleeps nearly all the time')],
    [40, () => _('Lazy: sleeps a lot, sometimes takes a walk')],
    [65, () => _('Ordinary: sleeps, walks, plays now and then')],
    [85, () => _('Playful: often runs, hunts and plays with the cursor')],
    [100, () => _('Hyperactive: dashes around, hunts and almost always plays with the cursor')],
];

function init() {
    ExtensionUtils.initTranslations();
}

function temper(value) {
    return TEMPERS.find(([upTo]) => value <= upTo)[1]();
}

// [{ id, name, behaviors }] for every folder in animals/ with a readable animal.json.
// Manifest names and behavior labels are English msgids, translated here.
function listAnimals() {
    const animals = [];
    const dir = Me.dir.get_child('animals');
    const children = dir.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
    let info;
    while ((info = children.next_file(null))) {
        if (info.get_file_type() !== Gio.FileType.DIRECTORY)
            continue;
        const id = info.get_name();
        try {
            const [, bytes] = dir.get_child(id).get_child('animal.json').load_contents(null);
            const manifest = JSON.parse(new TextDecoder().decode(bytes));
            animals.push({ id, name: _(manifest.name ?? id), behaviors: manifest.behaviors ?? {} });
        } catch (e) {
            logError(e, `Desktop Pets: skipping animal "${id}"`);
        }
    }
    children.close(null);
    return animals.sort((a, b) => a.name.localeCompare(b.name));
}

function addScaleRow(group, settings, key, title, subtitle, lower, upper, step) {
    const adjustment = new Gtk.Adjustment({ lower, upper, step_increment: step, page_increment: step * 10 });
    const scale = new Gtk.Scale({
        adjustment,
        digits: 0,
        draw_value: true,
        hexpand: true,
        valign: Gtk.Align.CENTER,
        width_request: 240,
    });
    settings.bind(key, adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);

    const row = new Adw.ActionRow({ title, subtitle });
    row.add_suffix(scale);
    group.add(row);
    return row;
}

function addSwitchRow(group, title, subtitle, active, onToggled) {
    const toggle = new Gtk.Switch({ active, valign: Gtk.Align.CENTER });
    toggle.connect('notify::active', () => onToggled(toggle.active));
    const row = new Adw.ActionRow({ title, subtitle, activatable_widget: toggle });
    row.add_suffix(toggle);
    group.add(row);
    return row;
}

function fillPreferencesWindow(window) {
    const settings = ExtensionUtils.getSettings();
    const animals = listAnimals();
    const page = new Adw.PreferencesPage();

    // --- Pet ---
    const pet = new Adw.PreferencesGroup({ title: _('Pet') });
    const animalRow = new Adw.ComboRow({
        title: _('Animal'),
        model: Gtk.StringList.new(animals.map(a => a.name)),
    });
    const current = animals.findIndex(a => a.id === settings.get_string('animal'));
    animalRow.selected = Math.max(current, 0);
    animalRow.connect('notify::selected', () => {
        const animal = animals[animalRow.selected];
        if (animal)
            settings.set_string('animal', animal.id);
    });
    pet.add(animalRow);
    addScaleRow(pet, settings, 'size', _('Size'), _('Pet height in pixels'), 48, 256, 4);
    page.add(pet);

    // --- Behavior ---
    const behavior = new Adw.PreferencesGroup({ title: _('Behavior') });
    const activityRow = addScaleRow(behavior, settings, 'activity', _('Activity'),
        temper(settings.get_int('activity')), 0, 100, 1);
    const activityId = settings.connect('changed::activity',
        () => (activityRow.subtitle = temper(settings.get_int('activity'))));
    addScaleRow(behavior, settings, 'reaction-distance', _('Cursor reaction radius'),
        _('Pixels from the pet'), 20, 400, 5);
    page.add(behavior);

    // Switches for the behaviors the selected animal labels as optional.
    const habits = new Adw.PreferencesGroup({
        title: _('Habits'),
        description: _('What the pet is allowed to do'),
    });
    let habitRows = [];
    const fillHabits = () => {
        habitRows.forEach(row => habits.remove(row));
        const animal = animals.find(a => a.id === settings.get_string('animal')) ?? animals[0];
        const optional = Object.entries(animal?.behaviors ?? {}).filter(([, config]) => config.label);
        habitRows = optional.map(([id, config]) => {
            const enabled = !settings.get_strv('disabled-behaviors').includes(id);
            return addSwitchRow(habits, _(config.label), null, enabled, on => {
                const disabled = new Set(settings.get_strv('disabled-behaviors'));
                if (on)
                    disabled.delete(id);
                else
                    disabled.add(id);
                settings.set_strv('disabled-behaviors', [...disabled]);
            });
        });
        habits.visible = habitRows.length > 0;
    };
    fillHabits();
    const animalId = settings.connect('changed::animal', fillHabits);
    page.add(habits);

    // --- Display ---
    const display = new Adw.PreferencesGroup({ title: _('Display') });
    addSwitchRow(display, _('Hide in fullscreen'), _('Games, videos and presentations'),
        settings.get_boolean('hide-in-fullscreen'), on => settings.set_boolean('hide-in-fullscreen', on));
    page.add(display);

    window.add(page);
    window.connect('close-request', () => {
        settings.disconnect(activityId);
        settings.disconnect(animalId);
        return false;
    });
}
