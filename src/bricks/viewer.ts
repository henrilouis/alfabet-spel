// Draws the brick models in 3D with three.js. One canvas is shared by the small
// panel during a round and the big finale after it, because iPads allow only a
// few 3D canvases at a time.
import {
  BackSide,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS } from '../rules/models.ts';
import type { Axis, ModelDef, PartSpec, Range, Shape } from '../rules/models.ts';
import { pick } from '../rules/random.ts';

type Place = [x: number, y: number, z?: number]; // in the drawing in models.ts

interface Cube {
  x: number;
  y: number;
  z: number;
  color: string;
}

interface Cubes {
  name: string;
  side: number;
  cubes: Map<string, Cube>;
}

// One box, stud or wheel of a brick, and where it is among its copies.
type Form = [kind: 'box', w: number, h: number, d: number] | [kind: 'stud'] | [kind: 'wheel', r: number];
interface Piece {
  shape: Form;
  at: Vector3;
  color: string;
}
interface Placed extends Piece {
  index: number;
  solid: InstancedMesh;
  ghost: InstancedMesh;
}

interface BrickPlan<T> {
  x: number;
  y: number;
  items: T[];
}
export type Brick = BrickPlan<Placed>;

interface ModelPart {
  name: string;
  side: number;
  group: Group;
  pivot: Vector3;
  home: Vector3;
  rest: Partial<Record<Axis, number>>;
}

interface Flight {
  reach: number; // how far it flies, in brick units
  fall?: number; // how far it drops
  life?: number;
  size?: number;
  color: string;
}

export interface Spray extends Omit<Flight, 'color'> {
  from: Place;
  angle?: number;
  spread: number;
  part?: string;
  colors: string;
  count?: number;
}

const GAP = 0.06; // between two bricks
const LINE = 0.07; // thickness of the black outline
const STUD = 0.2; // height of a stud
const PITCH = 0.32; // looking down on the model a little
const FOV = 24;

export const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

const range = (v: Range): number[] => {
  const [a, b] = typeof v === 'number' ? [v, v] : v;
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
};
const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

// ---------- from shapes to bricks ----------

// The cubes of one shape, before it is mirrored.
function cubesOf(s: Shape): Cube[] {
  if ('rows' in s) {
    const [ax, ay] = s.at ?? [0, 0];
    return s.rows.flatMap((row, y) =>
      [...row].flatMap((color, x) =>
        color === '.' ? [] : range(s.z).map((z) => ({ x: x + ax, y: y + ay, z, color })),
      ),
    );
  }
  if ('disc' in s) {
    const across = range([-Math.floor(s.r), Math.floor(s.r)]);
    const slice = across.flatMap((x) => across.map((z) => ({ x, z }))).filter(({ x, z }) => Math.hypot(x, z) <= s.r);
    return range(s.y).flatMap((y) => slice.map(({ x, z }) => ({ x: s.x + x, y, z, color: s.disc })));
  }
  const column = range(s.y).flatMap((y) => range(s.z).map((z) => ({ y, z, color: s.box })));
  return range(s.x).flatMap((x) => column.map((c) => ({ x, ...c })));
}

// Fill in the cubes of a model, separately for every moving part.
function toCubes(shapes: Shape[]): Cubes[] {
  const parts = new Map<string, Cubes>();
  const both = shapes.flatMap((s) => (s.mirror ? [1, -1] : [1]).map((side) => ({ s, side })));
  for (const { s, side } of both) {
    const id = s.part ? `${s.part}${side}` : '';
    const part = parts.get(id) ?? { name: s.part ?? '', side, cubes: new Map<string, Cube>() };
    parts.set(id, part);
    for (const cube of cubesOf(s)) {
      const z = cube.z * side;
      const at = key(cube.x, cube.y, z);
      if (cube.color === '.') part.cubes.delete(at);
      else part.cubes.set(at, { ...cube, z });
    }
  }
  return [...parts.values()];
}

const NEIGHBOURS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

