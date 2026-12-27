/* Re-renders the product photos from the 3D tee and writes the share pages.
 *
 *   npm install && npm run build
 *   SITE_URL=https://your-domain.example/ npm run build   # for WhatsApp link previews
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { PRODUCTS, STYLES, SHOP } from '../js/catalog.js';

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

for (const style of Object.values(STYLES)) {
  await save(`blank-${style.id}.webp`, await page.evaluate((s) => window.shoot(null, s, -0.25), style.id));
  for (const product of PRODUCTS) {
    const name = `${product.id}-${style.id}`;
    const { webp, jpg } = await page.evaluate(([id, s]) => window.shoot(id, s).then(async () => ({
      webp: window.encode('image/webp', 0.86),
      jpg: window.encode('image/jpeg', 0.84, '#e6e3da'),
    })), [product.id, style.id]);
    await save(`${name}.webp`, webp);
    await save(`${name}.jpg`, jpg);

    const title = `${product.name}, ${style.label} (₹${style.price}) | ${SHOP.name}`;
    const target = `../index.html#/p/${product.id}?style=${style.id}`;
    await writeFile(join(pages, `${name}.html`), `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta property="og:type" content="product">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Sizes M, L, XL, XXL. Order on WhatsApp.">
<meta property="og:image" content="${site}assets/shots/${name}.jpg">
<meta property="og:url" content="${site}p/${name}.html">
<meta http-equiv="refresh" content="0; url=${target}">
<p><a href="${target}">${title}</a></p>
`);
    console.log('rendered', name);
  }
}

await browser.close();
server.close();
console.log(`Done. Share previews point at ${site}`);
