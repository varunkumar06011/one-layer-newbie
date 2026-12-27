/* Custom studio: upload a picture and/or type a line, see it on the tee, add to bag. */
import { Shirt, createStage, frame, spinner, loadImage } from './shirt3d.js';
import { PRODUCTS, STYLES, COLOURS } from './catalog.js';
import { $, $$, esc, art, colourOf, swatches, rupees, toggles, styleOptions, sizeOptions, stepper, toast, waLink } from './util.js';
import { makePhoto } from './photo.js';
import { bag } from './store.js';

const BASE_WIDTH = 1.15;
const FONTS = {
  wide: { label: 'Wide', css: (px) => `900 expanded ${px}px Archivo, sans-serif`, upper: true },
  tall: { label: 'Tall', css: (px) => `800 extra-condensed ${px}px Archivo, sans-serif`, upper: true },
  type: { label: 'Typewriter', css: (px) => `${px}px "DM Mono", monospace`, upper: false },
};

const blank = () => ({ source: null, from: null, knock: false, text: '', font: 'wide', ink: 'auto', scale: 1, y: 0 });
const state = { style: 'oversized', colour: 'lavender', side: 'back', size: null, front: blank(), back: blank() };

const hex = () => colourOf(state.colour).hex;
const isDark = () => Boolean(colourOf(state.colour).dark);
const hasContent = (s) => Boolean(s.source || s.text.trim());

/* white paper -> transparent, same maths as tools/prepare_art.py */
function knockOut(canvas) {
  const g = canvas.getContext('2d');
  const data = g.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    let a = 1 - Math.min(d[i], d[i + 1], d[i + 2]) / 255;
    a = Math.min(1, Math.max(0, (a - 0.05) / 0.87));
    if (a > 0) for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - 255 * (1 - a)) / a));
    d[i + 3] = Math.round(a * d[i + 3]);
  }
  g.putImageData(data, 0, 0);
}

/* A cut-out drawing in dark, colourless ink: the kind that vanishes on a dark tee. */
function isDarkInk(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let clear = 0, ink = 0, light = 0, spread = 0, seen = 0;
  for (let i = 0; i < d.length; i += 16) {
    seen++;
    if (d[i + 3] < 40) { clear++; continue; }
    ink++;
    light += (d[i] + d[i + 1] + d[i + 2]) / 3;
    spread += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
  }
  return clear / seen > 0.15 && ink > 0 && light / ink < 90 && spread / ink < 40;
}

/* Flatten one side (picture + words) into a single transparent canvas. */
function compose(s) {
  if (!hasContent(s)) return null;
  const W = 1000;
  let picture = null;
  if (s.source) {
    // our own designs have a version made for each shirt colour
    const source = (s.ink === 'auto' && s.from && s.tones?.[state.colour]) || s.source;
    const k = Math.min(W / source.width, 1300 / source.height);
    picture = document.createElement('canvas');
    picture.width = Math.max(1, Math.round(source.width * k));
    picture.height = Math.max(1, Math.round(source.height * k));
    picture.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0, picture.width, picture.height);
    if (s.knock) knockOut(picture);
    if (s.ink === 'auto' && !s.from && isDark() && isDarkInk(picture)) {
      const p = picture.getContext('2d');
      p.globalCompositeOperation = 'source-in';
      p.fillStyle = '#f6f4ee';
      p.fillRect(0, 0, picture.width, picture.height);
    }
  }

  const font = FONTS[s.font];
  const text = font.upper ? s.text.trim().toUpperCase() : s.text.trim();
  let px = 0;
  const probe = document.createElement('canvas').getContext('2d');
  if (text) {
    probe.font = '900 100px Archivo, sans-serif';
    probe.font = font.css(100);
    px = Math.min(picture ? 130 : 230, (100 * (W - 40)) / probe.measureText(text).width);
  }

  const out = document.createElement('canvas');
  const gap = picture && text ? 34 : 0;
  out.width = W;
  out.height = Math.ceil((picture ? picture.height : 0) + gap + px * 1.25) || 1;
  const g = out.getContext('2d');
  if (picture) g.drawImage(picture, (W - picture.width) / 2, 0);
  if (text) {
    g.font = `900 ${px}px Archivo, sans-serif`;
    g.font = font.css(px);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = isDark() ? '#f4f2ec' : '#101218';
    g.fillText(text, W / 2, out.height - px * 0.62);
  }
  if (s.ink === 'white' || s.ink === 'black') {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = s.ink === 'white' ? '#f6f4ee' : '#101218';
    g.fillRect(0, 0, out.width, out.height);
  }
  return out;
}

