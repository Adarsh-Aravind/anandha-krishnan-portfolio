// The play act: real rigid bodies you can pick up and throw.
import * as THREE from 'three';
import { CELLS, SHAPES, trayBoxes } from './dims.js';

const MAX_THROW = 24;

export class Play {
  constructor(stage) {
    this.stage = stage;
    this.active = false;
    this.held = null;
    this.ray = new THREE.Raycaster();
    this.acc = 0;
  }

  async load() {
    if (this.world) return;
    this.loading ??= (async () => {
      const { default: R } = await import('@dimforge/rapier3d-compat');
      await R.init();
      this.R = R;
      this.world = new R.World({ x: 0, y: -22, z: 0 });
      this.world.createCollider(R.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, -1, 0).setFriction(0.75).setRestitution(0.25));
      const t = trayBoxes();
      for (const b of [...t.floor, ...t.walls, ...t.dividers])
        this.world.createCollider(R.ColliderDesc.cuboid(b[3], b[4], b[5]).setTranslation(b[0], b[1], b[2]).setFriction(0.6));
      const c = CELLS.phone;
      this.world.createCollider(R.ColliderDesc.cuboid((c.x1 - c.x0) / 2 - 0.05, 0.31, (c.z1 - c.z0) / 2 - 0.04).setTranslation((c.x0 + c.x1) / 2, 0.39, (c.z0 + c.z1) / 2));
      this.walls = [];
    })();
    return this.loading;
  }

  // Invisible walls follow the edges of the visible floor.
  bounds() {
    const { R, world } = this;
    for (const w of this.walls) world.removeCollider(w, false);
    const cam = this.stage.camera, ray = this.ray, plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
    const at = (x, y) => {
      ray.setFromCamera(new THREE.Vector2(x, y), cam);
      return ray.ray.intersectPlane(plane, new THREE.Vector3());
    };
    const inset = 0.92;
    const topY = this.stage.tall ? 0.32 : 0.42;
    const c = [at(-inset, -inset), at(inset, -inset), at(inset, topY), at(-inset, topY)];
    this.corners = c;
    this.walls = c.map((a, i) => {
      const b = c[(i + 1) % 4];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b) / 2 + 2;
      const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      const n = new THREE.Vector3(mid.x, 0, mid.z).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      return world.createCollider(R.ColliderDesc.cuboid(len, 14, 1).setTranslation(mid.x + n.x, 13, mid.z + n.z).setRotation(q).setRestitution(0.35).setFriction(0.2));
    });
  }

  start(burst = true) {
    const { R, world, stage } = this;
    this.bounds();
    this.bodies = new Map();
    for (const it of stage.items) {
      const s = SHAPES[it.type];
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic().setTranslation(it.pos.x, it.pos.y, it.pos.z).setRotation(it.quat)
          .setCcdEnabled(true).setLinearDamping(0.12).setAngularDamping(0.5),
      );
      const paper = it.type === 'envelope' || it.type === 'page';
      if (s.hollow) {
        // The bag is open at the top, so the groceries can sit inside it.
        const [x, y, z] = s.hollow;
        const t = 0.03;
        for (const b of [[0, 0, z, x, y, t], [0, 0, -z, x, y, t], [x, 0, 0, t, y, z], [-x, 0, 0, t, y, z], [0, -y, 0, x, t, z]]) {
          const c = world.createCollider(R.ColliderDesc.cuboid(b[3], b[4], b[5]).setTranslation(b[0], b[1], b[2]).setFriction(0.6).setDensity(2), body);
          this.bodies.set(c.handle, it);
        }
        it.body = body;
        it.scale = 1;
        continue;
      }
      const d = s.cyl ? R.ColliderDesc.cylinder(s.cyl[1], s.cyl[0]) : s.ball ? R.ColliderDesc.ball(s.ball) : R.ColliderDesc.cuboid(...s.box);
      const col = world.createCollider(d.setFriction(0.6).setRestitution(paper ? 0.05 : 0.3).setDensity(paper ? 1.6 : 1), body);
      if (paper) body.setLinearDamping(0.35);
      it.body = body;
      it.scale = 1;
      this.bodies.set(col.handle, it);
    }
    this.active = true;
    this.acc = 0;
    if (burst) this.burst();
  }

  burst(power = 1) {
    const reach = Math.abs(this.corners[1].x);
    const depth = Math.abs(this.corners[0].z);
    for (const it of this.stage.items) {
      const b = it.body, p = b.translation();
      const inBox = Math.abs(p.x) < 3.5 && Math.abs(p.z) < 2.5;
      const a = Math.random() * Math.PI * 2, r = 0.55 + Math.random() * 1.15;
      b.setLinvel({
        x: (inBox ? Math.cos(a) * reach * r : (Math.random() - 0.5) * 6) * power,
        y: (9 + Math.random() * 8) * power,
        z: (inBox ? Math.sin(a) * depth * r + 1.5 : (Math.random() - 0.5) * 6) * power,
      }, true);
      b.setAngvel({ x: (Math.random() - 0.5) * 12, y: (Math.random() - 0.5) * 12, z: (Math.random() - 0.5) * 12 }, true);
    }
  }

  stop() {
    if (!this.active) return;
    this.release();
    for (const it of this.stage.items) {
      this.world.removeRigidBody(it.body);
      it.body = null;
    }
    this.active = false;
  }

  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 60;
    this.world.timestep = h;
    let ran = false;
    while (this.acc >= h) {
      if (this.held) this.pull();
      this.world.step();
      this.acc -= h;
      ran = true;
    }
    let awake = !!this.held;
    if (ran)
      for (const it of this.stage.items) {
        if (it.body.isSleeping()) continue;
        awake = true;
        it.pos.copy(it.body.translation());
        it.quat.copy(it.body.rotation());
      }
    else awake = true;
    return awake;
  }

  aim(x, y) {
    this.ray.setFromCamera(new THREE.Vector2((x / this.stage.w) * 2 - 1, 1 - (y / this.stage.h) * 2), this.stage.camera);
    return this.ray.ray;
  }

  pick(x, y, touch = false) {
    // Fingers are blunt, so a touch also tries a ring of nearby points.
    const tries = [[0, 0]];
    if (touch) for (let i = 0; i < 8; i++) tries.push([Math.cos((i * Math.PI) / 4) * 16, Math.sin((i * Math.PI) / 4) * 16]);
    for (const [ox, oy] of tries) {
      const r = this.aim(x + ox, y + oy);
      const hit = this.world.castRay(new this.R.Ray(r.origin, r.direction), 60, true, undefined, undefined, undefined, undefined, (c) => this.bodies.has(c.handle));
      if (hit) return { item: this.bodies.get(hit.collider.handle), t: hit.timeOfImpact ?? hit.toi };
    }
    return null;
  }

  grab(x, y, touch) {
    const hit = this.pick(x, y, touch);
    if (!hit) return null;
    this.held = hit.item;
    this.held.body.setAngularDamping(4);
    this.held.body.wakeUp();
    this.move(x, y);
    return hit.item;
  }

  move(x, y) {
    const r = this.aim(x, y);
    // Carry height: above the box rim so nothing gets stuck behind it.
    const k = (2.4 - r.origin.y) / r.direction.y;
    const c = this.corners;
    this.target = new THREE.Vector3(
      THREE.MathUtils.clamp(r.origin.x + r.direction.x * k, Math.min(c[0].x, c[3].x) + 0.6, Math.max(c[1].x, c[2].x) - 0.6),
      2.4,
      THREE.MathUtils.clamp(r.origin.z + r.direction.z * k, c[2].z + 0.6, c[0].z - 0.6),
    );
  }

  pull() {
    const b = this.held.body, p = b.translation();
    const v = this.target.clone().sub(p).multiplyScalar(14);
    if (v.length() > MAX_THROW) v.setLength(MAX_THROW);
    b.setLinvel(v, true);
  }

  release() {
    if (!this.held) return;
    this.held.body?.setAngularDamping(0.5);
    this.held = null;
  }
}
