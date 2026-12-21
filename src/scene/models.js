// The objects. All geometry is built here, no downloaded models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOX, DIV_H, CELLS, trayBoxes } from './dims.js';
import * as art from './art.js';

const { C } = art;
const mat = (o) => new THREE.MeshStandardMaterial(o);

// ---- small things ---------------------------------------------------------
// A disc whose top and bottom faces show a whole square picture, the right way up.
function disc(r, h, rim = 1) {
  const g = new THREE.CylinderGeometry(r * rim, r, h, 48);
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const up = n.getY(i);
    if (Math.abs(up) > 0.9) uv.setXY(i, p.getX(i) / (2 * r) + 0.5, (up > 0 ? -1 : 1) * (p.getZ(i) / (2 * r)) + 0.5);
  }
  return g;
}

function cogGeometry() {
  const teeth = 10, s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, q = (Math.PI * 2) / teeth;
    [[0, 0.37], [0.14, 0.46], [0.42, 0.46], [0.56, 0.37]].forEach(([k, r], n) => s[i || n ? 'lineTo' : 'moveTo'](Math.cos(a + q * k) * r, Math.sin(a + q * k) * r));
  }
  s.closePath();
  const hole = (x, y, r) => {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(p);
  };
  hole(0, 0, 0.1);
  for (let i = 0; i < 5; i++) hole(Math.cos(i * 1.2566) * 0.235, Math.sin(i * 1.2566) * 0.235, 0.062);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, -0.065).rotateX(-Math.PI / 2);
}

// Each kind gives one or more looks (a mesh each) and the colours to deal out.
export function smallThings() {
  const shiny = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.6, clearcoat: 0.18, clearcoatRoughness: 0.5, ...o });
  const rim = mat({ color: '#d9dde0', metalness: 0.9, roughness: 0.3 });
  const badge = disc(0.46, 0.13, 0.95);
  const gold = { metalness: 0.25, roughness: 0.5 };
  return {
    badge: { looks: art.BADGES.map((b) => [badge, [rim, shiny({ map: art.badgeFace(b) }), rim]]) },
    cog: { looks: [[cogGeometry(), shiny({ color: '#ffffff' })]], colors: [C.white, C.turquoise, C.orange, C.pink] },
    coin: { looks: [[disc(0.325, 0.062), [mat({ color: '#d99512', ...gold }), mat({ map: art.coinFace(), ...gold }), mat({ map: art.coinFace(), ...gold })]]] },
    parcel: { looks: [[new THREE.BoxGeometry(0.42, 0.2, 0.28), mat({ map: art.parcelFace(), roughness: 0.85 })]] },
  };
}

// ---- the box --------------------------------------------------------------
const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};

export function buildTray(bump) {
  const g = new THREE.Group();
  const t = trayBoxes();
  const { w, d, h } = BOX;
  const inner = mat({ color: '#187a4b', roughness: 0.78, bumpMap: bump, bumpScale: 0.3 });
  const card = mat({ color: C.magenta, roughness: 0.6 });
  for (const b of t.walls) add(g, new RoundedBoxGeometry(b[3] * 2, b[4] * 2, b[5] * 2, 2, 0.025), card, b[0], b[1], b[2]);
  // Lining, just inside the walls
  const lw = w - 0.21, ld = d - 0.21;
  const line = (ww, x, z, ry) => {
    const m = add(g, new THREE.PlaneGeometry(ww, h - 0.12), inner, x, h / 2 + 0.02, z);
    m.rotation.y = ry;
    m.castShadow = false;
  };
  line(lw, 0, -ld / 2, 0);
  line(lw, 0, ld / 2, Math.PI);
  line(ld, -lw / 2, 0, Math.PI / 2);
  line(ld, lw / 2, 0, -Math.PI / 2);
  for (const b of t.floor) add(g, new THREE.BoxGeometry(b[3] * 2 - 0.1, b[4] * 2, b[5] * 2 - 0.1), card, b[0], b[1], b[2]);
  const felt = add(g, new THREE.PlaneGeometry(lw, ld), mat({ color: '#187a4b', roughness: 0.85, bumpMap: bump, bumpScale: 0.3 }), 0, BOX.floor + 0.004, 0);
  felt.rotation.x = -Math.PI / 2;
  felt.castShadow = false;
  const divMat = mat({ color: C.turmeric, roughness: 0.7 });
  for (const b of t.dividers) add(g, new RoundedBoxGeometry(b[3] * 2, b[4] * 2, b[5] * 2, 1, 0.015), divMat, b[0], b[1], b[2]);
  // Printed outside
  const print = (ww, x, z, ry) => {
    const m = add(g, new THREE.PlaneGeometry(ww, h), mat({ map: art.sideStrip(ww / h), roughness: 0.55 }), x, h / 2, z);
    m.rotation.y = ry;
    m.castShadow = false;
  };
  print(w - 0.04, 0, d / 2 + 0.003, 0);
  print(w - 0.04, 0, -d / 2 - 0.003, Math.PI);
  print(d - 0.04, w / 2 + 0.003, 0, Math.PI / 2);
  print(d - 0.04, -w / 2 - 0.003, 0, -Math.PI / 2);
  // Platform that holds the phone up in its compartment
  const c = CELLS.phone;
  add(g, new RoundedBoxGeometry(c.x1 - c.x0 - 0.1, 0.62, c.z1 - c.z0 - 0.08, 2, 0.04), mat({ color: C.pink, roughness: 0.8 }), (c.x0 + c.x1) / 2, 0.08 + 0.31, (c.z0 + c.z1) / 2);
  return g;
}

