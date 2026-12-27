# One Layer

T-shirt shop by MVS, friends from the corner. Ready designs and custom pieces, with orders sent on WhatsApp. No payment gateway and no server.

- Oversized tee ₹250, collar T-shirt ₹350, sizes M, L, XL, XXL
- White, black, blue, lavender and beige, with prints that adjust to the shirt colour
- 3D clothing rail on the home page, 3D preview on every product and in the custom studio
- Orders go to WhatsApp **93917 98370** with a generated photo of the tees, sizes and quantities

## Put it online

It is a plain static site, so there is nothing to build first.

- **GitHub Pages:** merge this into `main`, then repository Settings → Pages → Deploy from a branch → `main` / `/ (root)`.
- **Netlify or Vercel:** import the repository. Leave the build command empty and publish the root folder.

After you know the real address, run this once so WhatsApp link previews show the T-shirt picture:

```bash
npm install
npx playwright install chromium
SITE_URL=https://your-address/ npm run build
```

The default address used is `https://varunkumar06011.github.io/one-layer-newbie/`.

## Run on your computer

```bash
npm start        # http://localhost:8080
```

Opening `index.html` by double-clicking will not work; browsers need it served.

## How an order reaches you

1. The customer fills the bag and enters name, phone and address.
2. The site makes an order photo: every tee with design, size, quantity and total.
3. The customer saves the photo, taps **Open WhatsApp** (your number, message already typed) and attaches it.

A website cannot attach a picture to a chat with a chosen number by itself, which is why step 3 has the attach. Phones that support sharing also get a one-tap "Share photo + details" button, where the customer picks your chat.

Prices in a message can be edited by the sender, so check the total against your price list before confirming.

## Change things

| What | Where |
| --- | --- |
| Prices, WhatsApp number, sizes, shirt colours, design names | `js/catalog.js` |
| Add a design | put the file in `tools/source/`, add a line in `tools/prepare_art.py` and in `js/catalog.js`, then `python3 tools/prepare_art.py && npm run build`. For dark shirts also add a recipe in `tools/variants.py` and `tones` in the catalog. |
| Page text | `index.html` |
| Look | `css/styles.css` |
| The 3D shirt | `js/shirt3d.js` |

`python3 tools/prepare_art.py` needs `pip install pillow numpy`.

## Before you sell

- **Web Mask** looks like the Spider-Man mask, which belongs to Marvel. Selling it without a licence can get the listing or account taken down, or bring a legal notice. To remove it, delete its entry in `js/catalog.js`.
- **Print files:** `who-are-you` and `dont-look-back` are very small (about 260 px wide) and will print blurry. Use larger originals for production.
- **Reverie** reads "Some roads are half different". If you meant "hit different", fix the artwork.
- **Size chart:** none is shown because measurements were not provided. "Need help with size?" opens WhatsApp.
- **Printing on black and blue:** use the matching file in `assets/art` (for example `lone-wolf-dark.webp`). It needs a printer that can lay white ink. Print one sample before a batch.

## Credits

[three.js](https://threejs.org) (MIT, `assets/vendor/THREE-LICENSE.txt`), Archivo and DM Mono fonts (SIL OFL, `assets/fonts/LICENSE-OFL.txt`).