const printFor = (s) => {
  const image = compose(s);
  return image && { image, width: BASE_WIDTH, scale: s.scale, offsetY: s.y };
};

export function createStudio() {
  const canvas = $('#studioCanvas');
  const shirt = new Shirt(state.style, hex());
  let stage = null, spin = null, pending = 0;

  try {
    stage = createStage(canvas, {
      fit: (cam, a) => frame(cam, a, 3.5, 3.6, -0.14),
      onFrame: (dt, t) => spin.update(dt, t),
    });
    stage.scene.add(shirt.group);
    spin = spinner(canvas, shirt, { sway: false });
    spin.yaw = spin.target = Math.PI;
  } catch (err) {
    console.warn('3D unavailable', err);
    canvas.insertAdjacentHTML('afterend', '<p class="empty">The 3D preview needs WebGL, which this browser has turned off. Send us your design on WhatsApp instead.</p>');
    canvas.hidden = true;
  }

  const redraw = (side = state.side) => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => stage && shirt.setPrint(side, printFor(state[side])));
  };
  const redrawAll = () => stage && ['front', 'back'].forEach((s) => shirt.setPrint(s, printFor(state[s])));

  /* ----- controls ----- */
  const price = () => { $('#stPrice').innerHTML = `${rupees(STYLES[state.style].price)}<small>each · ${esc(STYLES[state.style].label)}</small>`; };
  toggles($('#stStyle'), styleOptions(true), state.style, (v) => {
    state.style = v;
    shirt.setStyle(v);
    price();
  });
  price();

  const paint = () => {
    shirt.setColour(hex());
    $('#stColourName').textContent = colourOf(state.colour).label;
    $$('#stPicks img').forEach((img) => { img.src = art(img.parentElement.dataset.id, state.colour); });
    $('#stPicks').style.setProperty('--tee', hex());
  };
  swatches($('#stColours'), state.colour, (v) => {
    state.colour = v;
    paint();
    redrawAll();
  });

  const sideButtons = () => {
    $$('#stSide button').forEach((b) => {
      const s = b.dataset.v;
      b.textContent = `${s === 'front' ? 'Front' : 'Back'}${hasContent(state[s]) ? ' ●' : ''}`;
    });
  };

  const setSide = toggles($('#stSide'), [{ value: 'back', label: 'Back' }, { value: 'front', label: 'Front' }], 'back', (v) => {
    state.side = v;
    spin?.face(v);
    sync();
  });
  const setFont = toggles($('#stFont'), Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label })), 'wide', (v) => {
    state[state.side].font = v;
    redraw();
  });
  const setInk = toggles($('#stInk'), [
    { value: 'auto', label: 'Auto' }, { value: 'original', label: 'Original' }, { value: 'white', label: 'White' }, { value: 'black', label: 'Black' },
  ], 'auto', (v) => {
    state[state.side].ink = v;
    redraw();
  });

  $('#stPicks').innerHTML = PRODUCTS.map((p) => `<button type="button" data-id="${p.id}" aria-label="Use ${esc(p.name)}" aria-pressed="false"><img alt="" loading="lazy"></button>`).join('');
  paint();

  function sync() {
    const s = state[state.side];
    $('#stText').value = s.text;
    $('#stKnock').checked = s.knock;
    $('#stKnock').disabled = !s.source || Boolean(s.from);
    $('#stScale').value = s.scale;
    $('#stY').value = s.y;
    setFont(s.font);
    setInk(s.ink);
    $$('#stPicks button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === s.from)));
    sideButtons();
  }

  const changed = () => { $('#stError').hidden = true; sync(); redraw(); };

  $('#stPicks').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const side = state.side, id = b.dataset.id;
    const tones = {};
    const [image] = await Promise.all([
      loadImage(art(id)),
      ...COLOURS.map(async (c) => { tones[c.id] = await loadImage(art(id, c.id)); }),
    ]);
    Object.assign(state[side], { source: image, tones, from: id, knock: false, upload: false });
    changed();
  };

  $('#stFile').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const side = state.side;
    const note = $('#stFileNote');
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 20e6) {
      note.textContent = 'Please choose a PNG, JPG or WEBP under 20 MB.';
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      // a white corner usually means "picture on white paper"
      const probe = document.createElement('canvas');
      probe.width = probe.height = 2;
      const g = probe.getContext('2d', { willReadFrequently: true });
      g.drawImage(image, 0, 0, 1, 1, 0, 0, 1, 1);
      const [r, gr, bl, a] = g.getImageData(0, 0, 1, 1).data;
      Object.assign(state[side], { source: image, from: null, upload: file.name, knock: a > 250 && Math.min(r, gr, bl) > 235 });
      note.textContent = Math.max(image.width, image.height) < 1200
        ? `${file.name}: small picture (${image.width}×${image.height}), it may print soft.`
        : `${file.name}: looks sharp (${image.width}×${image.height}).`;
      changed();
    } catch {
      note.textContent = 'That picture could not be opened. Try another file.';
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  $('#stText').oninput = (e) => { state[state.side].text = e.target.value; sideButtons(); $('#stError').hidden = true; redraw(); };
  $('#stKnock').onchange = (e) => { state[state.side].knock = e.target.checked; redraw(); };
  $('#stScale').oninput = (e) => { state[state.side].scale = Number(e.target.value); redraw(); };
  $('#stY').oninput = (e) => { state[state.side].y = Number(e.target.value); redraw(); };
  $('#stClear').onclick = () => { state[state.side] = blank(); changed(); };
  $$('[data-view="studio"] [data-face]').forEach((b) => {
    b.onclick = () => { state.side = b.dataset.face; setSide(state.side); spin?.face(state.side); sync(); };
  });

  toggles($('#stSizes'), sizeOptions, state.size, (v) => { state.size = v; $('#stError').hidden = true; });
  const qty = stepper($('#stQty'), 1, () => {});
  $('#stSizeHelp').href = waLink('Hi One Layer, please help me pick a size. I want a custom tee.');

  $('#stAdd').onclick = () => {
    const fail = (msg) => { const el = $('#stError'); el.textContent = msg; el.hidden = false; };
    if (!hasContent(state.front) && !hasContent(state.back)) return fail('Add a picture or some words first.');
    if (!state.size) return fail('Choose a size.');
    if (!stage) return fail('The preview is not available on this browser. Please message us on WhatsApp.');
    const prints = { front: printFor(state.front), back: printFor(state.back) };
    const side = prints.front && prints.back ? 'both' : prints.back ? 'back' : 'front';
    const details = ['front', 'back'].filter((s) => hasContent(state[s])).map((s) => {
      const d = state[s];
      const bits = [];
      if (d.from) bits.push(`design "${PRODUCTS.find((p) => p.id === d.from).name}"`);
      if (d.upload) bits.push(`my picture "${d.upload}"`);
      if (d.text.trim()) bits.push(`text "${d.text.trim()}" (${FONTS[d.font].label})`);
      if (d.ink === 'white' || d.ink === 'black') bits.push(`${d.ink} ink`);
      return `${s === 'front' ? 'Front' : 'Back'}: ${bits.join(', ')}`;
    }).join('; ');
    bag.add({
      custom: true, style: state.style, colour: state.colour, side, size: state.size, qty: qty.value,
      details, upload: Boolean((state.front.upload && state.front.source) || (state.back.upload && state.back.source)),
      thumb: makePhoto({ style: state.style, colour: hex(), prints }),
    });
    toast('Your design is in the bag');
  };

  sync();

  return {
    show(on) {
      if (!on) return stage?.stop();
      stage?.refit();
      stage?.start();
      Promise.allSettled([
        document.fonts.load('900 expanded 40px Archivo'),
        document.fonts.load('800 extra-condensed 40px Archivo'),
        document.fonts.load('40px "DM Mono"'),
      ]).then(redrawAll);
    },
  };
}
