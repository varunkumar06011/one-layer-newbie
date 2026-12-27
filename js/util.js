import { SHOP, SIZES, STYLES, COLOURS, PRODUCTS, modelFor } from './catalog.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const waLink = (text) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(text)}`;
export const colourOf = (id) => COLOURS.find((c) => c.id === id) || COLOURS[0];
/* A shopper's choice is a colour id, or 'mix': every design on its own colour. */
export const colourFor = (id, choice) => colourOf(choice === 'mix' ? PRODUCTS.find((p) => p.id === id).colour : choice).id;
/* white keeps the plain file name */
export const variant = (id, style, colour = 'white') => `${id}-${style}${colour === 'white' ? '' : `-${colour}`}`;
export const shot = (id, style, colour) => `assets/shots/${variant(id, style, colour)}.webp`;
export const modelShot = (id, who, colour = 'white') => `assets/models/${id}-${who}${colour === 'white' ? '' : `-${colour}`}.webp`;
/* The shop picture: a person wearing the tee. There is no such photo of the collar tee. */
export const cardShot = (id, style, colour) => (style === 'oversized' ? modelShot(id, modelFor(id), colour) : shot(id, style, colour));
export const art = (id, colour = 'white') => {
  const tone = PRODUCTS.find((p) => p.id === id)?.tones?.[colour];
  return `assets/art/${id}${tone ? `-${tone}` : ''}.webp`;
};

const MIX = { id: 'mix', label: 'Mixed colours', hex: 'conic-gradient(#1f4a99 25%, #b9a9d0 0 50%, #d9c9a8 0 75%, #1b1b1e 0)' };

/* Round colour buttons. Returns a setter. */
export function swatches(host, value, onPick, { mix = false } = {}) {
  return toggles(host, (mix ? [MIX, ...COLOURS] : COLOURS).map((c) => ({
    value: c.id, label: '', attrs: `style="--c:${c.hex}" aria-label="${c.label}" title="${c.label}"`,
  })), value, onPick);
}

/* A row of toggle buttons. `options` is [{value, label}]. Returns a setter. */
export function toggles(host, options, value, onPick) {
  host.innerHTML = options
    .map((o) => `<button type="button" data-v="${esc(o.value)}" ${o.attrs || ''}>${o.label}</button>`)
    .join('');
  const set = (v) => $$('button', host).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  host.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    set(b.dataset.v);
    onPick(b.dataset.v);
  };
  set(value);
  return set;
}

export const styleOptions = (withPrice) => Object.values(STYLES).map((s) => ({
  value: s.id,
  label: withPrice ? `${s.short} ${rupees(s.price)}` : s.short,
}));

export const sizeOptions = SIZES.map((s) => ({ value: s, label: s }));

export function stepper(host, value, onChange, min = 1, max = 50) {
  host.innerHTML = '<button type="button" aria-label="Less">−</button><output></output><button type="button" aria-label="More">+</button>';
  const [less, out, more] = host.children;
  let v = value;
  const set = (n) => {
    v = Math.min(max, Math.max(min, n));
    out.textContent = v;
    onChange(v);
  };
  less.onclick = () => set(v - 1);
  more.onclick = () => set(v + 1);
  set(value);
  return { get value() { return v; }, set };
}

let toastTimer;
export function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}