// Join cubes of one colour into bricks of at most 4 by 2, staggered like real
// brickwork. Bricks you can never see are left out.
function toBricks(cubes: Map<string, Cube>) {
  const used = new Set<string>();
  const bricks: (Cube & { w: number; d: number; studs: [x: number, z: number][] })[] = [];
  const list = [...cubes.values()].sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
  for (const c of list) {
    if (used.has(key(c.x, c.y, c.z))) continue;
    const free = (x: number, z: number) => cubes.get(key(x, c.y, z))?.color === c.color && !used.has(key(x, c.y, z));
    const startsRun = cubes.get(key(c.x - 1, c.y, c.z))?.color !== c.color;
    const longest = c.y % 2 && startsRun ? 2 : 4;
    let w = 1;
    while (w < longest && free(c.x + w, c.z)) w++;
    const d = range([c.x, c.x + w - 1]).every((x) => free(x, c.z + 1)) ? 2 : 1;
    const spots = range([c.x, c.x + w - 1]).flatMap((x) =>
      range([c.z, c.z + d - 1]).map((z): [x: number, z: number] => [x, z]),
    );
    for (const [x, z] of spots) used.add(key(x, c.y, z));
    const visible = spots.some(([x, z]) =>
      NEIGHBOURS.some(([dx, dy, dz]) => !cubes.has(key(x + dx, c.y + dy, z + dz))),
    );
    const studs = spots.filter(([x, z]) => !cubes.has(key(x, c.y - 1, z)));
    if (visible) bricks.push({ ...c, w, d, studs });
  }
  return bricks;
}

// ---------- geometry and materials, shared by all models ----------

interface Geometry {
  solid: BufferGeometry;
  outline: BufferGeometry;
}

const geometries = new Map<string, Geometry>();
// Returns the shape and a slightly
// bigger one: its black inside, seen around the edges, is the outline.
function geometry(form: Form): Geometry {
  const id = form.join();
  const known = geometries.get(id);
  if (known) return known;
  const made = makeGeometry(form);
  geometries.set(id, made);
  return made;
}

function makeGeometry(form: Form): Geometry {
  const grow = 2 * LINE;
  if (form[0] === 'box') {
    const [w, h, d] = [form[1] - GAP, form[2] - GAP, form[3] - GAP];
    return {
      solid: new RoundedBoxGeometry(w, h, d, 2, 0.07),
      outline: new BoxGeometry(w + grow, h + grow, d + grow),
    };
  }
  if (form[0] === 'stud') {
    return {
      solid: new CylinderGeometry(0.3, 0.3, STUD, 18),
      outline: new CylinderGeometry(0.3 + LINE, 0.3 + LINE, STUD + grow, 18),
    };
  }
  const r = form[1];
  return {
    solid: new CylinderGeometry(r, r, 1, 28).rotateX(Math.PI / 2),
    outline: new CylinderGeometry(r + LINE, r + LINE, 1 + grow, 28).rotateX(Math.PI / 2),
  };
}

const solidMaterial = new MeshStandardMaterial({ roughness: 0.42 });
const outlineMaterial = new MeshBasicMaterial({ color: '#111111', side: BackSide });
const ghostMaterial = new MeshStandardMaterial({ color: '#d9d2c4', roughness: 1 });

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const UPRIGHT = new Quaternion();

// Many copies of one shape, each with its own place and colour.
function copies(shape: Geometry, count: number, material: Material): InstancedMesh {
  const mesh = new InstancedMesh(shape.solid, material, count);
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, HIDDEN);
  return mesh;
}

function outlined(shape: Geometry, count: number) {
  const solid = copies(shape, count, solidMaterial);
  solid.castShadow = true;
  solid.receiveShadow = true;
  const outline = new InstancedMesh(shape.outline, outlineMaterial, count);
  outline.frustumCulled = false;
  outline.instanceMatrix = solid.instanceMatrix;
  return { solid, outline };
}

// ---------- a model ----------

