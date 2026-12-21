// Drops the small things into their compartments and saves where they come to rest,
// so the packed box looks packed by gravity rather than by a grid.
import fs from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { CELLS, COUNTS, SHAPES, trayBoxes } from '../src/scene/dims.js';

await RAPIER.init();
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const world = new RAPIER.World({ x: 0, y: -12, z: 0 });
const t = trayBoxes();
for (const b of [...t.floor, ...t.walls, ...t.dividers]) {
  // Taller than drawn, so nothing hops into the next compartment.
  const tall = b[4] > 0.2;
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(b[3], tall ? 4 : b[4], b[5]).setTranslation(b[0], tall ? 4 : b[1], b[2]).setFriction(0.5),
  );
}
const jobs = [
  ['badge', 'badge', 0.25],
  ['cog', 'cog', 0.25],
  ['coin', 'coins', 0.5],
  ['parcel', 'coins', 0.5],
];
const out = {};
for (const [type, cellName, tilt] of jobs) {
  const c = CELLS[cellName];
  const s = SHAPES[type];
  const r = s.cyl ? s.cyl[0] : 0.24;
  out[type] = [];
  for (let i = 0; i < COUNTS[type]; i++) {
    const m = r + 0.04;
    const corner = [[0, 0], [1, 1], [1, 0], [0, 1]][i % 4];
    const fx = type === 'coin' || type === 'parcel' ? rnd() : corner[0] * 0.9 + rnd() * 0.1;
    const fz = type === 'coin' || type === 'parcel' ? rnd() : corner[1] * 0.9 + rnd() * 0.1;
    const q = { x: (rnd() - 0.5) * tilt, y: rnd() * 2 - 1, z: (rnd() - 0.5) * tilt, w: 1 };
    const l = Math.hypot(q.x, q.y, q.z, q.w);
    for (const k in q) q[k] /= l;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(c.x0 + m + fx * (c.x1 - c.x0 - 2 * m), 1.6, c.z0 + m + fz * (c.z1 - c.z0 - 2 * m))
        .setRotation(q).setCcdEnabled(true).setAngularDamping(0.6),
    );
    const d = s.cyl ? RAPIER.ColliderDesc.cylinder(s.cyl[1], s.cyl[0]) : RAPIER.ColliderDesc.cuboid(...s.box);
    world.createCollider(d.setFriction(0.5).setRestitution(0.02), body);
    out[type].push(body);
    for (let k = 0; k < 45; k++) world.step();
  }
}
for (let k = 0; k < 600; k++) world.step();
const f = (n) => +n.toFixed(3);
let top = 0;
for (const k in out) {
  out[k] = out[k].map((b) => {
    const p = b.translation(), q = b.rotation();
    top = Math.max(top, p.y);
    return [f(p.x), f(p.y), f(p.z), f(q.x), f(q.y), f(q.z), f(q.w)];
  });
}
fs.writeFileSync(new URL('../src/scene/packed.json', import.meta.url), JSON.stringify(out));
console.log('highest centre', top.toFixed(2), Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.max(...v.map((p) => p[1]))])));
