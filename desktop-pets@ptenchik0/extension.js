/* Desktop Pets — GNOME Shell 42 extension entry point. */

const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();
const { PetManager } = Me.imports.lib.petManager;

let manager = null;

function init() {
}

function enable() {
    manager = new PetManager(ExtensionUtils.getSettings());
}

function disable() {
    if (manager) {
        manager.destroy();
        manager = null;
    }
}
