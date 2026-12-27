/* The garment. No model files: both shirts are built here from their outlines,
 * "inflated" away from the seams, creased, then finished with ribs, a polo
 * collar, placket and buttons. Prints are patches that follow the same surface.
 */
import * as T from '../assets/vendor/three.min.js';

/* ---------- patterns (right half; the left is mirrored) ---------- */

const CUTS = {
  oversized: {
    neck: [0.36, 1.3], shoulder: [1.08, 1.08], sleeveTop: [1.42, 0.78], cuffOut: [1.66, 0.34],
    cuffIn: [1.3, 0.14], armpit: [0.98, 0.5], waist: [0.955, -0.4], hem: [0.985, -1.38],
    dipFront: 0.25, dipBack: 0.08,
  },
  collar: {
    neck: [0.31, 1.3], shoulder: [0.91, 1.11], sleeveTop: [1.18, 0.86], cuffOut: [1.4, 0.48],
    cuffIn: [1.09, 0.32], armpit: [0.83, 0.62], waist: [0.775, -0.3], hem: [0.815, -1.36],
    dipFront: 0.24, dipBack: 0.07,
  },
};

/* Where prints may go: top edge and scale for each style and side. */
export const PRINT_AREA = {
  oversized: { front: { top: 0.8, scale: 1 }, back: { top: 0.92, scale: 1.08, box: [1.42, 1.62] } },
  collar: { front: { top: 0.42, scale: 0.72 }, back: { top: 0.88, scale: 0.9, box: [1.12, 1.46] } },
};
const MAX_PRINT_HEIGHT = 1.62;

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function hash(i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v)
    + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v - 0.5;
}

function neckline(cut, dip, steps = 28) {
  const [nx, ny] = cut.neck;
  const pts = [];
  for (let k = 0; k <= steps; k++) {
    const a = (Math.PI * k) / steps;
    pts.push([nx * Math.cos(a), ny - dip * Math.pow(Math.sin(a), 0.85)]);
  }
  return pts; // right neck point to left neck point
}

function outline(cut, dip) {
  const R = [cut.hem, cut.waist, cut.armpit, cut.cuffIn, cut.cuffOut, cut.sleeveTop, cut.shoulder, cut.neck];
  const L = R.map(([x, y]) => [-x, y]);
  const neck = neckline(cut, dip);
  return [...R, ...neck.slice(1, -1), ...L.reverse()];
}

function seams(cut) {
  const half = [cut.hem, cut.waist, cut.armpit, cut.cuffIn];
  const top = [cut.cuffOut, cut.sleeveTop, cut.shoulder, cut.neck];
  const segs = [];
  for (const s of [1, -1]) {
    for (const chain of [half, top]) {
      for (let i = 0; i < chain.length - 1; i++) {
        segs.push([s * chain[i][0], chain[i][1], s * chain[i + 1][0], chain[i + 1][1]]);
      }
    }
  }
  return segs;
}

function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + t * dx, ay + t * dy];
}

function surfaceFor(cut) {
  const segs = seams(cut);
  const [ax, ay] = cut.armpit;
  return function depth(x, y, side) {
    let d = Infinity;
    for (const s of segs) {
      const [cx, cy] = closestOnSegment(x, y, s[0], s[1], s[2], s[3]);
      d = Math.min(d, Math.hypot(x - cx, y - cy));
    }
    const t = Math.min(1, d / 0.3);
    const round = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
    const thick = 0.235 * (1 - 0.42 * smooth(0.75, 1.35, y)) * (1 - 0.38 * smooth(ax, ax + 0.42, Math.abs(x)));

    const phase = side > 0 ? 0 : 2.1;
    let fold = 0.02 * Math.sin(x * 7.4 + 1.4 * Math.sin(y * 2.3 + phase) + phase) * smooth(0.25, -1.15, y);
    const dx = Math.abs(x) - (ax - 0.08), dy = y - (ay - 0.08);
    fold += 0.026 * Math.sin((dx * 0.75 + dy) * 21) * Math.exp(-(dx * dx + dy * dy) / 0.085);
    fold += 0.012 * Math.sin((y * 9 + x * x * 3) + phase) * Math.exp(-((y + 0.45) ** 2) / 0.09) * smooth(0.25, 0.8, Math.abs(x));
    fold += 0.012 * noise(x * 4.3 + phase, y * 3.1);

    return (thick + fold) * round;
  };
}

