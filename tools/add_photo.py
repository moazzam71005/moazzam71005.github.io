"""Add photos to the gallery. Drag pictures onto add-photo.cmd, or run:
    python tools/add_photo.py photo1.jpg photo2.png

Asks for a caption and date, makes the picture web-sized, and removes hidden
details such as the GPS location. Needs Pillow: python -m pip install pillow
"""
import datetime as dt
import json
import pathlib
import re
import subprocess
import sys

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is missing. Run this once: python -m pip install pillow")

try:
    import pillow_heif  # optional: python -m pip install pillow-heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

ROOT = pathlib.Path(__file__).resolve().parent.parent
FOLDER = ROOT / "gallery"
LIST = FOLDER / "photos.js"
START = "window.PHOTOS = "


def load():
    text = LIST.read_text(encoding="utf8")
    head, body = text.split(START, 1)
    return head, json.loads(body.strip().rstrip(";"))


def save(head, photos):
    rows = ",\n".join("  " + json.dumps(p, ensure_ascii=False) for p in photos)
    LIST.write_text(f"{head}{START}[\n{rows}\n];\n", encoding="utf8", newline="\n")


def valid(date):
    for form in ("%Y-%m-%d", "%Y-%m", "%Y"):
        try:
            dt.datetime.strptime(date, form)
            return bool(re.fullmatch(r"\d{4}(-\d\d){0,2}", date))
        except ValueError:
            pass
    return False


def taken(img):
    exif = img.getexif()
    raw = exif.get_ifd(0x8769).get(0x9003) or exif.get(0x0132) or ""
    guess = str(raw)[:10].replace(":", "-")
    return guess if valid(guess) else dt.date.today().isoformat()


def add(path, photos):
    img = Image.open(path)
    guess = taken(img)
    print(f"\n{path.name}")
    caption = ""
    while not caption:
        caption = input("  Caption: ").strip()
    date = input(f"  Date, like 2026-12-14 or 2026-12 [{guess}]: ").strip() or guess
    while not valid(date):
        date = input("  Please use 2026-12-14, 2026-12 or 2026: ").strip()
    fun = input("  Just for fun, not work? y/n [n]: ").strip().lower() == "y"
    album = " ".join(input("  Album, like Hunza trip (optional): ").split()) if fun else ""
    thoughts = input("  Your thoughts (optional): ").strip() if fun else ""
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((1800, 1800), Image.LANCZOS)
    stem = re.sub(r"[^a-z0-9]+", "-", caption.lower()).strip("-")[:40].strip("-") or "photo"
    name, n = f"{stem}.jpg", 2
    while (FOLDER / name).exists():
        name, n = f"{stem}-{n}.jpg", n + 1
    clean = Image.new("RGB", img.size)
    clean.paste(img)  # a fresh image carries no location or camera data
    clean.save(FOLDER / name, quality=85, optimize=True, progressive=True)
    extra = {"kind": "fun"} if fun else {}
    mates = [i for i, p in enumerate(photos) if album and p.get("kind") == "fun" and p.get("album", "").lower() == album.lower()]
    if album:
        extra["album"] = photos[mates[0]]["album"] if mates else album
    if thoughts:
        extra["thoughts"] = thoughts
    photos.insert(mates[-1] + 1 if mates else 0, {"file": name, "date": date, "caption": caption, "w": img.width, "h": img.height, **extra})
    print(f"  Added as gallery/{name}")


def main():
    files = [pathlib.Path(a) for a in sys.argv[1:]]
    if not files:
        sys.exit("Drag one or more pictures onto add-photo.cmd.")
    head, photos = load()
    before = len(photos)
    for f in files:
        try:
            add(f, photos)
            save(head, photos)
        except (OSError, ValueError) as e:
            print(f"  Skipped {f.name}: {e}\n  For iPhone HEIC photos, run this once: python -m pip install pillow-heif")
    added = len(photos) - before
    if added and input("\nPublish to the website now? y/n: ").strip().lower() == "y":
        git = ["git", "-C", str(ROOT)]
        subprocess.run([*git, "add", "gallery"], check=True)
        subprocess.run([*git, "commit", "-m", f"Add {added} gallery photo{'s' if added > 1 else ''}", "--", "gallery"], check=True)
        subprocess.run([*git, "push"], check=True)
        print("Done. It shows up on the site in a few minutes.")
    elif added:
        print("Saved on this computer only. Commit and push when you are ready.")


if __name__ == "__main__":
    main()
