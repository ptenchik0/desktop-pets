# Porting to GNOME Shell 45+

Since GNOME 45, extensions are ES modules. The legacy format (`imports.*`, `init/enable/disable`
as functions, `ExtensionUtils`) doesn't load there, and ESM doesn't load on 42–44. So one
codebase can't serve both lines; extensions.gnome.org accepts two uploads with different
`shell-version`s.

## Branches and versions

| What | Where | `shell-version` | `version-name` |
|---|---|---|---|
| Legacy (42–44) | branch `gnome-42`, tag `v1.0.0-gnome42` | `["42"]` (+43, 44 once tested) | 1.x |
| Modern (45+) | `main` | `["45", "46", "47", "48", ...]` | 2.x |

Steps:

1. Before porting: `git branch gnome-42 v1.0.0-gnome42 && git push -u origin gnome-42`.
2. Port on `main`. Fixes for 42 go to `gnome-42` and are `cherry-pick`ed into `main` when
   relevant (conflicts are usually limited to import lines).
3. Version-independent parts (sprites, `tools/` generators, `animals/*/animal.json`, `po/`)
   change on `main` and are carried over to `gnome-42` when needed.

## What changes in the code

The logic (brain, behaviors, activity, locomotion) doesn't depend on Shell APIs: only import
lines and `var X = class` → `export class X` change there. Platform-dependent files:

| File | Change |
|---|---|
| `extension.js` | `export default class extends Extension { enable() {...} disable() {...} }`; settings via `this.getSettings()`; `this.dir` / `this.path` instead of `Me.dir` |
| `prefs.js` | `export default class extends ExtensionPreferences { fillPreferencesWindow(window) {...} }`; gettext via `import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js'` (no `initTranslations()` needed); `Adw.SpinRow` / `Adw.SwitchRow` (libadwaita 1.4+) can replace the hand-made rows |
| `lib/petManager.js` | `import * as Main from 'resource:///org/gnome/shell/ui/main.js'`; pass the extension dir from `extension.js` into the constructor instead of `Me.dir` |
| `lib/vectorSprite.js` | `Clutter.Image` is deprecated: use `St.ImageContent`. On 46+ `set_data()` takes the Cogl context first (`global.stage.context.get_backend().get_cogl_context()`) — verify on the target version |
| `lib/effects/*.js` | `import Cairo from 'cairo'`; `St.DrawingArea` and `get_context()` are unchanged |
| `lib/pet.js`, `lib/prop.js` | imports only (`import Clutter from 'gi://Clutter'`) |
| all of `lib/**` | `const { X } = Me.imports.lib.y` → `import { X } from './y.js'` (relative paths with `.js`) |

Unchanged APIs: `Main.layoutManager.addTopChrome(actor, { trackFullscreen })`,
`global.get_pointer()`, `Clutter.Timeline({ actor })`, `actor.ease()`, the `global.display`
`workareas-changed` signal.

The settings schema and its keys stay the same, so users' settings survive the update. The
gettext domain (`desktop-pets`) and `po/` are shared by both lines.

## Testing

- Run a nested session without leaving yours:
  `dbus-run-session -- gnome-shell --nested --wayland` (45–48) or
  `dbus-run-session -- gnome-shell --devkit --wayland` (49+).
- Logs: `journalctl -f -o cat /usr/bin/gnome-shell`.
- CI: check modules with `node --check --input-type=module` (or `gjs -m`) instead of plain
  `node --check`.