export const LID_Y = BOX.h - 0.42;
export function buildLid() {
  const g = new THREE.Group();
  const w = BOX.w + 0.16, d = BOX.d + 0.16, h = 0.5, t = 0.06;
  const card = mat({ color: C.magenta, roughness: 0.55 });
  const inside = mat({ color: C.turmeric, roughness: 0.8 });
  add(g, new RoundedBoxGeometry(w, t, d, 3, 0.028), card, 0, h - t / 2, 0);
  add(g, new RoundedBoxGeometry(w, h, t, 2, 0.025), card, 0, h / 2, d / 2 - t / 2);
  add(g, new RoundedBoxGeometry(w, h, t, 2, 0.025), card, 0, h / 2, -d / 2 + t / 2);
  add(g, new RoundedBoxGeometry(t, h, d, 2, 0.025), card, w / 2 - t / 2, h / 2, 0);
  add(g, new RoundedBoxGeometry(t, h, d, 2, 0.025), card, -w / 2 + t / 2, h / 2, 0);
  const under = add(g, new THREE.PlaneGeometry(w - 0.14, d - 0.14), inside, 0, h - t - 0.003, 0);
  under.rotation.x = Math.PI / 2;
  const top = add(g, new THREE.PlaneGeometry(w - 0.05, d - 0.05), new THREE.MeshPhysicalMaterial({ map: art.lidTop(), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 0, h + 0.003, 0);
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  return g;
}

// ---- job objects ----------------------------------------------------------
export function envelopeMesh(count) {
  const geo = new THREE.BoxGeometry(1.2, 0.78, 0.018);
  const edge = mat({ color: '#efe4dc', roughness: 0.9 });
  const front = mat({ map: art.envelopeFront(), roughness: 0.8 });
  const back = mat({ map: art.envelopeBack(), roughness: 0.8 });
  return new THREE.InstancedMesh(geo, [edge, edge, edge, edge, front, back], count);
}

export function pageMesh(n) {
  const kept = n <= 4;
  const edge = mat({ color: C.white, roughness: 0.9 });
  const face = mat({ map: art.pageFace(n, kept), roughness: 0.75 });
  return new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.016), [edge, edge, edge, edge, face, mat({ color: kept ? C.magenta : C.turquoise, roughness: 0.8 })]);
}

export function buildPhone() {
  const g = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: '#33101f', metalness: 0.85, roughness: 0.28, clearcoat: 0.6 });
  add(g, new RoundedBoxGeometry(0.96, 1.96, 0.12, 5, 0.058), body);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0c0509', roughness: 0.06, clearcoat: 1 });
  add(g, new RoundedBoxGeometry(0.915, 1.915, 0.02, 3, 0.01), glass, 0, 0, 0.053);
  const s = new THREE.Shape();
  const w = 0.86, h = 1.85, r = 0.1;
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const sg = new THREE.ShapeGeometry(s, 8);
  const uv = sg.attributes.uv, p = sg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const map = art.phoneScreen();
  add(g, sg, mat({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.12 }), 0, 0, 0.0645).castShadow = false;
  add(g, new RoundedBoxGeometry(0.42, 0.42, 0.04, 4, 0.02), body, 0.2, 0.7, -0.07);
  const lens = new THREE.CylinderGeometry(0.082, 0.082, 0.04, 28).rotateX(Math.PI / 2);
  const ring = mat({ color: C.turmeric, metalness: 0.7, roughness: 0.3 });
  for (const [x, y] of [[0.1, 0.8], [0.1, 0.6], [0.3, 0.7]]) {
    add(g, lens, ring, x, y, -0.095);
    add(g, new THREE.CylinderGeometry(0.058, 0.058, 0.045, 24).rotateX(Math.PI / 2), glass, x, y, -0.096);
  }
  add(g, new RoundedBoxGeometry(0.03, 0.26, 0.05, 2, 0.012), body, 0.485, 0.3, 0);
  return g;
}

