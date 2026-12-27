import { SHOP, SIZES, STYLES, COLOURS, PRODUCTS } from './catalog.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const waLink = (text) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(text)}`;
export const colourOf = (id) => COLOURS.find((c) => c.id === id) || COLOURS[0];
/* white keeps the plain file name */
export const variant = (id, style, colour = 'white') => `${id}-${style}${colour === 'white' ? '' : `-${colour}`}`;
export const shot = (id, style, colour) => `assets/shots/${variant(id, style, colour)}.webp`;
export const art = (id, colour = 'white') => {
  const tone = PRODUCTS.find((p) => p.id === id)?.tones?.[colour];
  return `assets/art/${id}${tone ? `-${tone}` : ''}.webp`;
};

/* Round colour buttons. Returns a setter. */
export function swatches(host, value, onPick) {
  return toggles(host, COLOURS.map((c) => ({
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
