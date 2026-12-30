#!/usr/bin/env python3
"""Build a static publication or an editable local preview."""
import argparse
import json
import shutil
from pathlib import Path


def build(preview):
    source = Path("site")
    output = Path("dist-preview" if preview else "dist")
    data = output / "data"
    data.mkdir(parents=True, exist_ok=True)

    for name in ("app.js", "state.js", "styles.css", "data/catalog.json"):
        shutil.copyfile(source / name, output / name)
    shutil.copytree(source / "assets", output / "assets", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns(".DS_Store"))

    index = (source / "index.html").read_text(encoding="utf-8")
    recovery_files = ("recover.html", "recover.js")
    if preview:
        for name in recovery_files:
            shutil.copyfile(source / name, output / name)
    else:
        index = "".join(line for line in index.splitlines(keepends=True)
                        if "data-preview-only" not in line)
        index = index.replace('<body data-editable="true">', '<body>')
        for name in recovery_files:
            (output / name).unlink(missing_ok=True)
    (output / "index.html").write_text(index, encoding="utf-8")

    for name, variable in (("catalog", "GAME_CHASE_CATALOG"), ("personal", "GAME_CHASE_PERSONAL")):
        snapshot = source / "data" / f"{name}.json"
        payload = json.loads(snapshot.read_text(encoding="utf-8")) if snapshot.exists() else None
        (data / f"{name}.js").write_text(f"window.{variable} = {json.dumps(payload)};\n",
                                        encoding="utf-8")
    (data / "personal.json").unlink(missing_ok=True)
    (output / ".nojekyll").touch()
    print(f"Static build ready in {output}/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", action="store_true")
    build(parser.parse_args().preview)