export function buildBag(bump) {
  const g = new THREE.Group();
  const W = 1.46, H = 1.72, D = 0.98;
  const kraft = mat({ color: '#c98f55', roughness: 0.88, side: THREE.DoubleSide, bumpMap: bump, bumpScale: 0.6 });
  const wall = (w, h, x, y, z, ry, crease) => {
    const geo = new THREE.PlaneGeometry(w, h, 14, 14);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w, v = p.getY(i) / h + 0.5;
      const edge = 1 - Math.pow(Math.abs(u) * 2, 4);
      // Gusset fold on the sides, soft crumple everywhere
      const fold = crease ? -(1 - Math.abs(u) * 2) * 0.16 * v : 0.015 * v;
      p.setZ(i, (fold + Math.sin(u * 9 + v * 7) * 0.012 + Math.sin(v * 13 - u * 5) * 0.008) * edge);
    }
    geo.computeVertexNormals();
    add(g, geo, kraft, x, y, z).rotation.y = ry;
  };
  wall(W, H, 0, 0, D / 2, 0);
  wall(W, H, 0, 0, -D / 2, Math.PI);
  wall(D, H, W / 2, 0, 0, Math.PI / 2, true);
  wall(D, H, -W / 2, 0, 0, -Math.PI / 2, true);
  const base = add(g, new THREE.PlaneGeometry(W, D), kraft, 0, -H / 2 + 0.01, 0);
  base.rotation.x = -Math.PI / 2;
  const tape = add(g, new THREE.PlaneGeometry(0.86, 0.62), mat({ map: art.label(C.magenta, C.turmeric, 'bolt'), roughness: 0.6 }), 0, 0.08, D / 2 + 0.032);
  tape.castShadow = false;
  const handle = new THREE.TorusGeometry(0.24, 0.026, 8, 24, Math.PI);
  const cord = mat({ color: '#a86f38', roughness: 0.9 });
  add(g, handle, cord, 0, H / 2 - 0.02, D / 2 - 0.02);
  add(g, handle, cord, 0, H / 2 - 0.02, -D / 2 + 0.02);
  return g;
}

export function buildGroceries() {
  const carton = new THREE.Group();
  const side = mat({ map: art.label(C.white, C.leafLight, 'dots'), roughness: 0.5 });
  const plain = mat({ color: C.white, roughness: 0.5 });
  add(carton, new THREE.BoxGeometry(0.46, 0.74, 0.46), side, 0, -0.12, 0);
  const roof = new THREE.CylinderGeometry(0.001, 0.325, 0.2, 4, 1).rotateY(Math.PI / 4);
  add(carton, roof, plain, 0, 0.35, 0);
  add(carton, new THREE.BoxGeometry(0.46, 0.13, 0.03), mat({ color: C.leafLight, roughness: 0.5 }), 0, 0.43, 0);

  const can = new THREE.Group();
  const steel = mat({ color: '#d9dde0', metalness: 0.95, roughness: 0.25 });
  add(can, new THREE.CylinderGeometry(0.235, 0.235, 0.56, 40, 1, true), mat({ map: art.label(C.orange, C.white, 'stripes'), roughness: 0.35 }));
  add(can, new THREE.CylinderGeometry(0.225, 0.235, 0.035, 40), steel, 0, 0.297, 0);
  add(can, new THREE.CylinderGeometry(0.235, 0.225, 0.035, 40), steel, 0, -0.297, 0);

  const tomato = new THREE.Group();
  const tg = new THREE.SphereGeometry(0.24, 36, 26);
  const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const k = 1 + Math.cos(a * 5) * 0.03 * (y > 0 ? 1 : 0.3);
    const dip = y > 0 ? -0.09 * Math.exp(-r * r * 90) : 0;
    p.setXYZ(i, x * k, y * 0.86 + dip, z * k);
  }
  tg.computeVertexNormals();
  add(tomato, tg, new THREE.MeshPhysicalMaterial({ color: '#e02a16', roughness: 0.28, clearcoat: 0.7 }));
  const stem = [];
  for (let i = 0; i < 5; i++) stem.push(new THREE.ConeGeometry(0.026, 0.17, 5).rotateZ(-1.45).translate(0.075, 0.15, 0).rotateY((i * Math.PI * 2) / 5));
  add(tomato, mergeGeometries(stem), mat({ color: C.leafLight, roughness: 0.8 }));

  const packet = new THREE.Group();
  add(packet, new RoundedBoxGeometry(0.6, 0.84, 0.22, 3, 0.03), mat({ map: art.label(C.leaf, C.turmeric, 'dots'), roughness: 0.4 }));
  return { carton, can, tomato, packet };
}

export { DIV_H };
