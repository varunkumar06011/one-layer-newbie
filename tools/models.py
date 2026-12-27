"""Makes the "on a model" pictures: every design on the back of a tee someone is
wearing, in every shirt colour. Run after changing a design or a colour:

    pip install pillow numpy opencv-python-headless
    python3 tools/models.py

The two photos in tools/source/models are from Burst, Shopify's free photo
library (see README). They are mock-ups, not photos of One Layer's own tees.
"""
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'source' / 'models'
OUT = ROOT / 'assets' / 'models'
SIZE = (720, 810)

# All numbers are pixels on the source photo.
MODELS = {
    'man': {
        'tee': [(822, 391), (850, 404), (905, 412), (955, 410), (1000, 400), (1030, 412), (1100, 455),
                (1142, 484), (1162, 508), (1182, 550), (1202, 592), (1216, 632), (1229, 690), (1180, 711),
                (1102, 730), (1104, 750), (1107, 820), (1109, 900), (1113, 940), (1120, 1000), (1129, 1060),
                (1137, 1100), (1142, 1148), (1090, 1161), (1000, 1171), (920, 1172), (830, 1167),
                (734, 1152), (734, 1140), (737, 1080), (741, 1040), (747, 960), (751, 860), (752, 770),
                (747, 721), (700, 725), (660, 717), (614, 696), (626, 660), (641, 600), (661, 520),
                (696, 470), (750, 440), (800, 405)],
        'trim': [],
        # back print: centre, top, torso width, how much the far side shrinks
        'print': {'cx': 925, 'top': 478, 'torso': 405, 'far': 1.0},
        'crop': (396, 100, 1454, 1290),
    },
    'woman': {
        'tee': [(818, 36), (850, 23), (950, 21), (1030, 27), (1083, 45), (1111, 62), (1151, 90),
                (1196, 131), (1226, 176), (1251, 236), (1265, 272), (1262, 320), (1262, 380), (1268, 402),
                (1265, 453), (1250, 465), (1230, 471), (1221, 500), (1216, 600), (1221, 700), (1225, 800),
                (1222, 900), (1219, 1000), (1217, 1090), (1205, 1171), (1100, 1190), (1010, 1202),
                (900, 1207), (800, 1203), (700, 1192), (640, 1178), (641, 1150), (666, 1080), (690, 1000),
                (703, 900), (722, 800), (740, 720), (746, 640), (748, 560), (756, 524), (700, 501),
                (620, 472), (539, 442), (540, 416), (556, 380), (576, 320), (601, 220), (626, 140),
                (651, 114), (730, 80)],
        # the source tee has coloured ringer trim, which ours does not
        'trim': [[(536, 410), (660, 440), (760, 490), (765, 532), (680, 505), (536, 452)],
                 [(1215, 425), (1272, 420), (1272, 468), (1222, 480)],
                 [(808, 20), (1090, 20), (1095, 56), (1000, 50), (900, 44), (810, 52)]],
        'print': {'cx': 985, 'top': 190, 'torso': 475, 'far': 0.93},
        'crop': (372, 0, 1469, 1234),
    },
}


def catalog():
    js = "import('./js/catalog.js').then(m => console.log(JSON.stringify({p: m.PRODUCTS, c: m.COLOURS})))"
    data = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT, text=True))
    return data['p'], data['c']


def polygon(shape, points):
    mask = np.zeros(shape, np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255, cv2.LINE_AA)
    return mask


def outline(photo, points):
    """The hand-traced outline, snapped to the real edges of the cloth."""
    traced = polygon(photo.shape[:2], points) > 127
    kernel = np.ones((3, 3), np.uint8)
    outer = cv2.dilate(traced.astype(np.uint8), kernel, iterations=7) > 0
    inner = cv2.erode(traced.astype(np.uint8), kernel, iterations=6) > 0
    labels = np.full(photo.shape[:2], cv2.GC_BGD, np.uint8)
    labels[outer] = cv2.GC_PR_BGD
    labels[traced] = cv2.GC_PR_FGD
    labels[inner] = cv2.GC_FGD
    cv2.setRNGSeed(1)
    empty = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(photo, labels, None, *empty, 6, cv2.GC_INIT_WITH_MASK)
    found = (np.isin(labels, (cv2.GC_FGD, cv2.GC_PR_FGD)) * 255).astype(np.uint8)
    # cloth has smooth edges: iron out the pixel-level zigzags
    return ((cv2.GaussianBlur(found, (0, 0), 4) > 127) * 255).astype(np.uint8)


