import { PRODUCTS, STYLES, SIZES, SHOP, COLOURS, MODELS, REVIEWS } from './catalog.js';
import { $, $$, esc, rupees, waLink, shot, cardShot, modelShot, art, colourOf, colourFor, swatches, toggles, styleOptions, sizeOptions, stepper, toast } from './util.js';
import { bag, describe } from './store.js';
import { Shirt, createStage, frame, spinner, loadImage } from './shirt3d.js';
import { makePhoto } from './photo.js';
import { createRail } from './rail.js';
import { createStudio } from './studio.js';
import { orderId, orderMessage, orderSlip } from './order.js';

const prefs = { style: 'oversized', colour: 'mix', filter: 'all' };

$$('[data-phone]').forEach((el) => { el.textContent = SHOP.phoneLabel; });
$$('[data-wa]').forEach((el) => { el.href = waLink(el.dataset.wa); });
$('#footPrices').textContent = [...Object.values(STYLES).map((s) => `${s.label} ${rupees(s.price)}`), SIZES.join(' ')].join(' · ');

/* ---------- tee style and colour, shared by rail, shop and product page ---------- */
let rail;
const switches = $$('[data-style-switch]').map((host) => toggles(host, styleOptions(true), prefs.style, (v) => setStyle(v)));
function setStyle(v) {
  prefs.style = v;
  switches.forEach((set) => set(v));
  rail?.setStyle(v);
  renderGrid();
}
const colourSwitches = $$('[data-colour-switch]').map((host) => swatches(host, prefs.colour, (v) => setColour(v), { mix: true }));
function setColour(v) {
  prefs.colour = v;
  colourSwitches.forEach((set) => set(v));
  rail?.setColour(v);
  renderGrid();
}

/* ---------- shop grid ---------- */
const FILTERS = [
  { value: 'all', label: 'All', test: () => true },
  { value: 'mono', label: 'Black ink', test: (p) => p.tags.includes('mono') },
  { value: 'colour', label: 'Colour', test: (p) => p.tags.includes('colour') },
  { value: 'type', label: 'Big type', test: (p) => p.tags.includes('type') },
];
toggles($('#filters'), FILTERS, prefs.filter, (v) => { prefs.filter = v; renderGrid(); });

function renderGrid() {
  const style = STYLES[prefs.style];
  $('#grid').innerHTML = PRODUCTS.filter(FILTERS.find((f) => f.value === prefs.filter).test).map((p) => {
    const colour = colourOf(colourFor(p.id, prefs.colour));
    return `
    <li class="item" style="--ink-tone:${p.ink}">
      <a href="#/p/${p.id}">
        <div class="pic${style.id === 'oversized' ? ' worn' : ''}"><img src="${cardShot(p.id, style.id, colour.id)}" alt="${esc(p.name)} back print on a ${colour.label.toLowerCase()} ${esc(style.label)}" loading="lazy" width="640" height="720"></div>
        <div class="meta"><span class="code">${p.code}</span><h3>${esc(p.name)}</h3><span class="rupee">${rupees(style.price)}</span></div>
      </a>
      <span class="quick-label">Quick add · pick size</span>
      <div class="quick" data-id="${p.id}">${sizeOptions.map((s) => `<button type="button" data-size="${s.value}" aria-label="Add ${esc(p.name)} size ${s.value}">${s.value}</button>`).join('')}</div>
    </li>`;
  }).join('');
}
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('.quick button');
  if (!b) return;
  const id = b.parentElement.dataset.id;
  addReady(id, prefs.style, 'back', b.dataset.size, 1);
  b.classList.add('done');
  setTimeout(() => b.classList.remove('done'), 700);
});

async function addReady(id, style, side, size, qty) {
  const p = PRODUCTS.find((x) => x.id === id);
  const colour = colourOf(colourFor(id, prefs.colour));
  let thumb = shot(id, style, colour.id); // product photos show the back
  if (side === 'front') {
    try {
      const image = await loadImage(art(id, colour.id));
      thumb = makePhoto({ style, colour: colour.hex, prints: { front: { image, width: p.width } } });
    } catch { /* keep the back photo */ }
  }
  bag.add({ id, style, colour: colour.id, side, size, qty, thumb });
  toast(`Added: ${p.name}, ${colour.label}, ${size}`);
}