export class Model {
  readonly def: ModelDef;
  readonly root = new Group();
  readonly base = new Group(); // the scene, which stays put
  readonly group = new Group(); // the model itself, which moves in the finale
  readonly parts: ModelPart[] = [];
  readonly bricks: Brick[] = [];
  readonly meshes: InstancedMesh[] = [];
  readonly center: number; // the model turns around its own middle
  readonly floor: number;
  readonly height: number;
  readonly radius: number;
  readonly edge: number; // where the scene ends to the left and right, for driving off it

  constructor(def: ModelDef) {
    this.def = def;
    this.root.add(this.base, this.group);
    const parts = toCubes(def.shapes);
    const scene = new Map(toCubes(def.scene).flatMap((p) => [...p.cubes]));

    const cubes = parts.flatMap((p) => [...p.cubes.values()]);
    const all = [...cubes, ...scene.values()];
    const x = cubes.map((c) => c.x);
    this.center = (Math.min(...x) + Math.max(...x) + 1) / 2;
    this.floor = Math.max(...all.map((c) => c.y)) + 1;
    this.height = this.floor - Math.min(...all.map((c) => c.y));
    const aside = (c: Cube) => Math.abs(c.x + 0.5 - this.center);
    this.radius = Math.max(...all.map((c) => Math.hypot(aside(c) + 0.5, Math.abs(c.z) + 0.5)));
    this.edge = Math.max(...[...scene.values()].map(aside));

    const toItems = (from: Map<string, Cube>) =>
      toBricks(from).map((b) => ({ y: b.y, x: b.x, items: this.brickItems(b) }));
    this.addPart('scene', 1, null, toItems(scene), this.base);
    for (const p of parts) this.addPart(p.name, p.side, def.parts?.[p.name] ?? null, toItems(p.cubes));
    for (const w of def.wheels ?? []) {
      for (const side of [1, -1]) {
        this.addPart('wheel', side, { pivot: [w.x, w.y, w.z] }, [
          {
            x: w.x,
            y: w.y,
            items: [
              { shape: ['wheel', w.r], at: this.point([w.x, w.y, w.z * side]), color: 'K' },
              { shape: ['box', w.r * 0.85, w.r * 0.85, 1.25], at: this.point([w.x, w.y, w.z * side]), color: 'S' },
            ],
          },
        ]);
      }
    }
    // Build from the bottom up.
    this.bricks.sort((a, b) => b.y - a.y || a.x - b.x);
    this.rest();
  }

  // A point of the drawing (x, y down, z) in the 3D model.
  point([x, y, z = 0]: Place): Vector3 {
    return new Vector3(x - this.center, this.floor - y, z);
  }

  private brickItems({ x, y, z, w, d, color, studs }: ReturnType<typeof toBricks>[number]): Piece[] {
    return [
      { shape: ['box', w, 1, d], at: this.point([x + w / 2, y + 0.5, z + (d - 1) / 2]), color },
      ...studs.map(([sx, sz]): Piece => ({
        shape: ['stud'],
        at: this.point([sx + 0.5, y - STUD / 2 + GAP / 2, sz]),
        color,
      })),
    ];
  }

  private addPart(name: string, side: number, spec: PartSpec | null, bricks: BrickPlan<Piece>[], into = this.group) {
    const group = new Group();
    const pivot = new Vector3();
    if (spec) {
      const [x, y, z = 0] = spec.pivot;
      pivot.copy(this.point([x, y, z * side]));
    }
    const parent = this.parts.find((p) => p.name === spec?.on);
    group.position.copy(pivot).sub(parent?.pivot ?? new Vector3());
    (parent?.group ?? into).add(group);
    this.parts.push({ name, side, group, pivot, home: group.position.clone(), rest: spec?.rest ?? {} });

    // All pieces with the same shape are copies of one mesh.
    const placed = new Map<Piece, Placed>();
    const pieces = bricks.flatMap((b) => b.items);
    const shapes = new Map(pieces.map((p) => [p.shape.join(), p.shape]));
    for (const [id, shape] of shapes) {
      const same = pieces.filter((p) => p.shape.join() === id);
      const geo = geometry(shape);
      const { solid, outline } = outlined(geo, same.length);
      const ghost = copies(geo, same.length, ghostMaterial);
      group.add(solid, outline, ghost);
      this.meshes.push(solid, outline, ghost);
      same.forEach((piece, index) => {
        placed.set(piece, { ...piece, at: piece.at.sub(pivot), index, solid, ghost });
        solid.setColorAt(index, new Color(COLORS[piece.color]));
      });
    }
    this.bricks.push(...bricks.map((b) => ({ ...b, items: b.items.map((p) => placed.get(p)!) })));
  }

