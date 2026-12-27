/* The bag. Kept in localStorage so it survives a refresh. */
import { PRODUCTS, STYLES, SIZES, COLOURS } from './catalog.js';

const KEY = 'onelayer.bag.v1';
const listeners = new Set();

const valid = (i) => i && STYLES[i.style] && SIZES.includes(i.size) && i.qty > 0
  && COLOURS.some((c) => c.id === i.colour) && typeof i.thumb === 'string' && (i.custom || PRODUCTS.some((p) => p.id === i.id));

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter(valid) : [];
  } catch {
    return [];
  }
}

let items = load();

function changed() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: the bag still works for this visit */
  }
  listeners.forEach((fn) => fn(items));
}

export const bag = {
  get items() { return items; },
  get count() { return items.reduce((n, i) => n + i.qty, 0); },
  get total() { return items.reduce((n, i) => n + i.qty * STYLES[i.style].price, 0); },
  add(item) {
    const key = item.custom ? `custom:${Date.now()}:${item.size}` : [item.id, item.style, item.colour, item.side, item.size].join(':');
    const same = items.find((i) => i.key === key);
    if (same) same.qty = Math.min(50, same.qty + item.qty);
    else items.push({ ...item, key });
    changed();
  },
  setQty(key, qty) {
    const item = items.find((i) => i.key === key);
    if (item) { item.qty = qty; changed(); }
  },
  remove(key) { items = items.filter((i) => i.key !== key); changed(); },
  clear() { items = []; changed(); },
  onChange(fn) { listeners.add(fn); fn(items); },
};

export function describe(item) {
  const colour = COLOURS.find((c) => c.id === item.colour)?.label || 'White';
  const name = item.custom ? 'Custom design' : PRODUCTS.find((p) => p.id === item.id).name;
  const side = item.side === 'both' ? 'Front + back print' : item.side === 'back' ? 'Back print' : 'Front print';
  return { name, style: STYLES[item.style].label, colour, side, price: STYLES[item.style].price };
}
