"""Makes the "on a model" pictures: every design, big on the back of an oversized
tee someone is wearing, in every shirt colour. Run after changing a design or a
colour:

    pip install pillow numpy opencv-python-headless
    python3 tools/models.py

The two photos in tools/source/models are mock-ups supplied by One Layer. Each
already had a print on it, which is wiped off here before ours goes on.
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
    'curly': {
        'zoom': 1,
        'own': 'black',  # the colour the photo was taken in
        'tee': [(518, 313), (565, 308), (612, 308), (659, 309), (704, 318), (753, 341), (800, 371),
                (853, 412), (894, 453), (924, 494), (941, 541), (965, 588), (994, 653), (1024, 706),
                (1042, 741), (1024, 753), (976, 771), (929, 788), (871, 809), (867, 824), (865, 882),
                (865, 941), (867, 1000), (864, 1035), (855, 1065), (848, 1088), (812, 1124), (753, 1147),
                (659, 1165), (588, 1165), (494, 1159), (424, 1141), (376, 1112), (359, 1071), (355, 1012),
                (359, 941), (360, 871), (361, 812), (359, 804), (294, 791), (235, 771), (188, 744),
                (206, 694), (235, 624), (265, 553), (294, 494), (318, 435), (341, 406), (388, 371),
                (447, 341)],
        # where the old print is, to be wiped
        'old': [(408, 452), (846, 452), (846, 690), (852, 925), (408, 925)],
        'patch': (470, 950, 780, 1100),  # plain cloth to measure the grain on
        # back print: centre, top, widest, tallest
        'print': (627, 470, 440, 465),
        'crop': (45, 0, 1181, 1278),
    },
    'classic': {
        'zoom': 2,
        'own': 'beige',
        'tee': [(470, 145), (490, 141), (515, 140), (535, 142), (550, 147), (580, 159), (605, 170),
                (625, 185), (640, 205), (652, 235), (665, 270), (676, 305), (689, 333), (680, 335),
                (650, 341), (628, 346), (609, 347), (609, 348), (612, 375), (614, 425), (615, 475),
                (616, 525), (616, 542), (580, 548), (540, 549), (500, 550), (450, 548), (414, 544),
                (413, 500), (413, 450), (412, 400), (411, 350), (412, 349), (390, 344), (365, 340),
                (345, 333), (353, 300), (365, 260), (375, 225), (390, 195), (405, 178), (430, 162),
                (470, 146)],
        'old': [(441, 181), (569, 181), (580, 215), (588, 410), (441, 410)],
        'patch': (450, 420, 575, 530),
        'print': (514, 181, 162, 225),
        'crop': (280, 34, 747, 559),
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


def outline(photo, points, zoom):
    """The hand-traced outline, snapped to the real edges of the cloth."""
    traced = polygon(photo.shape[:2], points) > 127
    kernel = np.ones((3, 3), np.uint8)
    outer = cv2.dilate(traced.astype(np.uint8), kernel, iterations=6 * zoom) > 0
    inner = cv2.erode(traced.astype(np.uint8), kernel, iterations=6 * zoom) > 0
    labels = np.full(photo.shape[:2], cv2.GC_BGD, np.uint8)
    labels[outer] = cv2.GC_PR_BGD
    labels[traced] = cv2.GC_PR_FGD
    labels[inner] = cv2.GC_FGD
    cv2.setRNGSeed(1)
    empty = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(photo, labels, None, *empty, 6, cv2.GC_INIT_WITH_MASK)
    found = (np.isin(labels, (cv2.GC_FGD, cv2.GC_PR_FGD)) * 255).astype(np.uint8)
    # cloth has smooth edges: iron out the pixel-level zigzags
    return ((cv2.GaussianBlur(found, (0, 0), 1.6 * zoom) > 127) * 255).astype(np.uint8)


def wiped(photo, hole, patch, zoom):
    """The photo with its old print gone: shading carried across, grain put back."""
    ys, xs = np.nonzero(hole)
    top, bottom = int(ys.min()), int(ys.max())
    soft = cv2.GaussianBlur(photo, (0, 0), 1.5 * zoom)

    # the cloth just above and just below the print says how the light falls across
    above = soft[top - 7 * zoom:top - 2 * zoom].mean(axis=0, keepdims=True)
    below = soft[bottom + 3 * zoom:bottom + 12 * zoom].mean(axis=0, keepdims=True)
    above = cv2.GaussianBlur(above, (0, 0), 9 * zoom, sigmaY=0.1)[0]
    broad = cv2.GaussianBlur(below, (0, 0), 9 * zoom, sigmaY=0.1)[0]
    folds = cv2.GaussianBlur(below, (0, 0), 2 * zoom, sigmaY=0.1)[0] - broad

    t = np.clip((np.arange(photo.shape[0]) - top) / (bottom - top), 0, 1)[:, None, None]
    low = above[None] * (1 - t) + broad[None] * t
    # folds under the print run up into it, fading as they go
    fade = np.exp(-(bottom - np.arange(photo.shape[0])) / (70 * zoom))[:, None, None]
    low = (low + folds[None] * np.clip(fade, 0, 1)).astype(np.float32)

    # meet the cloth at the left and right edges of the wiped area
    reach = 16 * zoom
    gap = np.zeros((photo.shape[0], 2, 3), np.float32)
    ends = np.zeros((photo.shape[0], 2), np.float32)
    for y in range(top, bottom + 1):
        row = np.nonzero(hole[y])[0]
        if len(row):
            ends[y] = row[0], row[-1]
            gap[y, 0] = soft[y, row[0] - 2 * zoom] - low[y, row[0]]
            gap[y, 1] = soft[y, row[-1] + 2 * zoom] - low[y, row[-1]]
    gap[top:bottom + 1] = cv2.GaussianBlur(gap[top:bottom + 1], (0, 0), 0.1, sigmaY=8 * zoom)
    across = np.arange(photo.shape[1])[None, :]
    for side in (0, 1):
        near = np.exp(-np.abs(across - ends[:, side:side + 1]) / reach)[..., None]
        low += (gap[:, side:side + 1] * near).astype(np.float32)

    # match the strength of the cloth's own grain with even noise, which cannot
    # repeat into a visible pattern the way a tiled patch does
    x0, y0, x1, y1 = patch
    clean = photo[y0:y1, x0:x1].mean(axis=2)
    strength = float((clean - cv2.GaussianBlur(clean, (0, 0), 3 * zoom)).std())
    noise = np.random.default_rng(1).standard_normal(photo.shape[:2]).astype(np.float32)
    noise = cv2.GaussianBlur(noise, (0, 0), 0.6 * zoom)
    grain = (noise * 0.45 * strength / noise.std())[..., None]

    blend = cv2.GaussianBlur(hole, (0, 0), 2 * zoom).astype(np.float32)[..., None] / 255
    return photo * (1 - blend) + np.clip(low + grain, 0, 255) * blend


def prepare(name, spec):
    """The blank tee: photo, soft mask and light-and-shadow map (1 = flat cloth)."""
    zoom = spec['zoom']
    image = Image.open(SRC / f'{name}.jpg').convert('RGB')
    image = image.resize((image.width * zoom, image.height * zoom), Image.LANCZOS)
    photo = np.array(image)
    at = lambda points: [(x * zoom, y * zoom) for x, y in points]

    cloth = outline(photo, at(spec['tee']), zoom)
    hole = polygon(photo.shape[:2], at(spec['old']))
    if spec['own'] == 'black':
        # black cloth on a white wall: anything pale outside the print is wall
        cloth[(cv2.cvtColor(photo, cv2.COLOR_RGB2GRAY) > 110) & (hole == 0)] = 0
    mask = cv2.GaussianBlur(cloth, (0, 0), 0.9).astype(np.float32) / 255
    hole[cv2.erode(cloth, np.ones((5, 5), np.uint8)) == 0] = 0
    blank = wiped(photo.astype(np.float32), hole, [v * zoom for v in spec['patch']], zoom)

    light = cv2.cvtColor(blank.astype(np.float32), cv2.COLOR_RGB2GRAY)
    base = float(np.median(light[mask > 0.99]))
    if base < 60:
        # black cloth: dividing by almost nothing would only magnify noise
        smooth = cv2.GaussianBlur(light, (0, 0), 1.2 * zoom)
        shade = 0.98 + (smooth - base) / 75 + (light - smooth) / 110
    else:
        shade = light / base

    # a soft shadow along the edge keeps a pale tee apart from a white wall
    inside = cv2.distanceTransform(cloth, cv2.DIST_L2, 3)
    edge = 1 - 0.14 * np.clip(1 - inside / (9 * zoom), 0, 1)
    return blank, mask, shade, edge


def dyed(blank, mask, shade, edge, colour, own):
    if colour['id'] == own:
        return blank  # already that colour: leave the photograph alone
    rgb = np.array([int(colour['hex'][i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    s = shade[..., None]
    if colour.get('dark'):
        # dark cloth: keep the folds and add a little sheen so it is not a flat hole
        cloth = rgb * np.clip(s, 0, 1.3) ** 1.7 + np.clip(s - 0.72, 0, None) * 34
    else:
        cloth = rgb * (np.clip(s, 0, 1.04) ** 1.15) * edge[..., None]
    m = mask[..., None]
    return blank * (1 - m) + np.clip(cloth, 0, 255) * m


def printed(image, mask, shade, spec, art):
    """Lay the artwork big on the back so that it bends and darkens with the folds."""
    zoom = spec['zoom']
    cx, top, widest, tallest = [v * zoom for v in spec['print']]
    scale = min(widest / art.shape[1], tallest / art.shape[0])
    w, h = art.shape[1] * scale, art.shape[0] * scale
    quad = np.float32([(cx - w / 2, top), (cx + w / 2, top), (cx + w / 2, top + h), (cx - w / 2, top + h)])

    # shrink first so fine lines do not break up
    small = cv2.resize(art, (max(1, round(w * 1.5)), max(1, round(h * 1.5))), interpolation=cv2.INTER_AREA)
    corners = np.float32([(0, 0), (small.shape[1], 0), (small.shape[1], small.shape[0]), (0, small.shape[0])])
    size = (image.shape[1], image.shape[0])
    flat = cv2.warpPerspective(small, cv2.getPerspectiveTransform(corners, quad), size, flags=cv2.INTER_LINEAR)

    soft = cv2.GaussianBlur(shade, (0, 0), 7 * zoom)
    ys, xs = np.mgrid[0:size[1], 0:size[0]].astype(np.float32)
    xs += cv2.Sobel(soft, cv2.CV_32F, 1, 0, ksize=5) * 4
    ys += cv2.Sobel(soft, cv2.CV_32F, 0, 1, ksize=5) * 4
    flat = cv2.remap(flat, xs, ys, cv2.INTER_LINEAR).astype(np.float32)

    alpha = flat[..., 3:] / 255 * mask[..., None] * 0.97
    folds = 1 + (cv2.GaussianBlur(shade, (0, 0), zoom) - 1) * 0.6
    ink = flat[..., :3] * np.clip(folds, 0.55, 1.05)[..., None]
    return image * (1 - alpha) + ink * alpha


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    products, colours = catalog()
    for name, spec in MODELS.items():
        blank, mask, shade, edge = prepare(name, spec)
        crop = [v * spec['zoom'] for v in spec['crop']]
        for colour in colours:
            shirt = dyed(blank, mask, shade, edge, colour, spec['own'])
            for p in products:
                tone = p.get('tones', {}).get(colour['id'])
                art = Image.open(ROOT / 'assets' / 'art' / f"{p['id']}{f'-{tone}' if tone else ''}.webp")
                done = printed(shirt, mask, shade, spec, np.array(art.convert('RGBA')))
                picture = Image.fromarray(np.clip(done, 0, 255).astype(np.uint8)).crop(crop)
                picture = picture.resize(SIZE, Image.LANCZOS)
                suffix = '' if colour['id'] == 'white' else f"-{colour['id']}"
                stem = OUT / f"{p['id']}-{name}{suffix}"
                picture.save(f'{stem}.webp', quality=82, method=6)
                picture.save(f'{stem}.jpg', quality=82)  # for WhatsApp link previews
        print('made', name)


if __name__ == '__main__':
    main()
