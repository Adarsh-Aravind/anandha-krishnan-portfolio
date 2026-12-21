// The stage: one box, one camera, one list of movable things.
// Scroll decides where everything is until the play act, where physics takes over.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as art from './art.js';
import * as M from './models.js';
import { BOX, CELLS, COUNTS } from './dims.js';
import { T } from '../look.js';
import packed from './packed.json';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const ONE = 1;

// Camera shots. shift moves the picture in the frame (in half-screens) so copy has room.
const SHOTS = {
  wide: {
    hero: { p: [0, 10.3, 11.2], t: [0, 0.7, 0], fov: 32, shift: [0, -0.28] },
    open: { p: [0, 14.2, 4.9], t: [0, 0, 0.1], fov: 34, shift: [0.44, -0.06] },
    mail: { p: [0, 6.8, 22.5], t: [0, 5.1, 0], fov: 34, shift: [0.44, -0.07] },
    pages: { p: [0, 5.6, 14], t: [0, 3.9, 0], fov: 34, shift: [0.45, 0] },
    bag: { p: [4.2, 4.6, 10.5], t: [2.0, 2.9, -0.6], fov: 32, shift: [-0.42, 0] },
    phone: { p: [0.5, 3.9, 9.2], t: [0.45, 3.3, 0.6], fov: 30, shift: [0.36, 0] },
    play: { p: [0, 13.2, 9.4], t: [0, 0, 0.5], fov: 37, shift: [0.06, -0.15] },
    close: { p: [-2.6, 9.6, 12.2], t: [0, 0.6, 0], fov: 32, shift: [0.44, -0.04] },
  },
  tall: {
    hero: { p: [0, 20, 21.5], t: [0, 0.7, 0], fov: 32, shift: [0, -0.1] },
    open: { p: [0, 26.5, 8], t: [0, 0, 0.1], fov: 32, shift: [0, 0.47] },
    mail: { p: [0, 7.6, 32], t: [0, 5.2, 0], fov: 34, shift: [0, 0.36] },
    pages: { p: [0, 6.6, 25], t: [0, 3.6, 0], fov: 34, shift: [0, 0.3] },
    bag: { p: [3.6, 5.6, 17], t: [1.9, 2.7, -0.6], fov: 34, shift: [0, 0.36] },
    phone: { p: [0.5, 4.2, 15], t: [0.45, 3.1, 0.6], fov: 32, shift: [0, 0.36] },
    play: { p: [0, 26, 15], t: [0, 0, 0.6], fov: 34, shift: [0, -0.1] },
    close: { p: [-5, 19, 22], t: [0, 0.6, 0], fov: 32, shift: [0, 0.36] },
  },
};

// Things that hang in the air on the first screen.
// [type, index, x, y, distance, tilt, turn], with x and y in screen halves and distance as a share of the camera's.
const FLAT = new Set(['envelope', 'page', 'phone', 'bag', 'parcel']);
const FLOATS = {
  wide: [
    ['page', 5, -0.78, 0.02, 0.7, -0.1, 0.25], ['phone', 0, 0.76, -0.5, 0.76, -0.15, -0.55],
    ['envelope', 69, -0.72, -0.46, 0.72, 0.15, 0.4], ['badge', 15, 0.86, 0.06, 0.74, -0.1, -0.3],
    ['cog', 16, -0.93, -0.72, 0.62, 0.3, 0.4],
    ['cog', 13, 0.56, 0.12, 0.9, 0.35, 0.3], ['badge', 16, -0.32, 0.84, 0.95, 0.15, 0.25],
    ['envelope', 40, 0.02, 0.82, 0.95, 0.2, -0.3], ['coin', 43, 0.3, 0.84, 0.82, 0.3, 0.3],
    ['coin', 42, -0.1, 0.12, 0.8, 0.5, 0.2], ['parcel', 17, -0.55, -0.72, 0.68, 0.5, 0.6],
    ['parcel', 16, 0.18, 0.1, 0.8, 0.4, 0.7], ['coin', 45, 0.93, -0.36, 0.7, -0.3, 0.3],
  ],
  tall: [
    ['page', 5, -0.56, -0.5, 0.6, -0.1, 0.35], ['phone', 0, 0.1, -0.62, 0.66, -0.15, -0.5],
    ['badge', 15, 0.68, -0.48, 0.6, -0.15, -0.3], ['envelope', 69, 0.64, -0.78, 0.68, 0.15, -0.4],
    ['cog', 16, -0.66, -0.78, 0.6, 0.3, 0.4], ['coin', 45, -0.22, -0.84, 0.62, -0.3, 0.3],
    ['coin', 43, 0.8, 0.22, 0.68, 0.3, 0.3], ['parcel', 17, 0.1, 0.24, 0.75, 0.5, 0.6],
    ['envelope', 40, -0.72, 0.2, 0.8, 0.2, 0.4],
  ],
};

