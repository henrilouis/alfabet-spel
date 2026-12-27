// Draws the brick models in 3D with three.js. One canvas is shared by the small
// panel during a round and the big finale after it, because iPads allow only a
// few 3D canvases at a time.
import {
  BackSide, BoxGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Quaternion, RoundedBoxGeometry, Scene, ShadowMaterial,
  Vector3, WebGLRenderer,
} from './vendor/three.js';
import { COLORS } from './models.js';

const GAP = 0.06; // between two bricks
const LINE = 0.07; // thickness of the black outline
const STUD = 0.2; // height of a stud
const PITCH = 0.32; // looking down on the model a little
const FOV = 24;

export const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

const range = (v) => {
  const [a, b] = Array.isArray(v) ? v : [v, v];
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
};
const key = (x, y, z) => `${x},${y},${z}`;

// ---------- from shapes to bricks ----------

// Fill in the cubes of a model, separately for every moving part.
function toCubes(shapes) {
  const parts = new Map(); // part id -> { name, side, cubes }
  const put = (name, side, x, y, z, color) => {
    const id = name ? `${name}${side}` : '';
    if (!parts.has(id)) parts.set(id, { name, side, cubes: new Map() });
    const { cubes } = parts.get(id);
    if (color === '.') cubes.delete(key(x, y, z));
    else cubes.set(key(x, y, z), { x, y, z, color });
  };
  for (const s of shapes) {
    for (const side of s.mirror ? [1, -1] : [1]) {
      if (s.rows) {
        const [ax, ay] = s.at || [0, 0];
        s.rows.forEach((row, y) => [...row].forEach((c, x) => {
          if (c !== '.') range(s.z).forEach((z) => put(s.part, side, x + ax, y + ay, z * side, c));
        }));
      } else if (s.disc) {
        const n = Math.floor(s.r);
        for (const y of range(s.y)) {
          for (const x of range([-n, n])) {
            for (const z of range([-n, n])) if (Math.hypot(x, z) <= s.r) put(s.part, side, s.x + x, y, z, s.disc);
          }
        }
      } else {
        for (const x of range(s.x)) for (const y of range(s.y)) for (const z of range(s.z)) put(s.part, side, x, y, z * side, s.box);
      }
    }
  }
  return parts;
}