/* ---------- meshing: a grid clipped to the outline ---------- */

function panel(poly, depth, side, step) {
  const n = poly.length;
  const sdf = (x, y) => {
    let d = Infinity, inside = false, qx = 0, qy = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      const [cx, cy] = closestOnSegment(x, y, xi, yi, xj, yj);
      const dist = Math.hypot(x - cx, y - cy);
      if (dist < d) { d = dist; qx = cx; qy = cy; }
    }
    return [inside ? d : -d, qx, qy];
  };

  const maxX = Math.max(...poly.map((p) => Math.abs(p[0]))) + step;
  const minY = Math.min(...poly.map((p) => p[1])) - step;
  const maxY = Math.max(...poly.map((p) => p[1])) + step;
  const nx = Math.ceil((2 * maxX) / step), ny = Math.ceil((maxY - minY) / step);
  const gx = (i) => -maxX + (2 * maxX * i) / nx;
  const gy = (j) => minY + ((maxY - minY) * j) / ny;

  const grid = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) grid.push({ key: j * (nx + 1) + i, x: gx(i), y: gy(j), s: sdf(gx(i), gy(j))[0] });
  }

  const pos = [], uv = [], index = [], cache = new Map();
  const vertex = (key, x, y) => {
    let v = cache.get(key);
    if (v === undefined) {
      v = pos.length / 3;
      cache.set(key, v);
      pos.push(x, y, side * depth(x, y, side));
      uv.push(x * 2.2, y * 2.2);
    }
    return v;
  };

  const clip = (tri) => {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3];
      if (a.s >= 0) out.push(vertex(a.key, a.x, a.y));
      if ((a.s >= 0) !== (b.s >= 0)) {
        const [lo, hi] = a.key < b.key ? [a, b] : [b, a];
        const key = `${lo.key}_${hi.key}`;
        let v = cache.get(key);
        if (v === undefined) {
          const t = lo.s / (lo.s - hi.s);
          const [, qx, qy] = sdf(lo.x + (hi.x - lo.x) * t, lo.y + (hi.y - lo.y) * t);
          v = vertex(key, qx, qy);
        }
        out.push(v);
      }
    }
    for (let k = 1; k < out.length - 1; k++) {
      if (side > 0) index.push(out[0], out[k], out[k + 1]);
      else index.push(out[0], out[k + 1], out[k]);
    }
  };

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = grid[j * (nx + 1) + i], b = grid[j * (nx + 1) + i + 1];
      const c = grid[(j + 1) * (nx + 1) + i + 1], d = grid[(j + 1) * (nx + 1) + i];
      if (a.s < 0 && b.s < 0 && c.s < 0 && d.s < 0) continue;
      if (i < nx / 2) { clip([a, b, c]); clip([a, c, d]); }
      else { clip([a, b, d]); clip([b, c, d]); }
    }
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ---------- trims ---------- */

function tube(points, radius, closed = true) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), closed, 'centripetal');
  return new T.TubeGeometry(curve, points.length * 3, radius, 8, closed);
}

/* Loop round an opening: along the front surface, back along the rear one. */
function loop(line, backLine, depth) {
  const front = line.map(([x, y]) => [x, y, depth(x, y, 1)]);
  const back = backLine.slice(1, -1).reverse().map(([x, y]) => [x, y, -depth(x, y, -1)]);
  return [...front, ...back];
}

