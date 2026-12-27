/* The only build step a host needs: point the WhatsApp link previews in p/*.html
 * at the address the site is served from. Needs no packages and no browser.
 * Vercel provides VERCEL_PROJECT_PRODUCTION_URL; elsewhere set SITE_URL.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const address = process.env.SITE_URL || (host && `https://${host}`);

if (!address) {
  console.log('No SITE_URL set: link previews left as they are.');
} else {
  const site = address.replace(/\/?$/, '/');
  const pages = join(resolve(import.meta.dirname, '..'), 'p');
  const previous = /(<meta property="og:(?:image|url)" content=")[^"]*?((?:assets\/(?:shots|models)|p)\/[^"/]+")/g;
  for (const name of await readdir(pages)) {
    const file = join(pages, name);
    const html = await readFile(file, 'utf8');
    await writeFile(file, html.replace(previous, (match, tag, path) => tag + site + path));
  }
  console.log(`Link previews point at ${site}`);
}
