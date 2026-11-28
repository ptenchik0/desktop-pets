#!/usr/bin/env bash
# Build an installable zip: dist/desktop-pets@ptenchik0.shell-extension.zip
# Install elsewhere with: gnome-extensions install --force <zip>
set -euo pipefail

UUID="desktop-pets@ptenchik0"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/$UUID"

mkdir -p "$ROOT/dist"  # gnome-extensions 42 segfaults if the out dir is missing
gnome-extensions pack "$SRC" \
    --extra-source=lib \
    --extra-source=animals \
    --schema=schemas/org.gnome.shell.extensions.desktop-pets.gschema.xml \
    --podir="$ROOT/po" \
    --out-dir="$ROOT/dist" \
    --force

echo "Built: $ROOT/dist/$UUID.shell-extension.zip"