/* ---------- reviews ---------- */
function renderReviews(host, design) {
  const list = REVIEWS.filter((r) => !design || r.design === design);
  const product = PRODUCTS.find((p) => p.id === design);
  const ask = `Hi One Layer, here is my review / నా రివ్యూ\nName / పేరు: \nDesign / డిజైన్: ${product?.name || ''}\nReview: \nYou can show this on your website.`;
  $('.quotes', host).innerHTML = list.map((r) => {
    const worn = PRODUCTS.find((p) => p.id === r.design);
    return `<li>
      <p>${esc(r.text)}</p>${r.telugu ? `<p lang="te">${esc(r.telugu)}</p>` : ''}
      <b>${esc(r.name)}</b><span>${[worn && esc(worn.name), r.friend && 'Friend of MVS'].filter(Boolean).join(' · ')}</span>
    </li>`;
  }).join('');
  $('.no-reviews', host).hidden = list.length > 0;
  $('.btn', host).href = waLink(ask);
}

/* ---------- product page ---------- */
const pdp = { id: null, style: 'oversized', side: 'back', size: null, ready: false };

function setupProduct() {
  pdp.ready = true;
  const canvas = $('#pdpCanvas');
  try {
    pdp.shirt = new Shirt(pdp.style);
    pdp.stage = createStage(canvas, {
      fit: (cam, a) => frame(cam, a, 3.5, 3.6, -0.14),
      onFrame: (dt, t) => pdp.spin.update(dt, t),
    });
    pdp.stage.scene.add(pdp.shirt.group);
    pdp.spin = spinner(canvas, pdp.shirt);
  } catch (err) {
    console.warn('3D unavailable, showing photos instead', err);
    pdp.stage = null;
    canvas.hidden = true;
    $('#pdpFallback').hidden = false;
    $('[data-view="product"] .stage-tools').hidden = true;
  }

  pdp.setStyle = toggles($('#pdpStyle'), styleOptions(true), pdp.style, (v) => {
    pdp.style = v;
    setStyle(v);
    refreshProduct();
  });
  // no "mix" here: this page always shows one tee
  pdp.setColour = swatches($('#pdpColours'), colourFor(pdp.id, prefs.colour), (v) => { setColour(v); refreshProduct(); });
  pdp.setSide = toggles($('#pdpSide'), [{ value: 'back', label: 'Back' }, { value: 'front', label: 'Front' }], 'back', (v) => {
    pdp.side = v;
    $('#pdpWorn').hidden = pdp.style !== 'oversized' || v !== 'back';
    printProduct();
    pdp.spin?.face(v);
  });
  pdp.setSize = toggles($('#pdpSizes'), sizeOptions, null, (v) => { pdp.size = v; $('#pdpError').hidden = true; });
  pdp.qty = stepper($('#pdpQty'), 1, () => {});
  $$('[data-view="product"] [data-face]').forEach((b) => { b.onclick = () => pdp.spin.face(b.dataset.face); });

  const buy = async (now) => {
    if (!pdp.size) {
      $('#pdpError').hidden = false;
      $('#pdpSizes').scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    await addReady(pdp.id, pdp.style, pdp.side, pdp.size, pdp.qty.value);
    if (now) location.hash = '#/checkout';
  };
  $('#pdpAdd').onclick = () => buy(false);
  $('#pdpNow').onclick = () => buy(true);
}

async function printProduct() {
  const id = pdp.id, colour = colourFor(id, prefs.colour), p = PRODUCTS.find((x) => x.id === id);
  if (!pdp.stage) return;
  const image = await loadImage(art(id, colour));
  if (pdp.id !== id || colourFor(id, prefs.colour) !== colour) return;
  // shirt and print change together, so black ink never sits on a black tee
  pdp.shirt.setColour(colourOf(colour).hex);
  pdp.shirt.setPrint('front', pdp.side === 'front' ? { image, width: p.width } : null);
  pdp.shirt.setPrint('back', pdp.side === 'back' ? { image, width: p.width } : null);
}

function refreshProduct() {
  const p = PRODUCTS.find((x) => x.id === pdp.id);
  const style = STYLES[pdp.style], colour = colourOf(colourFor(p.id, prefs.colour));
  pdp.setColour(colour.id);
  $$('[data-colour-name]').forEach((el) => { el.textContent = colour.label; });
  $('#pdpPrice').innerHTML = `${rupees(style.price)}<small>each · ${esc(style.label)}</small>`;
  // photos of people wearing it: back print on the oversized tee only
  $('#pdpWorn').hidden = pdp.style !== 'oversized' || pdp.side !== 'back';
  $$('#pdpWorn img').forEach((img, i) => {
    img.src = modelShot(p.id, MODELS[i], colour.id);
    img.alt = `${p.name} on the back of a ${colour.label.toLowerCase()} tee worn by a ${MODELS[i]}`;
  });
  $('#pdpFallback').src = shot(p.id, pdp.style, colour.id);
  $('#pdpFallback').alt = `${p.name} on the ${colour.label.toLowerCase()} ${style.label}`;
  $('#pdpArt').src = art(p.id, colour.id);
  $('#pdpArt').alt = `${p.name} artwork as printed on ${colour.label.toLowerCase()}`;
  $('#pdpArtCard').style.background = colour.hex;
  $('#pdpArtCard').classList.toggle('on-dark', Boolean(colour.dark));
  $('#pdpMore').innerHTML = PRODUCTS.filter((x) => x.id !== p.id).map((x) => `
    <li><a href="#/p/${x.id}"><img src="${cardShot(x.id, pdp.style, colourFor(x.id, prefs.colour))}" alt="" loading="lazy" width="640" height="720"><span>${esc(x.name)}</span></a></li>`).join('');
  pdp.shirt?.setStyle(pdp.style);
  printProduct();
  renderReviews($('#pdpReviews'), p.id);
  $('#sizeHelp').href = waLink(`Hi One Layer, please help me pick a size for "${p.name}" (${style.label}).`);
}

function showProduct(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  const fresh = pdp.id !== id;
  pdp.id = id;
  if (!pdp.ready) setupProduct();
  if (fresh) {
    pdp.side = 'back';
    pdp.setSide('back');
    pdp.qty.set(1);
    // opens with a turn from the front round to the printed back
    if (pdp.spin) { pdp.spin.yaw = 0.3; pdp.spin.target = Math.PI; }
  }
  pdp.style = prefs.style;
  pdp.setStyle(pdp.style);
  $('#pdpError').hidden = true;
  $('#pdpCode').textContent = p.code;
  $('#pdpName').textContent = p.name;
  $('#pdpLine').textContent = p.line;
  document.documentElement.style.setProperty('--accent', p.ink);
  refreshProduct();
  $('#pdpMore').scrollLeft = 0;
  pdp.stage?.refit();
  pdp.stage?.start();
}

/* ---------- bag ---------- */
const dialog = $('#bag');
const lineHTML = (item, editable) => {
  const d = describe(item);
  return `<li class="line" data-key="${esc(item.key)}">
    <img src="${esc(item.thumb)}" alt="">
    <div><h3>${esc(d.name)}</h3><p>${esc(d.style)}<br>${esc(d.colour)} · ${esc(d.side)} · Size ${item.size}${editable ? '' : ` · Qty ${item.qty}`}</p>
    ${editable ? '<div class="stepper"></div>' : ''}</div>
    <div class="amount">${rupees(d.price * item.qty)}${editable ? '<button type="button" class="link" data-remove>Remove</button>' : ''}</div>
  </li>`;
};

function renderBag() {
  $('#bagCount').textContent = bag.count;
  $('#bagTotal').textContent = rupees(bag.total);
  const focus = document.activeElement?.closest('#bagLines .line');
  const focusKey = focus?.dataset.key;
  const focusLabel = document.activeElement?.getAttribute('aria-label');
  $('#bagLines').innerHTML = bag.items.length
    ? bag.items.map((i) => lineHTML(i, true)).join('')
    : '<li class="empty">Nothing here yet. Take something off the rail.</li>';
  $$('#bagLines .line').forEach((li) => {
    const item = bag.items.find((i) => i.key === li.dataset.key);
    let first = true;
    stepper($('.stepper', li), item.qty, (q) => { if (first) first = false; else bag.setQty(item.key, q); });
    $('[data-remove]', li).onclick = () => bag.remove(item.key);
    if (focusKey === item.key && focusLabel) $(`[aria-label="${focusLabel}"]`, li)?.focus();
  });
  $('.bag-foot').hidden = !bag.items.length;
  $('#coLines').innerHTML = bag.items.map((i) => lineHTML(i, false)).join('');
  $('#coTotal').textContent = rupees(bag.total);
}
let lastCount = null;
bag.onChange(() => {
  renderBag();
  if (lastCount !== null && bag.count > lastCount) {
    const b = $('#bagOpen');
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
  }
  lastCount = bag.count;
  if (location.hash === '#/checkout') showCheckout();
});
$('#bagOpen').onclick = () => dialog.showModal();
$('#bagClose').onclick = () => dialog.close();
$('#bagCheckout').onclick = () => dialog.close();
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

/* ---------- checkout ---------- */
const form = $('#orderForm');
let slipUrl = null;

try {
  const saved = JSON.parse(localStorage.getItem('onelayer.who') || '{}');
  for (const [k, v] of Object.entries(saved)) if (form.elements[k]) form.elements[k].value = v;
} catch { /* nothing saved */ }

function showCheckout() {
  // any change to the bag invalidates a slip already made
  $('#coSend').hidden = true;
  $('#coEmpty').hidden = bag.items.length > 0;
  $('#coForm').hidden = bag.items.length === 0;
}

const CHECKS = {
  name: (v) => v.length >= 2 || 'Please enter your name.',
  phone: (v) => /^(\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')) || 'Enter a 10-digit mobile number.',
  address: (v) => v.length >= 8 || 'Please enter your full address.',
  city: (v) => v.length >= 2 || 'Enter your city or town.',
  pin: (v) => /^[1-9]\d{5}$/.test(v) || 'Enter a 6-digit PIN code.',
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const who = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
  let problem = null;
  for (const [name, check] of Object.entries(CHECKS)) {
    const result = check(who[name]);
    form.elements[name].setAttribute('aria-invalid', String(result !== true));
    if (result !== true && !problem) problem = { name, result };
  }
  const error = $('#coError');
  error.hidden = !problem;
  if (problem) {
    error.textContent = problem.result;
    form.elements[problem.name].focus();
    return;
  }
  try { localStorage.setItem('onelayer.who', JSON.stringify(who)); } catch { /* private mode */ }

  const button = $('button[type="submit"]', form);
  button.disabled = true;
  try {
    const id = orderId();
    const slip = await orderSlip(id, who);
    const message = orderMessage(id, who);
    if (slipUrl) URL.revokeObjectURL(slipUrl);
    slipUrl = URL.createObjectURL(slip.blob);
    $('#slipImg').src = slip.preview;
    $('#slipSave').href = slipUrl;
    $('#slipSave').download = slip.file.name;
    $('#slipWa').href = waLink(message);
    $('#slipId').textContent = `Order ${id}`;
    $('#slipArtNote').hidden = !bag.items.some((i) => i.upload);
    const data = { files: [slip.file], text: message };
    $('#slipShareBox').hidden = !navigator.canShare?.(data);
    $('#slipShare').onclick = () => navigator.share(data).catch((err) => {
      if (err.name !== 'AbortError') toast('Sharing did not work. Use steps 1 and 2.');
    });
    $('#coForm').hidden = true;
    $('#coSend').hidden = false;
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    error.textContent = 'Could not make the order slip. Please try again.';
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});

$('#slipEdit').onclick = showCheckout;
$('#slipDone').onclick = () => {
  bag.clear();
  location.hash = '#/';
  toast('Thank you! We will reply on WhatsApp.');
};

/* ---------- router ---------- */
let studio;
let shown = null;

function route() {
  const [path, query] = location.hash.split('?');
  const [, page = '', id] = path.split('/');
  const linked = new URLSearchParams(query);
  if (STYLES[linked.get('style')]) setStyle(linked.get('style'));
  if (COLOURS.some((c) => c.id === linked.get('colour'))) setColour(linked.get('colour'));
  let view = 'home';
  if (page === 'p' && PRODUCTS.some((p) => p.id === id)) view = 'product';
  else if (page === 'studio') view = 'studio';
  else if (page === 'checkout') view = 'checkout';

  if (dialog.open) dialog.close();
  $$('.view').forEach((v) => { v.hidden = v.dataset.view !== view; });

  rail?.show(view === 'home');
  if (view !== 'product') pdp.stage?.stop();
  if (view !== 'studio') studio?.show(false);

  if (view === 'home') {
    if (!rail) rail = createRail({ style: prefs.style, colour: prefs.colour, onOpen: (pid) => { location.hash = `#/p/${pid}`; } });
    renderGrid();
    renderReviews($('#reviews'));
    const anchor = ['shop', 'reviews', 'how', 'about'].includes(page) && document.getElementById(page);
    if (anchor) requestAnimationFrame(() => anchor.scrollIntoView());
    else window.scrollTo(0, 0);
  } else {
    window.scrollTo(0, 0);
    if (view === 'product') showProduct(id);
    if (view === 'studio') { studio ||= createStudio(); studio.show(true); }
    if (view === 'checkout') showCheckout();
  }

  const product = view === 'product' && PRODUCTS.find((p) => p.id === id);
  document.title = product ? `${product.name} — One Layer`
    : view === 'studio' ? 'Make yours — One Layer'
      : view === 'checkout' ? 'Checkout — One Layer'
        : 'One Layer — T-shirts off the rail, or made your way';
  if (shown && shown !== view) $('#main').setAttribute('tabindex', '-1');
  shown = view;
}

window.addEventListener('hashchange', () => {
  if (location.hash === '#main') return;
  route();
});
// clicking a link to the section you are already on should still scroll there
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (a && a.getAttribute('href') === location.hash) route();
});
route();