const lerpLine = (a, b, steps) =>
  Array.from({ length: steps + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);

function ribbon(rows) {
  const cols = rows[0].length, pos = [], uv = [], index = [];
  rows.forEach((row, j) => row.forEach((p, i) => { pos.push(...p); uv.push((i / cols) * 6, j / 4); }));
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols;
      index.push(a, d, b, b, d, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function poloCollar(cut, depth) {
  const [nx, ny] = cut.neck;
  const half = [
    { i: [0.012, ny - cut.dipFront, 1], o: [0.22, 0.77, 1] },
    { i: [nx * 0.72, ny - cut.dipFront * 0.7, 1], o: [0.5, 1.03, 1] },
    { i: [nx, ny, 0], o: [nx + 0.2, ny - 0.07, 0] },
    { i: [nx * 0.7, ny - cut.dipBack * 0.75, -1], o: [nx * 0.95, ny - 0.19, -1] },
    { i: [0, ny - cut.dipBack, -1], o: [0, ny - 0.23, -1] },
  ];
  const mirror = ([x, y, s]) => [-x, y, s];
  const pairs = [...half, ...half.slice(0, -1).reverse().map((p) => ({ i: mirror(p.i), o: mirror(p.o) }))];
  const point = ([x, y, s], lift) =>
    new T.Vector3(x, y, s === 0 ? lift * 0.4 : s * (depth(x, y, s) + lift));
  const inner = new T.CatmullRomCurve3(pairs.map((p) => point(p.i, 0.012)), false, 'centripetal');
  const outer = new T.CatmullRomCurve3(pairs.map((p) => point(p.o, 0.05)), false, 'centripetal');

  const N = 90;
  const a = inner.getPoints(N), b = outer.getPoints(N);
  const rows = [0, 0.22, 0.45, 0.72, 1].map((t) => a.map((p, k) => {
    const v = p.clone().lerp(b[k], t);
    v.y += Math.sin(Math.PI * Math.min(1, t * 2.2)) * 0.045; // the fold
    if (t > 0.3 && Math.abs(v.z) > 0.03) {
      const s = Math.sign(v.z);
      v.z = s * Math.max(Math.abs(v.z), depth(v.x, v.y, s) + 0.028);
    }
    return [v.x, v.y, v.z];
  }));
  return { flap: ribbon(rows), edge: tube(rows[rows.length - 1], 0.0085, false), stand: rows[0] };
}

function placketGeometry(depth, top, bottom, half, lift) {
  const rows = [];
  for (let j = 0; j <= 30; j++) {
    const y = bottom + ((top - bottom) * j) / 30;
    rows.push([-half, -half / 2, 0, half / 2, half].map((x) => [x, y, depth(x, y, 1) + lift]));
  }
  return ribbon(rows.map((r) => r.slice().reverse()));
}

const cache = new Map();

function garment(style, step) {
  const key = `${style}:${step}`;
  if (cache.has(key)) return cache.get(key);
  const cut = CUTS[style];
  const depth = surfaceFor(cut);
  const front = panel(outline(cut, cut.dipFront), depth, 1, step);
  const back = panel(outline(cut, cut.dipBack), depth, -1, step);
  const neckF = neckline(cut, cut.dipFront), neckB = neckline(cut, cut.dipBack);
  const trims = [], seamsOut = [];
  const collarStyle = style === 'collar';

  const hemLine = lerpLine([-cut.hem[0], cut.hem[1]], cut.hem, 22);
  seamsOut.push(tube(loop(hemLine, hemLine, depth), 0.012));
  seamsOut.push(tube(loop(hemLine.map(([x, y]) => [x * 0.995, y + 0.07]), hemLine.map(([x, y]) => [x * 0.995, y + 0.07]), depth), 0.0042));
  for (const s of [1, -1]) {
    const a = [s * cut.cuffIn[0], cut.cuffIn[1]], b = [s * cut.cuffOut[0], cut.cuffOut[1]];
    const line = lerpLine(a, b, 10);
    (collarStyle ? trims : seamsOut).push(tube(loop(line, line, depth), collarStyle ? 0.024 : 0.013));
    const inset = line.map(([x, y]) => [x - s * 0.045, y + 0.055]);
    seamsOut.push(tube(loop(inset, inset, depth), 0.0042));
    // set-in sleeve seam, shoulder to armpit
    const arm = [0, 0.25, 0.5, 0.75, 1].map((t) => [
      s * (cut.shoulder[0] + (cut.armpit[0] - cut.shoulder[0]) * t - 0.07 * Math.sin(Math.PI * t)),
      cut.shoulder[1] + (cut.armpit[1] - cut.shoulder[1]) * t,
    ]);
    seamsOut.push(tube(arm.map(([x, y]) => [x, y, depth(x, y, 1) + 0.001]), 0.0045, false));
    seamsOut.push(tube(arm.map(([x, y]) => [x, y, -depth(x, y, -1) - 0.001]), 0.0045, false));
  }

  const parts = { front, back, trims, seams: seamsOut, depth, cut };
  if (collarStyle) {
    const c = poloCollar(cut, depth);
    parts.collar = c.flap;
    trims.push(tube(c.stand, 0.022, false));
    seamsOut.push(c.edge);
    const top = cut.neck[1] - cut.dipFront, bottom = 0.52;
    parts.placket = placketGeometry(depth, top + 0.02, bottom, 0.062, 0.012);
    for (const x of [-0.064, 0.064]) {
      seamsOut.push(tube(lerpLine([x, bottom], [x, top], 14).map(([px, py]) => [px, py, depth(px, py, 1) + 0.016]), 0.004, false));
    }
    seamsOut.push(tube([-0.062, 0, 0.062].map((x) => [x, bottom, depth(x, bottom, 1) + 0.016]), 0.004, false));
    parts.buttons = [0.97, 0.82, 0.66].map((y) => [0, y, depth(0, y, 1) + 0.022]);
  } else {
    // flat ribbed neckband with a rolled inner edge
    const band = (line, side) => ribbon([0, 0.5, 1].map((t) => line.map(([x, y]) => {
      const px = x * (1 + 0.19 * t), py = y - 0.085 * t * (0.45 + 0.55 * (1 - Math.abs(x) / cut.neck[0]));
      return [px, py, side * (depth(px, py, side) + 0.014)];
    })));
    trims.push(band(neckF, 1), band(neckB, -1));
    trims.push(tube(loop(neckF, neckB, depth), 0.024));
    seamsOut.push(tube(loop(
      neckF.map(([x, y]) => [x * 1.22, y - 0.1 * (0.45 + 0.55 * (1 - Math.abs(x) / cut.neck[0]))]),
      neckB.map(([x, y]) => [x * 1.22, y - 0.1 * (0.45 + 0.55 * (1 - Math.abs(x) / cut.neck[0]))]), depth,
    ), 0.0042));
  }
  cache.set(key, parts);
  return parts;
}

/* ---------- materials ---------- */

const knitCache = {};
function knit(kind) {
  if (knitCache[kind]) return knitCache[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  if (kind === 'pique') {
    for (let y = 0; y < 256; y += 8) {
      for (let x = (y / 8) % 2 ? 4 : 0; x < 256; x += 8) {
        g.fillStyle = '#b4b4b4';
        g.fillRect(x, y, 4, 4);
        g.fillStyle = '#5c5c5c';
        g.fillRect(x + 4, y + 4, 3, 3);
      }
    }
  } else {
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.fillRect(x, 0, 2, 256);
    }
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = hash(i, 3) > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)';
    g.fillRect(Math.floor(hash(i, 1) * 256), Math.floor(hash(i, 2) * 256), 2, 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  knitCache[kind] = tex;
  return tex;
}

const images = new Map();

export function loadImage(src) {
  if (images.has(src)) return images.get(src);
  const loading = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
  if (!src.startsWith('blob:') && !src.startsWith('data:')) {
    images.set(src, loading);
    loading.catch(() => images.delete(src));
  }
  return loading;
}

export class Shirt {
  constructor(style = 'oversized', colour = '#f4f2ec', step = 0.021) {
    this.step = step; // mesh spacing: bigger is lighter
    this.group = new T.Group();
    this.prints = {};
    this.colour = colour;
    this.fabric = new T.MeshStandardMaterial({ roughness: 0.94, bumpScale: 0.55, side: T.FrontSide });
    this.lining = new T.MeshStandardMaterial({ roughness: 1, side: T.BackSide });
    this.trim = new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide });
    this.stitch = new T.MeshStandardMaterial({ roughness: 1 });
    this.button = new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 });
    this.body = new T.Group();
    this.group.add(this.body);
    this.setStyle(style);
  }

  setStyle(style) {
    if (this.style === style) return;
    this.style = style;
    const p = garment(style, this.step);
    this.body.clear();
    this.fabric.bumpMap = knit(style === 'collar' ? 'pique' : 'jersey');
    this.fabric.needsUpdate = true;
    const add = (geo, mat) => { const m = new T.Mesh(geo, mat); this.body.add(m); return m; };
    for (const g of [p.front, p.back]) { add(g, this.fabric); add(g, this.lining); }
    p.trims.forEach((g) => add(g, this.trim));
    p.seams.forEach((g) => add(g, this.stitch));
    if (p.collar) {
      add(p.collar, this.trim);
      add(p.placket, this.trim);
      const disc = new T.CylinderGeometry(0.026, 0.026, 0.012, 20);
      p.buttons.forEach((at) => {
        const b = add(disc, this.button);
        b.position.set(...at);
        b.rotation.x = Math.PI / 2;
      });
    }
    this.setColour(this.colour);
    for (const side of Object.keys(this.prints)) this.layPrint(side);
  }

  setColour(hex) {
    this.colour = hex;
    const base = new T.Color(hex);
    const light = base.getHSL({}).l;
    const shade = (k) => base.clone().multiplyScalar(k);
    this.fabric.color.copy(base);
    this.lining.color.copy(light > 0.2 ? shade(0.7) : shade(1.6));
    this.trim.color.copy(light > 0.2 ? shade(0.93) : shade(1.25));
    this.stitch.color.copy(light > 0.2 ? shade(0.72) : shade(2.1));
    this.button.color.copy(light > 0.5 ? new T.Color('#2a2a2e') : new T.Color('#d9d4c8'));
  }

  /* print: { image, width, offsetY, scale } or null to clear */
  setPrint(side, print) {
    const old = this.prints[side];
    if (old) {
      this.group.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.map.dispose();
      old.mesh.material.dispose();
      delete this.prints[side];
    }
    if (!print) return;
    const texture = new T.CanvasTexture(print.image);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 8;
    const material = new T.MeshStandardMaterial({
      map: texture, transparent: true, roughness: 0.9, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new T.Mesh(new T.BufferGeometry(), material);
    mesh.renderOrder = 2;
    this.group.add(mesh);
    this.prints[side] = { ...print, mesh };
    this.layPrint(side);
  }

  layPrint(side) {
    const print = this.prints[side];
    const { depth } = garment(this.style, this.step);
    const area = PRINT_AREA[this.style][side];
    const aspect = print.image.width / print.image.height;
    // back prints fill a box whatever the design; front prints keep their own width
    const k = print.scale || 1;
    const hem = CUTS[this.style].hem;
    let w = area.box ? Math.min(area.box[0] * k, hem[0] * 1.8) : print.width * area.scale * k;
    let h = w / aspect;
    const maxH = area.box ? area.box[1] * k : MAX_PRINT_HEIGHT * area.scale;
    if (h > maxH) { h = maxH; w = h * aspect; }
    const top = Math.max(area.top + (print.offsetY || 0), hem[1] + h + 0.06);
    const dir = side === 'front' ? 1 : -1;
    const N = 72;
    const pos = [], uv = [], index = [];
    for (let j = 0; j <= N; j++) {
      const y = top - h + (h * j) / N;
      for (let i = 0; i <= N; i++) {
        const x = dir * (-w / 2 + (w * i) / N);
        pos.push(x, y, dir * (depth(x, y, dir) + 0.011));
        uv.push(i / N, j / N);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i, b = a + 1, c = a + N + 2, d = a + N + 1;
        index.push(a, b, c, a, c, d);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    print.mesh.geometry.dispose();
    print.mesh.geometry = g;
  }
}

/* Wooden hanger with a steel hook, used on the rail. */
export function makeHanger() {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.6 });
  const steel = new T.MeshStandardMaterial({ color: '#9a9da3', roughness: 0.3, metalness: 0.7 });
  group.add(new T.Mesh(tube([[-0.82, 1.06, 0], [-0.45, 1.23, 0], [0, 1.34, 0], [0.45, 1.23, 0], [0.82, 1.06, 0]], 0.042, false), wood));
  group.add(new T.Mesh(tube([[0, 1.33, 0], [0, 1.5, 0], [0.1, 1.58, 0], [0.11, 1.68, 0], [0, 1.73, 0], [-0.1, 1.67, 0]], 0.018, false), steel));
  return group;
}

/* ---------- a stage: renderer, camera, lights, sizing, on-demand loop ---------- */

export function createStage(canvas, { onFrame, fit, preserve = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: preserve });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
  scene.add(new T.HemisphereLight('#ffffff', '#938e86', 2.2));
  const key = new T.DirectionalLight('#fff8ee', 1.35);
  key.position.set(-2.4, 2.6, 3.4);
  const rim = new T.DirectionalLight('#dfe6ff', 0.75);
  rim.position.set(3, 1, -2.5);
  const fill = new T.DirectionalLight('#ffffff', 0.25);
  fill.position.set(2.5, -0.5, 3);
  scene.add(key, rim, fill);

  let width = 0, height = 0, visible = true, raf = 0, last = 0;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    if (w !== width || h !== height) {
      width = w; height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (fit) fit(camera, camera.aspect);
      camera.updateProjectionMatrix();
    }
    return true;
  };
  const render = () => { if (resize()) renderer.render(scene, camera); };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!visible || !resize()) return;
    if (onFrame) onFrame(dt, now / 1000);
    renderer.render(scene, camera);
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(canvas);

  return {
    scene, camera, renderer, render,
    start() { if (!raf) raf = requestAnimationFrame(tick); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    refit() { width = 0; },
  };
}