export class Stage {
  constructor(el, { reduced }) {
    this.el = el;
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 80);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.55;

    const sun = new THREE.DirectionalLight('#fff3df', 2.9);
    sun.position.set(-7, 14, 8);
    sun.castShadow = true;
    const small = matchMedia('(max-width: 760px)').matches;
    sun.shadow.mapSize.setScalar(small ? 1536 : 3072);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 5;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(T.fill, 0.7);
    fill.position.set(8, 5, 6);
    this.scene.add(fill);

    this.shadowMat = new THREE.ShadowMaterial({ color: '#5a0c30', opacity: 0.34 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), this.shadowMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.items = [];
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.lidOverride = null;
    this.time = 0;
    this.build(small);
    this.resize();
  }

  build() {
    const bump = art.noise(256, 90, 2);
    bump.repeat.set(4, 4);
    this.tray = M.buildTray(bump);
    this.scene.add(this.tray);
    this.lid = M.buildLid();
    this.scene.add(this.lid);

    const instanced = (mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(mesh);
      return (i, home, type, slot = i) => this.items.push({ type, i, slot, mesh, home, pos: home.p.clone(), quat: home.q.clone(), scale: 1, instanced: true });
    };

    const col = new THREE.Color();
    for (const [type, { looks, colors }] of Object.entries(M.smallThings())) {
      const list = packed[type];
      const meshes = looks.map(([geo, material], k) => new THREE.InstancedMesh(geo, material, Math.ceil((list.length - k) / looks.length)));
      const push = meshes.map((mesh) => instanced(mesh));
      list.forEach((a, i) => {
        const k = i % looks.length, slot = Math.floor(i / looks.length);
        push[k](i, { p: V(a[0], a[1], a[2]), q: new THREE.Quaternion(a[3], a[4], a[5], a[6]) }, type, slot);
        if (colors) meshes[k].setColorAt(slot, col.set(colors[i % colors.length]));
      });
    }

    // Envelopes stand on edge like filed cards.
    const cell = CELLS.mail;
    const envMesh = M.envelopeMesh(COUNTS.envelope);
    const pushEnv = instanced(envMesh);
    const tints = T.envelopes.map((c) => new THREE.Color(c));
    for (let i = 0; i < COUNTS.envelope; i++) {
      const lean = 0.1 + ((i * 7) % 5) * 0.012;
      pushEnv(i, {
        p: V(cell.x0 + 0.14 + i * 0.0285, 0.49 + ((i * 13) % 7) * 0.008, (cell.z0 + cell.z1) / 2 + (((i * 29) % 11) - 5) * 0.022),
        q: E(0, Math.PI / 2, 0).multiply(E(-lean, 0, 0)),
      }, 'envelope');
      envMesh.setColorAt(i, tints[Math.floor(i / 24) % 3]);
    }
    for (let i = 0; i < COUNTS.page; i++) {
      const mesh = M.pageMesh(i + 1);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.addItem('page', mesh, V(cell.x0 + 2.26 + i * 0.026, 0.55, (cell.z0 + cell.z1) / 2), E(0, Math.PI / 2, 0).multiply(E(-0.1, 0, 0)), i);
    }

    const pc = CELLS.phone;
    const phone = M.buildPhone();
    this.scene.add(phone);
    this.addItem('phone', phone, V((pc.x0 + pc.x1) / 2, 0.79, (pc.z0 + pc.z1) / 2), E(-Math.PI / 2, 0, 0), 0);

    const bc = CELLS.bag;
    const bag = M.buildBag(bump);
    this.scene.add(bag);
    const bagHome = { p: V((bc.x0 + bc.x1) / 2, 0.62, (bc.z0 + bc.z1) / 2 + 0.06), q: E(-Math.PI / 2, 0, 0) };
    this.bagItem = this.addItem('bag', bag, bagHome.p, bagHome.q, 0);
    const gro = M.buildGroceries();
    // Positions inside the bag, in the bag's own space.
    this.inBag = {
      carton: { p: V(-0.42, -0.26, 0), up: 1.75, x: -0.98 },
      can: { p: V(0.42, -0.45, 0.12), up: 1.5, x: 0.55 },
      tomato: { p: V(0.05, -0.55, 0.1), up: 2.1, x: -0.14 },
      packet: { p: V(0.36, 0.2, -0.24), up: 2.3, x: 1.0 },
    };
    for (const k of Object.keys(gro)) {
      this.scene.add(gro[k]);
      const home = this.inBag[k].p.clone().applyQuaternion(bagHome.q).add(bagHome.p);
      this.addItem(k, gro[k], home, bagHome.q.clone(), 0);
    }
  }

