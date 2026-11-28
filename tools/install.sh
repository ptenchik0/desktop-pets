#!/usr/bin/env bash
# Symlink the extension into the user's extensions dir and compile its schemas and translations.
set -euo pipefail

UUID="desktop-pets@ptenchik0"
SRC="$(cd "$(dirname "$0")/.." && pwd)/$UUID"
DEST="$HOME/.local/share/gnome-shell/extensions/$UUID"

glib-compile-schemas "$SRC/schemas"
python3 "$(dirname "$0")/i18n.py" compile "$SRC"

mkdir -p "$(dirname "$DEST")"
if [ -e "$DEST" ] && [ ! -L "$DEST" ]; then
    echo "Refusing to replace non-symlink $DEST" >&2
    exit 1
fi
ln -sfn "$SRC" "$DEST"

echo "Installed: $DEST -> $SRC"
echo "X11: Alt+F2, r, Enter — then: gnome-extensions enable $UUID"
