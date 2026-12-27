/* Turns the bag + address into (a) one order photo and (b) a WhatsApp message. */
import { SHOP, STYLES } from './catalog.js';
import { rupees, variant } from './util.js';
import { bag, describe } from './store.js';
import { loadImage } from './shirt3d.js';

export function orderId(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const tail = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OL-${p(now.getDate())}${p(now.getMonth() + 1)}-${tail}`;
}

/* Product links only make sense once the site is really online. */
const isLive = () => location.protocol === 'https:' && !/localhost|127\.|claude/i.test(location.host);

export function orderMessage(id, who) {
  const lines = [`*New order: ${SHOP.name}*`, `Order ${id}`, ''];
  bag.items.forEach((item, n) => {
    const d = describe(item);
    lines.push(`${n + 1}) *${d.name}*, ${d.style}`);
    lines.push(`Size ${item.size} | Qty ${item.qty} | ${d.colour} | ${d.side} | ${rupees(d.price * item.qty)}`);
    if (item.details) lines.push(item.details);
    if (!item.custom && isLive()) lines.push(new URL(`p/${variant(item.id, item.style, item.colour)}.html`, location.href).href);
    lines.push('');
  });
  lines.push(`*Total: ${rupees(bag.total)}* (${bag.count} pcs, not paid yet)`, '');
  lines.push(`Name: ${who.name}`, `Phone: ${who.phone}`, `Address: ${who.address.replace(/\s*\n\s*/g, ', ')}`, `City: ${who.city} - ${who.pin}`);
  if (who.note) lines.push(`Note: ${who.note}`);
  lines.push('', 'I am attaching my order photo.');
  return lines.join('\n');
}

function wrap(g, text, width) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    let w = word;
    while (g.measureText(w).width > width && w.length > 1) { // very long single word
      let k = w.length - 1;
      while (k > 1 && g.measureText(w.slice(0, k)).width > width) k--;
      if (line) { out.push(line); line = ''; }
      out.push(w.slice(0, k));
      w = w.slice(k);
    }
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > width && line) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export async function orderSlip(id, who) {
  await Promise.allSettled([
    document.fonts.load('800 expanded 40px Archivo'),
    document.fonts.load('400 24px "DM Mono"'),
    document.fonts.load('400 24px "DM Mono"', '₹'),
    document.fonts.load('800 expanded 40px Archivo', '₹'),
  ]);
  const logo = await loadImage('assets/brand/logo.png');
  const thumbs = await Promise.all(bag.items.map((i) => loadImage(i.thumb)));

  const W = 1080, M = 60, ROW = 320;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const mono = '400 25px "DM Mono", monospace';
  const heavy = (px) => {
    g.font = `800 ${px}px Archivo, sans-serif`;
    g.font = `800 expanded ${px}px Archivo, sans-serif`;
  };
  g.font = mono;
  const address = wrap(g, `${who.address}, ${who.city} - ${who.pin}`, W - 2 * M);
  const note = who.note ? wrap(g, `Note: ${who.note}`, W - 2 * M) : [];
  canvas.width = W;
  canvas.height = 210 + bag.items.length * ROW + 130 + (address.length + note.length) * 38 + 170;

  g.fillStyle = '#f6f4ee';
  g.fillRect(0, 0, W, canvas.height);
  g.fillStyle = '#101218';
  g.textBaseline = 'alphabetic';
  g.drawImage(logo, M, 58, 420, (420 * logo.height) / logo.width);
  g.font = mono;
  g.textAlign = 'right';
  g.fillText(`ORDER ${id}`, W - M, 78);
  g.fillText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), W - M, 114);
  g.textAlign = 'left';
  g.fillRect(M, 160, W - 2 * M, 3);

  let y = 190;
  bag.items.forEach((item, n) => {
    const d = describe(item);
    g.fillStyle = '#e2dfd6';
    g.fillRect(M, y, 246, 280);
    g.drawImage(thumbs[n], M, y, 246, 280);
    const x = M + 280, width = W - x - M;
    g.fillStyle = '#101218';
    heavy(36);
    let ty = y + 40;
    for (const line of wrap(g, d.name.toUpperCase(), width).slice(0, 2)) { g.fillText(line, x, ty); ty += 42; }
    g.font = mono;
    g.fillStyle = '#575963';
    for (const line of [d.style, `${d.colour} · ${d.side}`]) { g.fillText(line, x, ty); ty += 34; }
    g.fillStyle = '#101218';
    heavy(40);
    g.fillText(`SIZE ${item.size}  ×  ${item.qty}`, x, y + 224);
    g.font = mono;
    g.fillText(`${rupees(STYLES[item.style].price)} each = ${rupees(d.price * item.qty)}`, x, y + 266);
    g.fillStyle = '#c9c6bd';
    g.fillRect(M, y + ROW - 20, W - 2 * M, 2);
    y += ROW;
  });

  g.fillStyle = '#101218';
  heavy(52);
  g.fillText(`TOTAL ${rupees(bag.total)}`, M, y + 52);
  g.font = mono;
  g.textAlign = 'right';
  g.fillText(`${bag.count} pcs · not paid`, W - M, y + 48);
  g.textAlign = 'left';
  y += 118;
  g.font = mono;
  g.fillText(`${who.name} · ${who.phone}`, M, y);
  for (const line of [...address, ...note]) { y += 38; g.fillText(line, M, y); }
  y += 70;
  g.fillStyle = '#101218';
  g.fillRect(0, y, W, canvas.height - y);
  g.fillStyle = '#f6f4ee';
  g.fillText(`Send to WhatsApp ${SHOP.phoneLabel}`, M, y + (canvas.height - y) / 2 + 9);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return {
    blob,
    preview: canvas.toDataURL('image/png'), // data URL so press-and-hold can save it
    file: new File([blob], `onelayer-${id}.png`, { type: 'image/png' }),
  };
}