// Join cubes of one colour into bricks of at most 4 by 2, staggered like real
// brickwork. Bricks you can never see are left out.
function toBricks(cubes) {
  const used = new Set();
  const bricks = [];
  const list = [...cubes.values()].sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
  for (const c of list) {
    if (used.has(key(c.x, c.y, c.z))) continue;
    const free = (x, z) => cubes.get(key(x, c.y, z))?.color === c.color && !used.has(key(x, c.y, z));
    const startsRun = cubes.get(key(c.x - 1, c.y, c.z))?.color !== c.color;
    const longest = c.y % 2 && startsRun ? 2 : 4;
    let w = 1;
    while (w < longest && free(c.x + w, c.z)) w++;
    const d = range([c.x, c.x + w - 1]).every((x) => free(x, c.z + 1)) ? 2 : 1;
    const b = { x: c.x, y: c.y, z: c.z, w, d, color: c.color, studs: [] };
    let visible = false;
    for (const x of range([c.x, c.x + w - 1])) {
      for (const z of range([c.z, c.z + d - 1])) {
        used.add(key(x, c.y, z));
        if (!cubes.has(key(x, c.y - 1, z))) b.studs.push([x, z]);
        visible ||= [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
          .some(([dx, dy, dz]) => !cubes.has(key(x + dx, c.y + dy, z + dz)));
      }
    }
    if (visible) bricks.push(b);
  }
  return bricks;
}

// ---------- geometry and materials, shared by all models ----------

const geometries = new Map();
// kind: 'box' (w, h, d), 'stud' or 'wheel' (r). Returns the shape and a slightly
// bigger one: its black inside, seen around the edges, is the outline.
function geometry(kind, ...size) {
  const id = [kind, ...size].join();
  if (!geometries.has(id)) {
    const grow = 2 * LINE;
    let solid;
    let outline;
    if (kind === 'box') {
      const [w, h, d] = size.map((n) => n - GAP);
      solid = new RoundedBoxGeometry(w, h, d, 2, 0.07);
      outline = new BoxGeometry(w + grow, h + grow, d + grow);
    } else if (kind === 'stud') {
      solid = new CylinderGeometry(0.3, 0.3, STUD, 18);
      outline = new CylinderGeometry(0.3 + LINE, 0.3 + LINE, STUD + grow, 18);
    } else {
      const [r] = size;
      solid = new CylinderGeometry(r, r, 1, 28).rotateX(Math.PI / 2);
      outline = new CylinderGeometry(r + LINE, r + LINE, 1 + grow, 28).rotateX(Math.PI / 2);
    }
    geometries.set(id, { solid, outline });
  }
  return geometries.get(id);
}

const solidMaterial = new MeshStandardMaterial({ roughness: 0.42 });
const outlineMaterial = new MeshBasicMaterial({ color: '#111111', side: BackSide });
const ghostMaterial = new MeshStandardMaterial({ color: '#d9d2c4', roughness: 1 });

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const UPRIGHT = new Quaternion();

// Many copies of one shape, each with its own place and colour.
function instances(shape, count, { ghost = false } = {}) {
  const solid = new InstancedMesh(shape.solid, ghost ? ghostMaterial : solidMaterial, count);
  solid.frustumCulled = false;
  solid.castShadow = !ghost;
  solid.receiveShadow = !ghost;
  for (let i = 0; i < count; i++) solid.setMatrixAt(i, HIDDEN);
  if (ghost) return [solid];
  const outline = new InstancedMesh(shape.outline, outlineMaterial, count);
  outline.frustumCulled = false;
  outline.instanceMatrix = solid.instanceMatrix;
  return [solid, outline];
}

// ---------- a model ----------

export class Model {
  constructor(def) {
    this.def = def;
    this.root = new Group();
    this.base = new Group(); // the scene, which stays put
    this.group = new Group(); // the model itself, which moves in the finale
    this.root.add(this.base, this.group);
    this.parts = [];
    this.bricks = [];
    this.meshes = [];
    const parts = [...toCubes(def.shapes).values()];
    const [scene] = toCubes(def.scene).values();
    this.measure(parts.flatMap((p) => [...p.cubes.values()]), [...scene.cubes.values()]);

    const toItems = (cubes) => toBricks(cubes).map((b) => ({ y: b.y, x: b.x, items: this.brickItems(b) }));
    this.addPart('scene', 1, null, toItems(scene.cubes), this.base);
    for (const { name, side, cubes } of parts) this.addPart(name, side, def.parts?.[name], toItems(cubes));
    for (const w of def.wheels || []) {
      for (const side of [1, -1]) {
        this.addPart('wheel', side, { pivot: [w.x, w.y, w.z] }, [{
          x: w.x,
          y: w.y,
          items: [
            { shape: ['wheel', w.r], at: this.point([w.x, w.y, w.z * side]), color: 'K' },
            { shape: ['box', w.r * 0.85, w.r * 0.85, 1.25], at: this.point([w.x, w.y, w.z * side]), color: 'S' },
          ],
        }]);
      }
    }
    // Build from the bottom up.
    this.bricks.sort((a, b) => b.y - a.y || a.x - b.x);
    this.rest();
  }

  measure(cubes, scene) {
    const all = [...cubes, ...scene];
    const x = cubes.map((c) => c.x);
    this.center = (Math.min(...x) + Math.max(...x) + 1) / 2; // the model turns around its own middle
    this.floor = Math.max(...all.map((c) => c.y)) + 1;
    this.height = this.floor - Math.min(...all.map((c) => c.y));
    this.radius = Math.max(...all.map((c) => Math.hypot(Math.abs(c.x + 0.5 - this.center) + 0.5, Math.abs(c.z) + 0.5)));
    // Where the scene ends to the left and right, for driving off it.
    this.edge = Math.max(...scene.map((c) => Math.abs(c.x + 0.5 - this.center)));
  }

  // A point of the drawing (x, y down, z) in the 3D model.
  point([x, y, z = 0]) {
    return new Vector3(x - this.center, this.floor - y, z);
  }

  brickItems({ x, y, z, w, d, color, studs }) {
    return [
      { shape: ['box', w, 1, d], at: this.point([x + w / 2, y + 0.5, z + (d - 1) / 2]), color },
      ...studs.map(([sx, sz]) => ({ shape: ['stud'], at: this.point([sx + 0.5, y - STUD / 2 + GAP / 2, sz]), color })),
    ];
  }

  addPart(name, side, spec, bricks, into = this.group) {
    const group = new Group();
    const pivot = new Vector3();
    if (spec) {
      const [x, y, z = 0] = spec.pivot;
      pivot.copy(this.point([x, y, z * side]));
    }
    const parent = this.parts.find((p) => spec?.on && p.name === spec.on);
    group.position.copy(pivot).sub(parent?.pivot || new Vector3());
    (parent?.group || into).add(group);
    this.parts.push({ name, side, group, pivot, home: group.position.clone(), rest: spec?.rest || {} });

    // Count every shape first, then hand out the places.
    const sets = new Map();
    for (const item of bricks.flatMap((b) => b.items)) {
      const id = item.shape.join();
      if (!sets.has(id)) sets.set(id, { shape: item.shape, items: [] });
      item.index = sets.get(id).items.push(item) - 1;
      item.at.sub(pivot);
    }
    for (const { shape, items } of sets.values()) {
      const geo = geometry(...shape);
      const meshes = instances(geo, items.length);
      const [ghost] = instances(geo, items.length, { ghost: true });
      group.add(...meshes, ghost);
      this.meshes.push(...meshes, ghost);
      for (const item of items) {
        item.solid = meshes[0];
        item.ghost = ghost;
        item.solid.setColorAt(item.index, new Color(COLORS[item.color]));
      }
    }
    this.bricks.push(...bricks);
  }

  // Put a brick in its place, `drop` units above it, or only show where it will go.
  setBrick(brick, { ghost = false, drop = 0 } = {}) {
    const m = new Matrix4();
    for (const item of brick.items) {
      m.compose(new Vector3(item.at.x, item.at.y + drop, item.at.z), UPRIGHT, new Vector3(1, 1, 1));
      item.solid.setMatrixAt(item.index, ghost ? HIDDEN : m);
      item.ghost.setMatrixAt(item.index, ghost ? m : HIDDEN);
      item.solid.instanceMatrix.needsUpdate = true;
      item.ghost.instanceMatrix.needsUpdate = true;
    }
  }

  // Everything back in its place, as it was built.
  rest() {
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);
    for (const p of this.parts) {
      p.group.position.copy(p.home);
      p.group.rotation.set(0, 0, 0);
      for (const axis of Object.keys(p.rest)) this.turnPart(p, axis, 0);
    }
  }

  turnPart(p, axis, angle) {
    // The part on the other side is a mirror image.
    p.group.rotation[axis] = ((p.rest[axis] || 0) + angle) * (axis === 'z' ? 1 : p.side);
  }

  turn(name, axis, angle) {
    this.parts.filter((p) => p.name === name).forEach((p) => this.turnPart(p, axis, angle));
  }

  // Let bricks of these colours light up.
  light(colors, on) {
    for (const item of this.bricks.flatMap((b) => b.items)) {
      if (!colors.includes(item.color)) continue;
      item.solid.setColorAt(item.index, new Color(on ? '#fff3b0' : COLORS[item.color]));
      item.solid.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.meshes.forEach((m) => m.dispose());
  }
}

// ---------- loose bricks: fire, water, steam, confetti ----------

const MAX_LOOSE = 260;

class LooseBricks {
  constructor(parent) {
    const [solid, outline] = instances(geometry('box', 0.8, 0.5, 0.5), MAX_LOOSE);
    this.solid = solid;
    this.outline = outline;
    this.solid.receiveShadow = false;
    this.solid.setColorAt(0, new Color());
    parent.add(this.solid, this.outline);
    this.list = [];
    this.clear();
  }

  // `reach` is how far it flies and `fall` how far it drops, in brick units.
  add(from, direction, { reach, fall = 0, life = 0.95, size = 1, color }) {
    if (this.list.length >= MAX_LOOSE) return;
    this.list.push({
      from,
      color: new Color(COLORS[color]),
      path: direction.multiplyScalar(reach * (0.7 + Math.random() * 0.5)),
      fall,
      life,
      size,
      age: 0,
      axis: new Vector3().randomDirection(),
      spin: (Math.random() - 0.5) * 14,
    });
  }

  update(dt) {
    const m = new Matrix4();
    const q = new Quaternion();
    this.list.forEach((p) => { p.age += dt; });
    this.list = this.list.filter((p) => p.age < p.life);
    this.list.forEach((p, i) => {
      const u = p.age / p.life;
      const at = p.from.clone().addScaledVector(p.path, 1 - (1 - u) ** 2);
      at.y -= p.fall * u * u;
      const s = p.size * (u < 0.55 ? 0.6 + u : 1.15 * (1 - (u - 0.55) / 0.45));
      m.compose(at, q.setFromAxisAngle(p.axis, p.spin * p.age), new Vector3(s, s, s));
      this.solid.setMatrixAt(i, m);
      this.solid.setColorAt(i, p.color);
    });
    this.solid.count = this.list.length;
    this.outline.count = this.list.length;
    this.solid.instanceMatrix.needsUpdate = true;
    this.solid.instanceColor.needsUpdate = true;
  }

  clear() {
    this.list = [];
    this.solid.count = 0;
    this.outline.count = 0;
  }
}

// ---------- the canvas ----------

class Viewer {
  constructor() {
    this.renderer = new WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'build-canvas';
    this.canvas.addEventListener('webglcontextrestored', () => this.wake());

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(FOV, 1, 1, 400);
    this.table = new Group(); // turns the model in front of the camera
    this.scene.add(this.table);

    this.scene.add(new HemisphereLight('#ffffff', '#e4d8f4', 2.5));
    this.sun = new DirectionalLight('#ffffff', 2.5);
    this.sun.position.set(-13, 27, 26);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun);

    this.ground = new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.28 }));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.loose = new LooseBricks(this.table);
    this.running = false;
    this.tick = this.tick.bind(this);
  }

  // Show a model in `host`. With `full`, the canvas covers the whole screen, so
  // the model can fly out of the host; the host still says where it stands.
  // `update(dt)` runs before every frame and returns false when nothing moves.
  show(host, model, { full = false, update }) {
    if (this.model !== model) this.model?.dispose();
    this.model = model;
    this.host = host;
    this.full = full;
    this.update = update;
    this.loose.clear();
    this.table.add(model.root);
    this.table.rotation.y = model.def.yaw;
    this.pitch = PITCH;
    this.ground.visible = full;
    const s = model.radius * 1.4 + 3;
    Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 90 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.canvas.classList.toggle('full', full);
    host.append(this.canvas);
    this.wake();
  }

  wake() {
    if (this.running) return;
    this.running = true;
    this.last = null;
    requestAnimationFrame(this.tick);
  }

  tick(now) {
    if (!this.canvas.isConnected) { this.running = false; return; }
    // Never skip ahead after a hiccup, so no part of the show is missed.
    const dt = this.last === null ? 0 : Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.frame();
    const busy = this.update(dt);
    this.loose.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (busy === false) this.running = false;
    else requestAnimationFrame(this.tick);
  }

  // Aim the camera so the model fits the host, whichever way it is turned.
  frame() {
    const { model, camera } = this;
    const box = this.host.getBoundingClientRect();
    // The panel is scaled up for a moment when bricks land; its own size stays the same.
    const w = this.full ? box.width : this.host.clientWidth;
    const h = this.full ? box.height : this.host.clientHeight;
    const width = this.full ? window.innerWidth : w;
    const height = this.full ? window.innerHeight : h;
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * (this.full ? 1 : 1.35);
    const size = [width, height, ratio].join();
    if (size !== this.size) {
      this.size = size;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    const tall = model.height * Math.cos(this.pitch) + model.radius * 2 * Math.sin(this.pitch) * 0.75;
    const wide = model.radius * 2;
    this.unitsHigh = Math.max(tall, wide / (w / h)) * (this.full ? 0.86 : 0.92);
    this.unitsPerPixel = this.unitsHigh / h;
    const distance = this.unitsHigh / 2 / Math.tan((FOV * Math.PI) / 360) + model.radius * 0.6;
    // The front of the scene hangs lower in view than the model's own middle.
    const middle = model.height / 2 - model.radius * Math.sin(this.pitch) * 0.4;
    camera.position.set(0, middle + Math.sin(this.pitch) * distance, Math.cos(this.pitch) * distance);
    camera.lookAt(0, middle, 0);
    camera.aspect = w / h;
    if (this.full) camera.setViewOffset(w, h, -box.left, -box.top, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    this.box = box;
  }

  // How far the model has to move to be off the screen, in brick units.
  away(side) {
    const { box, unitsPerPixel: u } = this;
    if (side === 'up') return box.bottom * u * 1.15 + this.model.height;
    return (Math.max(box.left, window.innerWidth - box.right) + box.width) * u * 1.15 + this.model.radius;
  }

  // Loose bricks out of a point of the model (or of one of its parts).
  spray({ from, angle = 0, spread, reach, part, colors, count = 1, ...rest }) {
    if (REDUCED_MOTION.matches) return;
    const { model, table } = this;
    const p = part && model.parts.find((q) => q.name === part);
    const source = p ? p.group : model.group;
    table.updateMatrixWorld(true);
    const toTable = new Matrix4().copy(table.matrixWorld).invert().multiply(source.matrixWorld);
    const start = model.point(from);
    if (p) start.sub(p.pivot);
    start.applyMatrix4(toTable);
    for (let i = 0; i < count; i++) {
      const a = ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
      const sideways = ((Math.random() - 0.5) * spread * Math.PI) / 180;
      const direction = new Vector3(Math.cos(a) * Math.cos(sideways), Math.sin(a), Math.sin(sideways))
        .transformDirection(toTable);
      this.loose.add(start.clone(), direction, { ...rest, reach, color: colors[Math.floor(Math.random() * colors.length)] });
    }
  }

  // Loose bricks in all directions from a point around the model.
  firework(at, { reach = 6, count = 26, colors = 'RYBGMOP' } = {}) {
    if (REDUCED_MOTION.matches) return;
    for (let i = 0; i < count; i++) {
      this.loose.add(at.clone(), new Vector3().randomDirection(), {
        reach, fall: 4, life: 1.2, size: 1.3, color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }
}

let shared;
// The one viewer, or null where 3D doesn't work.
export function viewer() {
  if (shared === undefined) {
    try {
      shared = new Viewer();
    } catch (err) {
      console.warn('No 3D here, so no brick builds', err);
      shared = null;
    }
  }
  return shared;
}
