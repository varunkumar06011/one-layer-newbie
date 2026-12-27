/* Everything you are likely to change lives in this file.
 * After editing, run `npm run photos` to refresh product photos and share pages.
 */

export const SHOP = {
  name: 'One Layer',
  whatsapp: '919391798370', // country code + number, digits only
  phoneLabel: '93917 98370',
  instagram: 'onelayer000',
  crew: 'MVS',
};

/* Who wears a design in its shop picture. Pictures are made by tools/models.py. */
export const MODELS = ['man', 'woman'];
export const modelFor = (id) => MODELS[PRODUCTS.findIndex((p) => p.id === id) % MODELS.length];

/* Only the real words of people who have worn the tee and agreed to be shown here.
 * { name: '', text: '', telugu: '', design: 'reverie', friend: true }
 * `telugu` and `design` are optional. Set `friend: true` for friends of the crew. */
export const REVIEWS = [];

export const SIZES = ['M', 'L', 'XL', 'XXL'];

export const STYLES = {
  oversized: { id: 'oversized', label: 'Oversized tee', short: 'Oversized', price: 250 },
  collar: { id: 'collar', label: 'Collar T-shirt', short: 'Collar', price: 350 },
};

/* Shirt colours. `dark` colours get light lettering automatically. */
export const COLOURS = [
  { id: 'white', label: 'White', hex: '#f4f2ec' },
  { id: 'black', label: 'Black', hex: '#1b1b1e', dark: true },
  { id: 'blue', label: 'Blue', hex: '#1f4a99', dark: true },
  { id: 'lavender', label: 'Lavender', hex: '#b9a9d0' },
  { id: 'beige', label: 'Beige', hex: '#d9c9a8' },
];

/* `ink` is the accent used around the design on the site.
 * `width` is the print width on the shirt (1 = half of an oversized chest).
 * `colour` is the tee it is first shown on, `wall` the backdrop behind it on the rail.
 * `tones` names the version of the artwork used on a shirt colour, for example
 * black: 'dark' loads assets/art/<id>-dark.webp. Unlisted colours use the original. */
export const PRODUCTS = [
  {
    id: 'reverie', code: 'OL-01', name: 'Reverie', ink: '#8b769f', width: 1.34,
    colour: 'black', wall: '#ffc247',
    line: 'A café racer under a brush-script sky. Black ink with a lavender shadow.',
    tones: { black: 'dark', blue: 'dark', lavender: 'lavender' },
    tags: ['moto', 'script'],
  },
  {
    id: 'base', code: 'OL-02', name: 'Base', ink: '#1d3fae', width: 1.42,
    colour: 'beige', wall: '#6fc3f7',
    line: 'Fearless Youth. A blue macaw, wings wide, across heavy black type.',
    tones: { black: 'dark', blue: 'dark' },
    tags: ['bird', 'colour', 'type'],
  },
  {
    id: 'daydreamer', code: 'OL-03', name: 'Daydreamer', ink: '#0d2a5c', width: 1.0,
    colour: 'blue', wall: '#ffb259',
    line: 'Good plans, brighter days. Varsity arch over a navy summit.',
    tones: { black: 'dark', blue: 'dark' },
    tags: ['mountain', 'varsity'],
  },
  {
    id: 'lone-wolf', code: 'OL-04', name: 'Lone Wolf', ink: '#111114', width: 0.96,
    colour: 'lavender', wall: '#ff8a70',
    line: 'Walk alone, stand tall. A ronin in brush-heavy black.',
    tones: { black: 'dark', blue: 'dark' },
    tags: ['samurai', 'mono'],
  },
  {
    id: 'who-are-you', code: 'OL-05', name: 'Who Are You?', ink: '#b8252b', width: 0.82,
    colour: 'black', wall: '#57d6c2',
    line: 'Beyond the surface. A fractured portrait in red, grey and black.',
    tones: { black: 'dark', blue: 'blue' },
    tags: ['portrait', 'colour', 'type'],
  },
  {
    id: 'dont-look-back', code: 'OL-06', name: 'Don\u2019t Look Back', ink: '#202024', width: 0.74,
    colour: 'blue', wall: '#ffd23f',
    line: 'Manga linework, distressed block type, one long coat in the wind.',
    tones: { black: 'dark', blue: 'dark' },
    tags: ['anime', 'mono', 'type'],
  },
  {
    id: 'twenty-six', code: 'OL-07', name: 'Beyond Ordinary 26', ink: '#000000', width: 1.08,
    colour: 'lavender', wall: '#8fe0a0',
    line: 'Est. 2026. Cracked varsity numerals pinned by an eight-point star.',
    tones: { black: 'dark', blue: 'dark' },
    tags: ['varsity', 'mono', 'type'],
  },
  {
    id: 'web-mask', code: 'OL-08', name: 'Web Mask', ink: '#cf1020', width: 0.86,
    colour: 'beige', wall: '#ff7f96',
    line: 'A mask built from broken red lines. Loud from across the street.',
    tones: { black: 'dark', blue: 'blue' },
    tags: ['colour', 'mask'],
  },
];
