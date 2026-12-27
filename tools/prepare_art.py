"""Turn the flat design files in tools/source into transparent print art.

White paper becomes transparent ("colour to alpha"), so on a white tee the
print looks exactly like the original file. Run: python3 tools/prepare_art.py
Versions for dark and coloured shirts are made by tools/variants.py.
To add a design: drop the file in tools/source, add a line to DESIGNS (and a
recipe in variants.py), run this, then add the design to js/catalog.js.
"""
from pathlib import Path

import numpy as np
from PIL import Image

import variants

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "source"

# name: (source file, crop box or None). Crops drop frames and generator marks.
DESIGNS = {
    "reverie": ("reverie.jpg", None),
    "base": ("base.jpg", None),
    "daydreamer": ("daydreamer.jpg", (200, 30, 960, 828)),
    "lone-wolf": ("lone-wolf.jpg", (50, 100, 550, 592)),
    "who-are-you": ("who-are-you.jpg", (370, 55, 660, 478)),
    "dont-look-back": ("dont-look-back.jpg", (375, 45, 655, 495)),
    "twenty-six": ("twenty-six.jpg", None),
    "web-mask": ("web-mask.jpg", (30, 240, 660, 1170)),
}


def to_alpha(img, floor=0.05):
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    a = 1.0 - rgb.min(axis=2) / 255.0
    a = np.clip((a - floor) / (0.92 - floor), 0, 1)
    safe = np.maximum(a, 1e-3)[..., None]
    colour = np.clip((rgb - 255.0 * (1 - safe)) / safe, 0, 255)
    out = np.dstack([colour, a * 255]).astype(np.uint8)
    out[a == 0] = (0, 0, 0, 0)
    return Image.fromarray(out, "RGBA")


def trim(img, pad=8):
    box = img.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    l, t, r, b = box
    return img.crop((max(l - pad, 0), max(t - pad, 0), min(r + pad, img.width), min(b + pad, img.height)))


def main():
    (ROOT / "assets" / "art").mkdir(parents=True, exist_ok=True)
    for name, (file, box) in DESIGNS.items():
        img = Image.open(SRC / file)
        if box:
            img = img.crop(box)
        out = trim(to_alpha(img))
        if max(out.size) > 1200:
            out.thumbnail((1200, 1200), Image.LANCZOS)
        margin = max(8, out.width // 45)  # room for the white edge on dark shirts
        padded = Image.new("RGBA", (out.width + 2 * margin, out.height + 2 * margin), (0, 0, 0, 0))
        padded.paste(out, (margin, margin))
        out = padded
        out.save(ROOT / "assets" / "art" / f"{name}.webp", quality=92, method=6)
        for tone, recipe in variants.RECIPES.get(name, {}).items():
            variants.make(out, recipe).save(ROOT / "assets" / "art" / f"{name}-{tone}.webp", quality=92, method=6)
        print(f"{name:16s} {out.size[0]}x{out.size[1]}  aspect={out.size[0]/out.size[1]:.3f}")

    logo = trim(to_alpha(Image.open(SRC / "logo.png"), floor=0.1), pad=4)
    ink = Image.new("RGBA", logo.size, (15, 17, 22, 0))
    ink.putalpha(logo.getchannel("A"))
    ink.save(ROOT / "assets" / "brand" / "logo.png", optimize=True)
    print("logo", ink.size)


if __name__ == "__main__":
    main()
