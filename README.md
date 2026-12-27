# One Layer

T-shirt shop by MVS, friends from the corner. Ready designs and custom pieces, with orders sent on WhatsApp. No payment gateway and no server.

- Oversized tee ₹250, collar T-shirt ₹350, sizes M, L, XL, XXL
- White, black, blue, lavender and beige, with prints that adjust to the shirt colour
- Designs print on the back; a shopper can switch to the front on the product page or in the studio
- Shop and product pages show each design on a man and a woman
- 3D clothing rail on the home page, 3D preview on every product and in the custom studio
- Orders go to WhatsApp **93917 98370** with a generated photo of the tees, sizes and quantities

## Put it online

It is a plain static site. The product photos and share pages are saved in the repository, so no host has to render anything.

- **Vercel:** import the repository and deploy. `vercel.json` already holds the settings, and the WhatsApp link previews are pointed at your Vercel address on each deploy.
- **GitHub Pages:** repository Settings → Pages → Deploy from a branch → `main` / `/ (root)`.
- **Anywhere else:** publish the root folder.

For an address other than GitHub Pages or Vercel, run `SITE_URL=https://your-address/ npm run build` once and commit the changed pages in `p/`.

After changing a design, price or colour, make the photos again (this needs a browser, so do it on your computer):

```bash
npm install
npx playwright install chromium
npm run photos
```

## The pictures of people

`tools/models.py` prints every design, in every colour, onto two photos from [Burst](https://www.shopify.com/stock-photos), Shopify's free photo library:

- [Back of mens white shirt](https://www.shopify.com/stock-photos/photos/back-of-mens-white-shirt) by Matthew Henry (Creative Commons Zero)
- [Simple t shirt back](https://www.shopify.com/stock-photos/photos/simple-t-shirt-back) by Shopify Partners (Burst licence: free for commercial use and editing)

They are mock-ups on a regular-fit tee, not photos of One Layer's own tees. When you have real photos of your tees being worn, use those instead.

## Reviews

Reviews show below the T-shirts and on each product page. Add them to `REVIEWS` in `js/catalog.js`, using only what a real wearer actually said and agreed to have shown. Mark friends of the crew with `friend: true` so shoppers can see that.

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
| Prices, WhatsApp number, sizes, shirt colours, design names, each design's first colour and rail backdrop | `js/catalog.js` |
| Add a design | put the file in `tools/source/`, add a line in `tools/prepare_art.py` and in `js/catalog.js`, then `python3 tools/prepare_art.py && python3 tools/models.py && npm run photos`. For dark shirts also add a recipe in `tools/variants.py` and `tones` in the catalog. |
| Page text | `index.html` |
| Look | `css/styles.css` |
| The 3D shirt | `js/shirt3d.js` |

`python3 tools/prepare_art.py` needs `pip install pillow numpy`, and `tools/models.py` also needs `opencv-python-headless`.

## Before you sell

- **Web Mask** looks like the Spider-Man mask, which belongs to Marvel. Selling it without a licence can get the listing or account taken down, or bring a legal notice. To remove it, delete its entry in `js/catalog.js`.
- **Print files:** `who-are-you` and `dont-look-back` are very small (about 260 px wide) and will print blurry. Use larger originals for production.
- **Reverie** reads "Some roads are half different". If you meant "hit different", fix the artwork.
- **Size chart:** none is shown because measurements were not provided. "Need help with size?" opens WhatsApp.
- **Printing on black and blue:** use the matching file in `assets/art` (for example `lone-wolf-dark.webp`). It needs a printer that can lay white ink. Print one sample before a batch.

## Credits

[three.js](https://threejs.org) (MIT, `assets/vendor/THREE-LICENSE.txt`), Archivo and DM Mono fonts (SIL OFL, `assets/fonts/LICENSE-OFL.txt`).
