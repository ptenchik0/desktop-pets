# Desktop Pets

A GNOME Shell extension: a line-art cat (or dog) lives at the bottom of your screen. It walks,
naps in a bed, uses a litter box, chases flies and plays with the cursor. How lively it is
depends on an "activity" slider.

| Cat | Dog |
|---|---|
| ![Cat poses](docs/cat.png) | ![Dog poses](docs/dog.png) |

## Features

- **Walks and runs** along the bottom of the work area, staying clear of panels and docks.
- **Naps**: a bed pops up nearby, the pet curls up and "Zzz" float above it.
- **Litter box** (cat only): a box appears, the cat digs, the box disappears.
- **Hunts flies**: watches, sneaks up, leaps and presses its paws on the screen.
  Sometimes the fly gets away.
- **Plays with the cursor**: when the cursor comes close the pet runs over. Cursor high up:
  it jumps at it; cursor low: it rolls onto its back and bats at it.
- **Activity slider**: at the minimum it sleeps most of the time, at the maximum it dashes
  around, hunts and almost always plays with the cursor.
- Hides over fullscreen windows and uses no CPU meanwhile. When calm it updates a few times
  a second rather than every frame.

Preferences: animal, size, activity, cursor reaction radius, individual habits, hiding in
fullscreen. The preferences are translated into Russian.

## Compatibility

| GNOME Shell | Status |
|---|---|
| 42 | supported (tag `v1.0.0-gnome42`; branch `gnome-42` once the port starts) |
| 43–44 | untested, likely works after adding the version to `metadata.json` |
| 45+ | planned, see [docs/PORTING-45.md](docs/PORTING-45.md) |

## Installation

From source (a symlink, handy for development):

```bash
tools/install.sh
```

Then restart GNOME Shell (X11: Alt+F2 → `r`; Wayland: log out and back in) and enable it:

```bash
gnome-extensions enable desktop-pets@ptenchik0
```

From a zip:

```bash
tools/pack.sh
gnome-extensions install --force dist/desktop-pets@ptenchik0.shell-extension.zip
```

Preferences: `gnome-extensions prefs desktop-pets@ptenchik0`.

## Development

```
desktop-pets@ptenchik0/     the extension
  extension.js, prefs.js    Shell and preferences entry points
  lib/petManager.js         lifecycle, actors, adaptive update loop
  lib/brain.js              weighted behavior choice, interrupting reactions
  lib/behaviors/            sit, walk, sleep, litter, cursor, fly + jump physics
  lib/effects/              Zzz, ♥/! emotes, the fly — drawn with Cairo
  lib/activity.js           activity slider → weights, durations, chances
  animals/<id>/             an animal's manifest and SVG sprites (format: animals/README.md)
po/                         translations (desktop-pets.pot, ru.po)
tools/
  kawaii.py                 shared kit: poses, legs, tail, previews
  gen_cat.py, gen_dog.py    each species' head and extra poses → animals/<id>/sprites
  i18n.py                   extract strings, merge and compile translations
  install.sh, pack.sh       symlink install, zip build
docs/                       screenshots, GNOME 45+ porting plan
```

- Sprites are generated; don't edit them by hand:
  `python3 tools/gen_cat.py && python3 tools/gen_dog.py`. Previews (pose sheets and SVG
  animations) go to `preview/`.
- Translations: after changing user-visible strings run `python3 tools/i18n.py update`,
  translate the new entries in `po/*.po`, then `tools/install.sh` to compile them.
- Extension log: `journalctl -f -o cat /usr/bin/gnome-shell | grep -i -A5 desktop-pets`.
- New animal: see [animals/README.md](desktop-pets@ptenchik0/animals/README.md).
- CI checks JS syntax, the settings schema, translations and that committed sprites match
  the generators, and builds the zip.

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
