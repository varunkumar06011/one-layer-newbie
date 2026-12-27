/* Everything you are likely to change lives in this file.
 * After editing, run `npm run build` to refresh product photos and share pages.
 */

export const SHOP = {
  name: 'One Layer',
  whatsapp: '919391798370', // country code + number, digits only
  phoneLabel: '93917 98370',
  instagram: 'onelayer000',
  crew: 'MVS',
};

export const SIZES = ['M', 'L', 'XL', 'XXL'];

export const STYLES = {
  oversized: { id: 'oversized', label: 'Oversized tee', short: 'Oversized', price: 250 },
  collar: { id: 'collar', label: 'Collar T-shirt', short: 'Collar', price: 350 },
};

/* Fabric colours offered in the custom studio. Ready designs are drawn for white. */
export const COLOURS = [
  { id: 'white', label: 'White', hex: '#f4f2ec' },
  { id: 'black', label: 'Black', hex: '#1b1b1e' },
  { id: 'navy', label: 'Navy', hex: '#17264a' },
  { id: 'lavender', label: 'Lavender', hex: '#b9a9d0' },
  { id: 'red', label: 'Red', hex: '#b3202a' },
  { id: 'sand', label: 'Sand', hex: '#d6c3a1' },
];

/* `ink` is the accent used around the design on the site.
 * `width` is the print width on the shirt (1 = half of an oversized chest). */
export const PRODUCTS = [
  {
    id: 'reverie', code: 'OL-01', name: 'Reverie', ink: '#8b769f', width: 1.34,
    line: 'A café racer under a brush-script sky. Black ink with a lavender shadow.',
    tags: ['moto', 'script'],
  },
  {
    id: 'base', code: 'OL-02', name: 'Base', ink: '#1d3fae', width: 1.42,
    line: 'Fearless Youth. A blue macaw, wings wide, across heavy black type.',
    tags: ['bird', 'colour', 'type'],
  },
  {
    id: 'daydreamer', code: 'OL-03', name: 'Daydreamer', ink: '#0d2a5c', width: 1.0,
    line: 'Good plans, brighter days. Varsity arch over a navy summit.',
    tags: ['mountain', 'varsity'],
  },
  {
    id: 'lone-wolf', code: 'OL-04', name: 'Lone Wolf', ink: '#111114', width: 0.96,
    line: 'Walk alone, stand tall. A ronin in brush-heavy black.',
    tags: ['samurai', 'mono'],
  },
  {
    id: 'who-are-you', code: 'OL-05', name: 'Who Are You?', ink: '#b8252b', width: 0.82,
    line: 'Beyond the surface. A fractured portrait in red, grey and black.',
    tags: ['portrait', 'colour', 'type'],
  },
  {
    id: 'dont-look-back', code: 'OL-06', name: 'Don\u2019t Look Back', ink: '#202024', width: 0.74,
    line: 'Manga linework, distressed block type, one long coat in the wind.',
    tags: ['anime', 'mono', 'type'],
  },
  {
    id: 'twenty-six', code: 'OL-07', name: 'Beyond Ordinary 26', ink: '#000000', width: 1.08,
    line: 'Est. 2026. Cracked varsity numerals pinned by an eight-point star.',
    tags: ['varsity', 'mono', 'type'],
  },
  {
    id: 'web-mask', code: 'OL-08', name: 'Web Mask', ink: '#cf1020', width: 0.86,
    line: 'A mask built from broken red lines. Loud from across the street.',
    tags: ['colour', 'mask'],
  },
];