  // Put a brick in its place, `drop` units above it, or only show where it will go.
  setBrick(brick: Brick, { ghost = false, drop = 0 } = {}) {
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
      for (const axis of Object.keys(p.rest) as Axis[]) this.turnPart(p, axis, 0);
    }
  }

  private turnPart(p: ModelPart, axis: Axis, angle: number) {
    // The part on the other side is a mirror image.
    p.group.rotation[axis] = ((p.rest[axis] ?? 0) + angle) * (axis === 'z' ? 1 : p.side);
  }

  turn(name: string, axis: Axis, angle: number) {
    this.parts.filter((p) => p.name === name).forEach((p) => this.turnPart(p, axis, angle));
  }

  // Let bricks of these colours light up.
  light(colors: string, on: boolean) {
    for (const item of this.bricks.flatMap((b) => b.items)) {
      if (!colors.includes(item.color)) continue;
      item.solid.setColorAt(item.index, new Color(on ? '#fff3b0' : COLORS[item.color]));
      item.solid.instanceColor!.needsUpdate = true;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.meshes.forEach((m) => m.dispose());
  }
}

// ---------- loose bricks: fire, water, steam, confetti ----------

const MAX_LOOSE = 260;

interface Loose {
  from: Vector3;
  path: Vector3;
  color: Color;
  fall: number;
  life: number;
  size: number;
  age: number;
  axis: Vector3;
  spin: number;
}

class LooseBricks {
  private readonly solid: InstancedMesh;
  private readonly outline: InstancedMesh;
  private list: Loose[] = [];

  constructor(parent: Group) {
    const { solid, outline } = outlined(geometry(['box', 0.8, 0.5, 0.5]), MAX_LOOSE);
    this.solid = solid;
    this.outline = outline;
    this.solid.receiveShadow = false;
    this.solid.setColorAt(0, new Color());
    parent.add(this.solid, this.outline);
    this.clear();
  }

  add(from: Vector3, direction: Vector3, { reach, fall = 0, life = 0.95, size = 1, color }: Flight) {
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

  update(dt: number) {
    const m = new Matrix4();
    const q = new Quaternion();
    this.list.forEach((p) => {
      p.age += dt;
    });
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
    this.solid.instanceColor!.needsUpdate = true;
  }

  clear() {
    this.list = [];
    this.solid.count = 0;
    this.outline.count = 0;
  }
}

// ---------- the canvas ----------

interface Showing {
  host: HTMLElement;
  model: Model;
  full: boolean;
  update: (dt: number) => boolean;
}

export class Viewer {
  readonly table = new Group(); // turns the model in front of the camera
  pitch = PITCH;
  private readonly renderer = new WebGLRenderer({ alpha: true, antialias: true });
  private readonly canvas: HTMLCanvasElement;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 400);
  private readonly sun = new DirectionalLight('#ffffff', 2.5);
  private readonly ground: Mesh;
  private readonly loose: LooseBricks;
  private showing: Showing | null = null;
  private running = false;
  private last: number | null = null;
  private size = '';
  private unitsPerPixel = 1;
  private box = new DOMRect();

  constructor() {
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'build-canvas';
    this.canvas.addEventListener('webglcontextrestored', () => this.wake());

    this.scene.add(this.table);

    this.scene.add(new HemisphereLight('#ffffff', '#e4d8f4', 2.5));
    this.sun.position.set(-13, 27, 26);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun);