def prepare(name, spec):
    """The photo, the tee's soft mask and its light-and-shadow map (1 = flat cloth)."""
    photo = np.array(Image.open(SRC / f'{name}.jpg').convert('RGB'))
    shape = photo.shape[:2]
    cloth = cv2.dilate(outline(photo, spec['tee']), np.ones((3, 3), np.uint8))
    mask = cv2.GaussianBlur(cloth, (0, 0), 1.0).astype(np.float32) / 255

    light = cv2.cvtColor(photo, cv2.COLOR_RGB2GRAY).astype(np.float32)
    inside = mask > 0.99
    base = np.percentile(light[inside], 62)
    shade = light / base

    saturation = cv2.cvtColor(photo, cv2.COLOR_RGB2HSV)[..., 1]
    for area in spec['trim']:
        zone = (polygon(shape, area) > 127) & (mask > 0.02)
        coloured = zone & ((saturation > 55) | (light < base * 0.55))
        coloured = cv2.dilate(coloured.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        coloured &= mask > 0.02
        if coloured.any():
            # keep the ribbing texture, lose the colour and its darkness
            smooth = cv2.medianBlur(np.clip(light, 0, 255).astype(np.uint8), 21).astype(np.float32)
            texture = np.clip(light / np.maximum(smooth, 1), 0.9, 1.08)
            shade[coloured] = 0.93 * texture[coloured]
    return photo.astype(np.float32), mask, shade


def dyed(photo, mask, shade, colour):
    rgb = np.array([int(colour['hex'][i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    s = shade[..., None]
    if colour.get('dark'):
        # dark cloth: keep the folds and add a little sheen so it is not a flat hole
        cloth = rgb * np.clip(s, 0, 1.3) ** 1.7 + np.clip(s - 0.72, 0, None) * 34
    else:
        cloth = rgb * np.clip(s, 0, 1.04) ** 1.15
    m = mask[..., None]
    return photo * (1 - m) + np.clip(cloth, 0, 255) * m


def printed(image, mask, shade, spec, art, width):
    """Lay the artwork on the back so that it bends and darkens with the folds."""
    spot = spec['print']
    unit = spot['torso'] / 1.96  # a tee is 1.96 units wide in the 3D model
    w = width * 1.08 * unit
    h = w * art.shape[0] / art.shape[1]
    limit = 1.62 * 1.08 * unit
    if h > limit:
        w, h = w * limit / h, limit
    left, right, top = spot['cx'] - w / 2, spot['cx'] + w / 2, spot['top']
    drop = h * (1 - spot['far']) / 2
    quad = np.float32([(left, top), (right, top + drop), (right, top + h - drop), (left, top + h)])

    # shrink first so fine lines do not break up
    small = cv2.resize(art, (max(1, round(w * 1.5)), max(1, round(h * 1.5))), interpolation=cv2.INTER_AREA)
    corners = np.float32([(0, 0), (small.shape[1], 0), (small.shape[1], small.shape[0]), (0, small.shape[0])])
    size = (image.shape[1], image.shape[0])
    flat = cv2.warpPerspective(small, cv2.getPerspectiveTransform(corners, quad), size, flags=cv2.INTER_LINEAR)

    soft = cv2.GaussianBlur(shade, (0, 0), 11)
    ys, xs = np.mgrid[0:size[1], 0:size[0]].astype(np.float32)
    xs += cv2.Sobel(soft, cv2.CV_32F, 1, 0, ksize=5) * 4
    ys += cv2.Sobel(soft, cv2.CV_32F, 0, 1, ksize=5) * 4
    flat = cv2.remap(flat, xs, ys, cv2.INTER_LINEAR).astype(np.float32)

    alpha = flat[..., 3:] / 255 * mask[..., None] * 0.97
    ink = flat[..., :3] * np.clip(shade, 0.45, 1.06)[..., None]
    return image * (1 - alpha) + ink * alpha


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    products, colours = catalog()
    for name, spec in MODELS.items():
        photo, mask, shade = prepare(name, spec)
        for colour in colours:
            shirt = dyed(photo, mask, shade, colour)
            for p in products:
                tone = p.get('tones', {}).get(colour['id'])
                art = Image.open(ROOT / 'assets' / 'art' / f"{p['id']}{f'-{tone}' if tone else ''}.webp")
                done = printed(shirt, mask, shade, spec, np.array(art.convert('RGBA')), p['width'])
                picture = Image.fromarray(np.clip(done, 0, 255).astype(np.uint8)).crop(spec['crop'])
                picture = picture.resize(SIZE, Image.LANCZOS)
                suffix = '' if colour['id'] == 'white' else f"-{colour['id']}"
                stem = OUT / f"{p['id']}-{name}{suffix}"
                picture.save(f'{stem}.webp', quality=82, method=6)
                picture.save(f'{stem}.jpg', quality=82)  # for WhatsApp link previews
        print('made', name)


if __name__ == '__main__':
    main()
