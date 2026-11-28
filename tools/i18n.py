#!/usr/bin/env python3
"""Keep translations in sync.

Translatable strings are `_('...')` calls in the extension's JavaScript plus the animal
manifests' `name` and behavior `label` fields (prefs.js passes those through gettext).

    python3 tools/i18n.py update          # regenerate po/desktop-pets.pot, merge it into po/*.po
    python3 tools/i18n.py compile DIR     # build DIR/locale/<lang>/LC_MESSAGES/desktop-pets.mo
    python3 tools/i18n.py check           # fail if the .pot is stale or a .po is incomplete
"""
import json
import os
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "desktop-pets@ptenchik0"
PO = ROOT / "po"
DOMAIN = "desktop-pets"
CALL = re.compile(r"""\b_\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*\)""")


def extract():
    """Ordered {msgid: [source refs]}."""
    found = {}
    for js in sorted(EXT.rglob("*.js")):
        for n, text in enumerate(js.read_text().splitlines(), 1):
            for m in CALL.finditer(text):
                msgid = (m.group(1) if m.group(1) is not None else m.group(2)).replace("\\'", "'")
                found.setdefault(msgid, []).append(f"{js.relative_to(ROOT)}:{n}")
    for manifest in sorted(EXT.glob("animals/*/animal.json")):
        ref = str(manifest.relative_to(ROOT))
        data = json.loads(manifest.read_text())
        strings = [data.get("name")] + [b.get("label") for b in data.get("behaviors", {}).values()]
        for msgid in filter(None, strings):
            found.setdefault(msgid, []).append(ref)
    return found


def quote(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def pot_text():
    out = ['msgid ""', 'msgstr ""',
           '"Project-Id-Version: desktop-pets\\n"',
           '"Content-Type: text/plain; charset=UTF-8\\n"',
           '"Content-Transfer-Encoding: 8bit\\n"', ""]
    for msgid, refs in extract().items():
        out += [f"#: {' '.join(refs)}", f"msgid {quote(msgid)}", 'msgstr ""', ""]
    return "\n".join(out)


def update():
    PO.mkdir(exist_ok=True)
    pot = PO / f"{DOMAIN}.pot"
    pot.write_text(pot_text())
    for po in sorted(PO.glob("*.po")):
        subprocess.run(["msgmerge", "--quiet", "--update", "--backup=none", str(po), str(pot)], check=True)
    print(f"updated {pot.relative_to(ROOT)} and {len(list(PO.glob('*.po')))} translation(s)")


def compile_to(target):
    for po in sorted(PO.glob("*.po")):
        out = pathlib.Path(target) / "locale" / po.stem / "LC_MESSAGES" / f"{DOMAIN}.mo"
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["msgfmt", "--check", "-o", str(out), str(po)], check=True)
        print(f"compiled {out}")


def check():
    ok = True
    pot = PO / f"{DOMAIN}.pot"
    if not pot.exists() or pot.read_text() != pot_text():
        print(f"{pot.relative_to(ROOT)} is stale: run tools/i18n.py update")
        ok = False
    for po in sorted(PO.glob("*.po")):
        stats = subprocess.run(["msgfmt", "--check", "--statistics", "-o", "/dev/null", str(po)],
                               capture_output=True, text=True, env={**os.environ, "LC_ALL": "C"})
        report = (stats.stdout + stats.stderr).strip()
        print(f"{po.name}: {report}")
        if stats.returncode or "untranslated" in report or "fuzzy" in report:
            ok = False
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "update":
        update()
    elif cmd == "compile" and len(sys.argv) == 3:
        compile_to(sys.argv[2])
    elif cmd == "check":
        check()
    else:
        sys.exit(__doc__)