    this.ground = new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.28 }));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.loose = new LooseBricks(this.table);
  }

  // Show a model in `host`. With `full`, the canvas covers the whole screen, so
  // the model can fly out of the host; the host still says where it stands.
  // `update(dt)` runs before every frame and returns false when nothing moves.
  show(showing: Showing) {
    const { host, model, full } = showing;
    if (this.showing && this.showing.model !== model) this.showing.model.dispose();
    this.showing = showing;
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

  private readonly tick = (now: number) => {
    if (!this.canvas.isConnected || !this.showing) {
      this.running = false;
      return;
    }
    // Never skip ahead after a hiccup, so no part of the show is missed.
    const dt = this.last === null ? 0 : Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.frame(this.showing);
    const busy = this.showing.update(dt);
    this.loose.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (busy) requestAnimationFrame(this.tick);
    else this.running = false;
  };

  // Aim the camera so the model fits the host, whichever way it is turned.
  private frame({ host, model, full }: Showing) {
    const { camera } = this;
    const box = host.getBoundingClientRect();
    // The panel is scaled up for a moment when bricks land; its own size stays the same.
    const w = full ? box.width : host.clientWidth;
    const h = full ? box.height : host.clientHeight;
    const width = full ? window.innerWidth : w;
    const height = full ? window.innerHeight : h;
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * (full ? 1 : 1.35);
    const size = [width, height, ratio].join();
    if (size !== this.size) {
      this.size = size;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    const tall = model.height * Math.cos(this.pitch) + model.radius * 2 * Math.sin(this.pitch) * 0.75;
    const wide = model.radius * 2;
    const unitsHigh = Math.max(tall, wide / (w / h)) * (full ? 0.86 : 0.92);
    this.unitsPerPixel = unitsHigh / h;
    const distance = unitsHigh / 2 / Math.tan((FOV * Math.PI) / 360) + model.radius * 0.6;
    // The front of the scene hangs lower in view than the model's own middle.
    const middle = model.height / 2 - model.radius * Math.sin(this.pitch) * 0.4;
    camera.position.set(0, middle + Math.sin(this.pitch) * distance, Math.cos(this.pitch) * distance);
    camera.lookAt(0, middle, 0);
    camera.aspect = w / h;
    if (full) camera.setViewOffset(w, h, -box.left, -box.top, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    this.box = box;
  }

  // How far the model has to move to be off the screen, in brick units.
  away(side: 'up' | 'side'): number {
    const { box, showing, unitsPerPixel: u } = this;
    if (!showing) return 0;
    if (side === 'up') return box.bottom * u * 1.15 + showing.model.height;
    return (Math.max(box.left, window.innerWidth - box.right) + box.width) * u * 1.15 + showing.model.radius;
  }

  // Loose bricks out of a point of the model (or of one of its parts).
  spray({ from, angle = 0, spread, reach, part, colors, count = 1, ...rest }: Spray) {
    if (REDUCED_MOTION.matches || !this.showing) return;
    const { table } = this;
    const { model } = this.showing;
    const p = model.parts.find((q) => q.name === part);
    const source = p ? p.group : model.group;
    table.updateMatrixWorld(true);
    const toTable = new Matrix4().copy(table.matrixWorld).invert().multiply(source.matrixWorld);
    const start = model.point(from);
    if (p) start.sub(p.pivot);
    start.applyMatrix4(toTable);
    for (let i = 0; i < count; i++) {
      const a = ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
      const sideways = ((Math.random() - 0.5) * spread * Math.PI) / 180;
      const direction = new Vector3(
        Math.cos(a) * Math.cos(sideways),
        Math.sin(a),
        Math.sin(sideways),
      ).transformDirection(toTable);
      this.loose.add(start.clone(), direction, { ...rest, reach, color: pick([...colors]) });
    }
  }

  // Loose bricks in all directions from a point around the model.
  firework(at: Vector3, { reach = 6, count = 26, colors = 'RYBGMOP' } = {}) {
    if (REDUCED_MOTION.matches) return;
    for (let i = 0; i < count; i++) {
      this.loose.add(at.clone(), new Vector3().randomDirection(), {
        reach,
        fall: 4,
        life: 1.2,
        size: 1.3,
        color: pick([...colors]),
      });
    }
  }
}

let shared: Viewer | null | undefined;
// The one viewer, or null where 3D doesn't work.
export function viewer(): Viewer | null {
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
