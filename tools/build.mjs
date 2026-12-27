/* Re-renders the product photos from the 3D tee and writes the share pages.
 *
 *   npm install && npm run photos
 *   SITE_URL=https://your-domain.example/ npm run photos   # for WhatsApp link previews
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { PRODUCTS, STYLES, COLOURS, SHOP, modelFor } from '../js/catalog.js';

const root = resolve(import.meta.dirname, '..');
const site = (process.env.SITE_URL || 'https://varunkumar06011.github.io/one-layer-newbie/').replace(/\/?$/, '/');
const shots = join(root, 'assets', 'shots');
const pages = join(root, 'p');
await mkdir(shots, { recursive: true });
await mkdir(pages, { recursive: true });

const server = await serve(0);
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 900 } });
page.on('pageerror', (e) => { throw e; });
await page.goto(`http://localhost:${server.address().port}/tools/render.html`);
await page.waitForFunction('window.ready');

const save = async (file, dataUrl) => writeFile(join(shots, file), Buffer.from(dataUrl.split(',')[1], 'base64'));

// white keeps the plain name, matching variant() in js/util.js
const suffix = (colour) => (colour.id === 'white' ? '' : `-${colour.id}`);

// the two blank tees beside the custom studio banner
await save('blank-oversized-lavender.webp', await page.evaluate(() => window.shoot(null, 'oversized', 'lavender', -0.25)));
await save('blank-collar-blue.webp', await page.evaluate(() => window.shoot(null, 'collar', 'blue', -0.25)));

for (const style of Object.values(STYLES)) {
  for (const colour of COLOURS) {
    for (const product of PRODUCTS) {
      const name = `${product.id}-${style.id}${suffix(colour)}`;
      const { webp, jpg } = await page.evaluate((args) => window.shoot(...args).then(() => ({
        webp: window.encode('image/webp', 0.86),
        jpg: window.encode('image/jpeg', 0.84, '#e6e3da'),
      })), [product.id, style.id, colour.id, Math.PI, 'back']);
      await save(`${name}.webp`, webp);
      await save(`${name}.jpg`, jpg);

      // WhatsApp previews show a person wearing it where there is such a photo
      const picture = style.id === 'oversized'
        ? `assets/models/${product.id}-${modelFor(product.id)}${suffix(colour)}.jpg`
        : `assets/shots/${name}.jpg`;
      const title = `${product.name}, ${colour.label} ${style.label} (₹${style.price}) | ${SHOP.name}`;
      const target = `../index.html#/p/${product.id}?style=${style.id}&colour=${colour.id}`;
      await writeFile(join(pages, `${name}.html`), `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta property="og:type" content="product">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Sizes M, L, XL, XXL. Order on WhatsApp.">
<meta property="og:image" content="${site}${picture}">
<meta property="og:url" content="${site}p/${name}.html">
<meta http-equiv="refresh" content="0; url=${target}">
<p><a href="${target}">${title}</a></p>
`);
    }
    console.log('rendered', style.id, colour.id);
  }
}

await browser.close();
server.close();
console.log(`Done. Share previews point at ${site}`);