/* Fit a w x h box (in scene units) into the camera. */
export function frame(camera, aspect, w, h, y = 0) {
  const t = Math.tan((camera.fov * Math.PI) / 360);
  const dist = Math.max(h / 2 / t, w / 2 / (t * aspect));
  camera.position.set(0, y, dist);
  camera.lookAt(0, y, 0);
}

/* Drag to spin. Vertical swipes still scroll the page (touch-action: pan-y). */
export function spinner(canvas, shirt, { sway = true } = {}) {
  const state = { yaw: 0, target: 0, dragging: false, x: 0, idle: 0 };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    state.x = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    state.target += (e.clientX - state.x) * 0.011;
    state.x = e.clientX;
    state.idle = 0;
  });
  const end = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  state.face = (side) => {
    const want = side === 'back' ? Math.PI : 0;
    state.target = want + Math.round((state.yaw - want) / (Math.PI * 2)) * Math.PI * 2;
    state.idle = 0;
  };
  state.update = (dt, time) => {
    state.idle += dt;
    state.yaw += (state.target - state.yaw) * Math.min(1, dt * 9);
    const drift = sway && !still && !state.dragging ? Math.sin(time * 0.7) * 0.16 * smooth(1, 3, state.idle) : 0;
    shirt.group.rotation.y = state.yaw + drift;
  };
  return state;
}
