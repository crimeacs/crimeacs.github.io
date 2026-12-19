"""Make small WebP copies of the pictures used on cards and lists.

Run `python3 thumbs.py` from this directory after adding or changing an article picture.
Needs `cwebp` (brew install webp). The build uses a thumbnail when one exists.
"""
from pathlib import Path
from subprocess import run
import json
import re

SOURCE = Path(__file__).resolve().parent
OUT = SOURCE / "assets" / "thumbs"
WIDTH = 560  # twice the widest card picture


def name(src):
    return re.sub(r"[^a-z0-9]+", "-", src.lower().rsplit(".", 1)[0]).strip("-") + ".webp"


def pictures():
    found = {"/assets/artemii-novoselov.jpg"}
    found.update(e["social"] for e in json.loads((SOURCE / "writing.json").read_text())["articles"] if e.get("social"))
    found.update(re.findall(r'"(/assets/[^"]+\.(?:jpg|jpeg|png|webp))"', (SOURCE / "build.py").read_text()))
    return sorted(found)


def main():
    OUT.mkdir(exist_ok=True)
    wanted = set()
    for src in pictures():
        original = SOURCE / src.lstrip("/")
        if not original.exists() or original.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        target = OUT / name(src)
        wanted.add(target.name)
        if target.exists() and target.stat().st_mtime >= original.stat().st_mtime:
            continue
        run(["cwebp", "-quiet", "-q", "78", "-resize", str(WIDTH), "0", str(original), "-o", str(target)], check=True)
        if target.stat().st_size >= original.stat().st_size:
            target.unlink()  # already small enough
            wanted.discard(target.name)
    for stale in OUT.glob("*.webp"):
        if stale.name not in wanted:
            stale.unlink()


if __name__ == "__main__":
    main()
