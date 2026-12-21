// The two looks. "bright" is the site; "beige" is the white and beige version shown by ?look=beige.
export const BEIGE = document.documentElement.dataset.look === 'beige';
const pick = (bright, beige) => (BEIGE ? beige : bright);

// Colours of the 3D objects and everything printed on them.
export const C = pick(
  { ink: '#2b0a1d', magenta: '#d4145a', magentaDeep: '#a30d45', pink: '#ff9dc4', turmeric: '#ffc62b', leaf: '#0a5c3c', leafLight: '#17845a', turquoise: '#66d9c6', white: '#fff8f2', orange: '#ff7a2f' },
  { ink: '#2b2118', magenta: '#cbb698', magentaDeep: '#5a4129', pink: '#e9dfcf', turmeric: '#faf6ef', leaf: '#7a5c3d', leafLight: '#b09a7a', turquoise: '#d6c7ae', white: '#ffffff', orange: '#8d6b48' },
);
export const T = pick(
  {
    prints: [C.turmeric, C.white, C.pink], onBox: C.turmeric, chatBadge: 'magenta', lining: '#187a4b', envelopes: ['#ffffff', '#ffd9e8', '#ffe7a6'],
    kraft: '#c98f55', cord: '#a86f38', tape: C.turquoise, coin: '#f2b01e', coinRim: '#d99512', coinInk: '#a86a06', tomato: '#e02a16', phone: '#33101f', fill: '#ffd9ea',
    screen: { bg: C.turmeric, head: C.magenta, mine: C.magenta, mineText: C.pink },
  },
  {
    prints: [C.magentaDeep, C.white, C.magentaDeep], onBox: C.magentaDeep, chatBadge: 'magentaDeep', lining: '#f3ece1', envelopes: ['#ffffff', '#fffaf3', '#f6ecdc'],
    kraft: '#c4ab88', cord: '#8d6b48', tape: C.white, coin: '#d3bb8c', coinRim: '#b89a66', coinInk: '#76552a', tomato: '#e6d6bb', phone: '#3a2b1e', fill: '#f4f1ee',
    screen: { bg: '#f3ece1', head: C.magenta, mine: C.magentaDeep, mineText: '#e9dfcf' },
  },
);

// Ground colour and shadow colour behind each section.
const g = pick(
  { a: ['#ff9dc4', '#7a0f42'], b: ['#ffc62b', '#7d4300'], bag: ['#66d9c6', '#0b4f48'], play: ['#0a5c3c', '#011a10'] },
  { a: ['#fffdfa', '#6b5233'], b: ['#ddcbb0', '#4f3a22'], bag: ['#fffdfa', '#6b5233'], play: ['#e2d3bb', '#5a4022'] },
);
export const GROUND = { hero: g.a, open: g.a, mail: g.b, pages: g.b, bag: g.bag, phone: pick(g.a, ['#f3e9d9', '#6b5233']), play: g.play, close: g.a };
