// One unit is roughly 5 cm. Shared by the scene, the physics and the packing script.
export const BOX = { w: 6.8, d: 4.8, h: 1.34, wall: 0.1, floor: 0.08 };
export const DIV_H = 0.98;

const X = BOX.w / 2 - BOX.wall;
const Z = BOX.d / 2 - BOX.wall;

// Six compartments, seen from above. The nav plan in index.html mirrors this.
export const CELLS = {
  badge: { x0: -X, x1: -1.05, z0: -Z, z1: 0 },
  cog: { x0: -1.05, x1: 1.05, z0: -Z, z1: 0 },
  bag: { x0: 1.05, x1: X, z0: -Z, z1: 0 },
  mail: { x0: -X, x1: -0.35, z0: 0, z1: Z },
  phone: { x0: -0.35, x1: 1.25, z0: 0, z1: Z },
  coins: { x0: 1.25, x1: X, z0: 0, z1: Z },
};

// Walls and dividers as [cx, cy, cz, hx, hy, hz]
export function trayBoxes() {
  const { w, d, h, wall, floor } = BOX;
  const t = 0.03;
  const dy = floor + DIV_H / 2;
  return {
    floor: [[0, floor / 2, 0, w / 2, floor / 2, d / 2]],
    walls: [
      [0, h / 2, -d / 2 + wall / 2, w / 2, h / 2, wall / 2],
      [0, h / 2, d / 2 - wall / 2, w / 2, h / 2, wall / 2],
      [-w / 2 + wall / 2, h / 2, 0, wall / 2, h / 2, d / 2 - wall],
      [w / 2 - wall / 2, h / 2, 0, wall / 2, h / 2, d / 2 - wall],
    ],
    dividers: [
      [0, dy, 0, X, DIV_H / 2, t],
      [-1.05, dy, -Z / 2, t, DIV_H / 2, Z / 2],
      [1.05, dy, -Z / 2, t, DIV_H / 2, Z / 2],
      [-0.35, dy, Z / 2, t, DIV_H / 2, Z / 2],
      [1.25, dy, Z / 2, t, DIV_H / 2, Z / 2],
    ],
  };
}

// Collider sizes. cyl = [radius, halfHeight], box = half extents.
export const SHAPES = {
  badge: { cyl: [0.48, 0.085] },
  cog: { cyl: [0.47, 0.095] },
  coin: { cyl: [0.33, 0.035] },
  parcel: { box: [0.2, 0.1, 0.13] },
  envelope: { box: [0.6, 0.39, 0.012] },
  page: { box: [0.8, 0.45, 0.012] },
  phone: { box: [0.48, 0.98, 0.06] },
  bag: { hollow: [0.72, 0.86, 0.48] },
  carton: { box: [0.24, 0.5, 0.24] },
  can: { cyl: [0.24, 0.32] },
  tomato: { ball: 0.24 },
  packet: { box: [0.3, 0.42, 0.11] },
};

export const COUNTS = { badge: 20, cog: 17, coin: 46, parcel: 18, envelope: 70, page: 14 };