  addItem(type, mesh, p, q, i) {
    const it = { type, i, mesh, home: { p, q }, pos: p.clone(), quat: q.clone(), scale: 1, instanced: false };
    this.items.push(it);
    return it;
  }

  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight;
    this.w = w;
    this.h = h;
    this.tall = matchMedia('(max-aspect-ratio: 9/10)').matches; // same query as styles.css
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.tall ? 1.75 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.placeFloats();
  }

  // Turn the screen positions above into places in the scene.
  placeFloats() {
    for (const it of this.items) it.float = null;
    const { x, y } = this.pointer;
    this.pointer.x = this.pointer.y = 0;
    this.setCamera('hero', 'hero', 0);
    Object.assign(this.pointer, { x, y });
    const cam = this.camera;
    const far = cam.position.distanceTo(_v.set(0, 0.7, 0));
    FLOATS[this.tall ? 'tall' : 'wide'].forEach(([type, i, sx, sy, share, tilt, turn], n) => {
      const it = this.items.find((o) => o.type === type && o.i === i);
      const p = V(sx, sy, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(far * share).add(cam.position);
      // Discs lie flat, so stand them up to face the camera.
      const q = cam.quaternion.clone().multiply(E(FLAT.has(type) ? tilt : Math.PI / 2 + tilt, turn, 0));
      it.float = { p, q, sx, sy, n, wait: (n % 5) * 0.08, push: { x: 0, y: 0 } };
    });
    this.camRight = V(1, 0, 0).applyQuaternion(cam.quaternion);
    this.camUp = V(0, 1, 0).applyQuaternion(cam.quaternion);
  }

  // Floating things drift away from the mouse. at = { x, y } in screen halves, or null.
  pushFloats(at, dt) {
    const k = 1 - Math.exp(-dt * 6);
    for (const it of this.items) {
      const f = it.float;
      if (!f) continue;
      let tx = 0, ty = 0;
      if (at) {
        const dx = (f.sx - at.x) * this.camera.aspect, dy = f.sy - at.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const s = Math.max(0, 1 - d / 0.62) * 1.5;
        tx = (dx / d) * s;
        ty = (dy / d) * s;
      }
      f.push.x += (tx - f.push.x) * k;
      f.push.y += (ty - f.push.y) * k;
    }
  }

  // Where scroll wants an item. s = { mail, pages, cut, bag, unpack, phone, spin } each 0..1
  scrollPose(it, s, out) {
    const { p, q } = it.home;
    out.pos.copy(p);
    out.quat.copy(q);
    out.scale = 1;
    const ease = (a, b, v) => smoothstep(v, a, b);

    if (it.type === 'envelope') {
      const cols = 7, rows = 70 / cols, size = 0.86;
      const c = it.i % cols, r = Math.floor(it.i / cols);
      const d = (it.i / 70) * 0.55;
      const inn = ease(d, d + 0.45, s.mail);
      const back = ease(((69 - it.i) / 70) * 0.5, ((69 - it.i) / 70) * 0.5 + 0.5, s.mailBack);
      const k = inn * (1 - back);
      if (k > 0) {
        const u = c - (cols - 1) / 2, v = (rows - 1) / 2 - r;
        const gx = u * 1.18, gy = 6.05 + v * 0.8, gz = -1.4 + u * u * 0.07;
        const lift = Math.sin(k * Math.PI) * 1.4;
        out.pos.set(lerp(p.x, gx, ease(0.2, 1, k)), lerp(p.y, gy, ease(0, 0.8, k)) + lift * 0.4, lerp(p.z, gz, ease(0.25, 1, k)) + lift);
        out.quat.slerp(_q.setFromEuler(_e.set(Math.sin(it.i * 2.1) * 0.05, -u * 0.075, Math.sin(it.i * 5.3) * 0.035)), ease(0.1, 0.9, k));
        out.scale = lerp(1, size, k);
      }
    } else if (it.type === 'page') {
      const d = (it.i / 14) * 0.45;
      const k = ease(d, d + 0.55, s.pages) * (1 - ease(0, 1, s.pagesBack));
      if (k > 0) {
        const cols = 4;
        const c = it.i % cols, r = Math.floor(it.i / cols), rows = Math.ceil(14 / cols);
        const cut = ease(0, 1, s.cut);
        let gx = (c - (cols - 1) / 2) * 1.52, gy = 4.3 + ((rows - 1) / 2 - r) * 0.92, gz = 0, sc = 0.86;
        let rz = Math.sin(it.i * 3.7) * 0.03;
        if (it.i < 4) {
          const fx = ((it.i % 2) - 0.5) * 2.75, fy = 4.3 + (0.5 - Math.floor(it.i / 2)) * 1.62;
          gx = lerp(gx, fx, cut);
          gy = lerp(gy, fy, cut);
          gz = lerp(0, 1.1, cut);
          sc = lerp(sc, 1.5, cut);
          rz *= 1 - cut;
        } else {
          // The other ten are dropped back into the box.
          const f = ease(((it.i - 4) / 10) * 0.4, ((it.i - 4) / 10) * 0.4 + 0.6, s.cut);
          gx = lerp(gx, p.x, f * f);
          gy = lerp(gy, p.y, f * f);
          gz = lerp(gz + Math.sin(f * Math.PI) * -1.2, p.z, f);
          rz += f * (it.i % 2 ? 1 : -1) * 0.5 * (1 - f);
        }
        _v.set(gx, gy, gz);
        out.pos.lerp(_v, k);
        out.pos.z += Math.sin(k * Math.PI) * 1.2;
        const flat = it.i >= 4 ? k * (1 - ease(0.6, 1, s.cut)) : k;
        out.quat.slerp(_q.setFromEuler(_e.set(0, 0, rz)), flat);
        out.scale = lerp(1, sc, k);
      }
    } else if (it.type === 'phone') {
      const k = ease(0, 1, s.phone);
      if (k > 0) {
        _v.set(0.45, 3.3, 0.9);
        out.pos.lerp(_v, k);
        _q.setFromEuler(_e.set(-0.08, -0.55 + s.spin * Math.PI * 2, 0.12));
        out.quat.slerp(_q, k);
        out.scale = 1 + k * 0.45;
      }
    } else if (it.type === 'bag' || this.inBag[it.type]) {
      const k = ease(0, 1, s.bag);
      if (k > 0) {
        const bh = this.bagItem.home;
        const bp = _v.copy(bh.p).lerp(_v2.set(2.1, 2.35, -0.6), k);
        bp.z += Math.sin(k * Math.PI) * 0.5;
        const bq = _q.copy(bh.q).slerp(_q2.setFromEuler(_e.set(0.02, 0.28, 0)), k);
        if (it.type === 'bag') {
          out.pos.copy(bp);
          out.quat.copy(bq);
        } else {
          const g = this.inBag[it.type];
          const order = { tomato: 0, carton: 1, packet: 2, can: 3 }[it.type] * 0.14;
          const u = ease(order, order + 0.55, s.unpack);
          _v3.copy(g.p);
          _v3.y = lerp(g.p.y, g.up, ease(0, 0.75, u));
          _v3.x = lerp(g.p.x, g.x, ease(0.4, 1, u));
          _v3.z += ease(0.5, 1, u) * 0.12;
          out.pos.copy(_v3.applyQuaternion(bq).add(bp));
          out.quat.copy(bq).multiply(_q2.setFromEuler(_e.set(0, u * (it.type === 'can' ? -0.6 : 0.7), Math.sin(order * 40) * 0.16 * u)));
        }
      }
    }
    const f = it.float;
    if (f && s.float > 0) {
      const k = ease(f.wait, f.wait + 0.68, s.float);
      if (k > 0) {
        const t = this.time * 0.8 + f.n * 1.7;
        _v.copy(f.p).addScaledVector(this.camUp, Math.sin(t) * 0.13 + f.push.y).addScaledVector(this.camRight, Math.cos(t * 0.7) * 0.07 + f.push.x);
        out.pos.lerp(_v, k);
        out.pos.y += Math.sin(k * Math.PI) * 1.1;
        _q.copy(f.q).multiply(_q2.setFromEuler(_e.set(Math.sin(t * 0.6) * 0.16 - f.push.y * 0.4, Math.sin(t * 0.45) * 0.3 + (1 - k) * 4 + f.push.x * 0.5, Math.cos(t * 0.5) * 0.12)));
        out.quat.slerp(_q, k);
      }
    }
    return out;
  }

  setLid(open) {
    // Up, back, and past the camera.
    const k = clamp(open, 0, 1);
    this.lid.visible = k < 0.995;
    const up = smoothstep(k, 0, 0.5), away = smoothstep(k, 0.22, 1);
    this.lid.position.set(away * 2.6, M.LID_Y + up * 3 + away * 9.5, away * 7);
    this.lid.rotation.set(up * -0.18 + away * 0.75, away * 0.35, away * -0.4);
  }

  setCamera(from, to, k) {
    const set = SHOTS[this.tall ? 'tall' : 'wide'];
    const a = set[from], b = set[to];
    const m = (x, y) => lerp(x, y, k);
    const cam = this.camera;
    // Narrower desktop windows need a longer lens distance.
    const back = this.tall ? 1 : Math.max(1, 1.62 / cam.aspect);
    _v.set(m(a.t[0], b.t[0]), m(a.t[1], b.t[1]), m(a.t[2], b.t[2]));
    cam.position.set(m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])).sub(_v).multiplyScalar(back).add(_v);
    if (!this.reduced) {
      cam.position.x += this.pointer.x * 0.55;
      cam.position.y -= this.pointer.y * 0.3;
    }
    cam.fov = m(a.fov, b.fov);
    cam.lookAt(_v);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] -= m(a.shift[0], b.shift[0]);
    cam.projectionMatrix.elements[9] -= m(a.shift[1], b.shift[1]);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }

  writeItems() {
    const dirty = new Set();
    for (const it of this.items) {
      if (it.instanced) {
        _m.compose(it.pos, it.quat, _s.setScalar(it.scale));
        it.mesh.setMatrixAt(it.slot, _m);
        dirty.add(it.mesh);
      } else {
        it.mesh.position.copy(it.pos);
        it.mesh.quaternion.copy(it.quat);
        it.mesh.scale.setScalar(it.scale);
      }
    }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = V(0, 0, 0), _v2 = V(0, 0, 0), _v3 = V(0, 0, 0), _s = V(ONE, ONE, ONE), _m = new THREE.Matrix4();
export { BOX };
