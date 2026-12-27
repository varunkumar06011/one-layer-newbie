"""Versions of each print for shirt colours where the original would get lost.

A print is split two ways:
  * lettering and flat ink: dark ink is swapped for a light ink;
  * pictures (rider's bike, samurai, bird...): kept exactly as drawn, on a white
    base with a thin white edge, so faces and figures never turn into negatives.
Regions are polygons in fractions of the artwork (0..1).
"""
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

LIGHT = (244, 242, 236)


def box(l, t, r, b):
    return [(l, t), (r, t), (r, b), (l, b)]


WHOLE = box(0, 0, 1, 1)

# name: {variant: recipe}
RECIPES = {
    "reverie": {
        "dark": {"picture": [(0.085, 0.482), (0.220, 0.437), (0.238, 0.392), (0.386, 0.392), (0.490, 0.414), (0.508, 0.335), (0.571, 0.272), (0.669, 0.244), (0.728, 0.278), (0.800, 0.375), (0.903, 0.545), (0.903, 0.738), (0.840, 0.815), (0.710, 0.815), (0.647, 0.738), (0.364, 0.738), (0.310, 0.815), (0.175, 0.815), (0.117, 0.726), (0.085, 0.613)]},
        # the lavender shadow would disappear into a lavender shirt
        "lavender": {"relight": "lavender"},
    },
    "base": {"dark": {"picture": WHOLE, "picture_only": "saturated"}},
    "daydreamer": {"dark": {"reverse": [(0, .735), (.17, .52), (.30, .40), (.50, .295), (.70, .40), (.85, .49), (1, .735)], "all_ink": True}},
    "lone-wolf": {"dark": {"picture": box(0, 0, 1, .785)}},
    "who-are-you": {
        "dark": {"picture": box(0, .185, 1, .845)},
        "blue": {"picture": box(0, .185, 1, .845), "red_to_light": True},
    },
    "dont-look-back": {
        "dark": {"picture": [(0, 0), (1, 0), (1, .53), (.80, .53), (.80, 1), (0, 1)]},
    },
    "twenty-six": {"dark": {"all_ink": True}},
    "web-mask": {"dark": {}, "blue": {"all_ink": True}},
}


def region(size, polygon):
    w, h = size
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon([(x * w, y * h) for x, y in polygon], fill=255)
    return mask


def grow(mask, px):
    """Rounded dilation: blur, then keep anything the blur touched."""
    soft = mask.filter(ImageFilter.GaussianBlur(px / 2))
    return soft.point(lambda v: 255 if v > 8 else 0)


def shrink(mask, px):
    soft = mask.filter(ImageFilter.GaussianBlur(px / 2))
    return soft.point(lambda v: 255 if v > 247 else 0)


def fill_holes(mask):
    pad = Image.new("L", (mask.width + 2, mask.height + 2), 0)
    pad.paste(mask, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    return pad.point(lambda v: 0 if v == 128 else 255).crop((1, 1, mask.width + 1, mask.height + 1))


def relight(art, mode):
    """Swap ink colours: which pixels become the light ink depends on `mode`."""
    a = np.asarray(art, dtype=np.float32)
    rgb = a[..., :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    spread = hi - lo
    if mode == "all":
        pick = np.ones(hi.shape, bool)
    elif mode == "neutral":          # black and grey; keeps blue, red, lavender
        pick = spread < 28
    elif mode == "neutral+red":
        pick = (spread < 28) | ((rgb[..., 0] > rgb[..., 2] + 40) & (rgb[..., 0] > rgb[..., 1] + 40))
    else:                            # "lavender": only the soft purple
        pick = (spread >= 14) & (rgb[..., 2] > rgb[..., 1]) & (hi > 70)
    out = a.copy()
    if mode != "lavender":
        cover = out[..., 3] / 255
        solid = ~pick & (cover > 0.35)
        out[solid, :3] = out[solid, :3] * cover[solid, None] + 255 * (1 - cover[solid, None])
        out[~pick, 3] = np.clip(out[~pick, 3] / 0.5, 0, 255)
    out[pick, :3] = LIGHT
    if mode == "lavender":
        out[pick, 3] = np.clip(out[pick, 3] * 1.5, 0, 255)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def make(art, recipe):
    """art: the transparent original. Returns the adapted RGBA print."""
    if recipe.get("relight"):
        return relight(art, recipe["relight"])

    size = art.size
    alpha = art.getchannel("A")
    flat = Image.new("RGBA", size, (255, 255, 255, 255))
    flat.alpha_composite(art)        # the artwork as drawn on white

    mode = "all" if recipe.get("all_ink") else "neutral+red" if recipe.get("red_to_light") else "neutral"
    out = relight(art, mode)
    unit = max(3, size[0] // 110)

    if "picture" in recipe:
        ink = alpha.point(lambda v: 255 if v > 45 else 0)
        if recipe.get("picture_only") == "saturated":
            rgb = np.asarray(art, dtype=np.int16)
            sat = (rgb[..., :3].max(axis=2) - rgb[..., :3].min(axis=2) > 45) & (rgb[..., 3] > 60)
            ink = Image.fromarray((sat * 255).astype(np.uint8), "L")
        ink = ImageChops.multiply(ink, region(size, recipe["picture"]))
        solid = fill_holes(shrink(grow(ink, unit * 2), unit * 2))   # close gaps, fill inside
        solid = grow(shrink(solid, unit), unit)                     # drop loose specks
        edge = grow(solid, unit).filter(ImageFilter.GaussianBlur(1.1))
        picture = flat.copy()
        picture.putalpha(ImageChops.multiply(edge, region(size, recipe["picture"])))
        out.alpha_composite(picture)

    if "reverse" in recipe:
        # one-colour picture on a dark shirt: print the light parts, not the dark ones
        area = region(size, recipe["reverse"])
        ink = ImageChops.multiply(alpha.point(lambda v: 255 if v > 60 else 0), area)
        solid = fill_holes(shrink(grow(ink, unit * 5), unit * 5))
        rim = ImageChops.subtract(solid, shrink(solid, 6))
        light = ImageChops.lighter(ImageChops.multiply(ImageChops.invert(alpha), solid), rim)
        snow = Image.new("RGBA", size, LIGHT + (0,))
        snow.putalpha(light)
        out.paste((0, 0, 0, 0), (0, 0), area)
        out.alpha_composite(Image.composite(snow, Image.new("RGBA", size, (0, 0, 0, 0)), area))

    return out
