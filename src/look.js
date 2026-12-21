// Colours of the 3D objects and everything printed on them.
export const C = { ink: '#2b2118', sand: '#cbb698', brown: '#5a4129', oat: '#e9dfcf', cream: '#faf6ef', walnut: '#7a5c3d', khaki: '#b09a7a', flax: '#d6c7ae', white: '#ffffff', caramel: '#8d6b48' };
export const T = {
  prints: [C.brown, C.white, C.brown], onBox: C.brown, chatBadge: 'brown', lining: '#f3ece1', envelopes: ['#ffffff', '#fffaf3', '#f6ecdc'],
  kraft: '#c4ab88', cord: '#8d6b48', tape: C.white, coin: '#d3bb8c', coinRim: '#b89a66', coinInk: '#76552a', tomato: '#e6d6bb', phone: '#3a2b1e', fill: '#f4f1ee',
  screen: { bg: '#f3ece1', head: C.sand, mine: C.brown, mineText: '#e9dfcf' },
};

// Ground colour and shadow colour behind each section.
const paper = ['#fffdfa', '#6b5233'], beige = ['#ddcbb0', '#4f3a22'];
export const GROUND = { hero: paper, open: paper, mail: beige, pages: beige, bag: paper, phone: ['#f3e9d9', '#6b5233'], play: ['#e2d3bb', '#5a4022'], close: paper };
