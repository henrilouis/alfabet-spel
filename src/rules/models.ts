// The things that can be built, in the order they come by.

// First and last, or a single number.
export type Range = number | [first: number, last: number];

interface ShapeBase {
  part?: string;
  mirror?: boolean;
}

export type Shape = ShapeBase &
  (
    | { rows: string[]; z: Range; at?: [x: number, y: number] }
    | { box: string; x: Range; y: Range; z: Range }
    | { disc: string; x: number; y: Range; r: number }
  );

export type Axis = 'x' | 'y' | 'z';

export interface PartSpec {
  pivot: [x: number, y: number, z?: number];
  rest?: Partial<Record<Axis, number>>;
  on?: string; // the part that carries this one
}

export type Finale =
  | 'launch'
  | 'drive'
  | 'dance'
  | 'fireworks'
  | 'fire'
  | 'spray'
  | 'snap'
  | 'steam'
  | 'fly'
  | 'bark'
  | 'sail'
  | 'spin';

export interface ModelDef {
  name: string;
  finale: Finale;
  yaw: number;
  step?: number;
  parts?: Record<string, PartSpec>;
  wheels?: { x: number; y: number; z: number; r: number }[];
  scene: Shape[];
  shapes: Shape[];
}

export const COLORS: Record<string, string> = {
  R: '#ff5c5c',
  Y: '#ffd23f',
  B: '#5cc8ff',
  G: '#7ae582',
  W: '#ffffff',
  K: '#3a3a3a',
  O: '#ff9f1c',
  P: '#b69cff',
  L: '#bfefff',
  S: '#c9c9d1',
  N: '#a86b3c',
  M: '#ff7eb6',
};

// Every model is a stack of cubes, one letter per colour. x runs to the right,
// y runs DOWN (like lines of text) and z comes towards you, with 0 in the middle.
// Ranges are [first, last], inclusive, and a single number is a range of one.
//
//   { rows, z, at }   pixel art, as thick as the z range, moved by at: [x, y]
//   { box, x, y, z }  a block of one colour
//   { disc, x, y, r } a round slice around z = 0, r is the radius
//
// Later shapes replace earlier ones, and box '.' cuts a hole. `mirror` repeats
// a shape on the other side (z becomes -z). toBricks() in src/bricks/viewer.ts turns the
// cubes into bricks.
//
// `scene` is where the model stands: it is built along with the rest, but stays
// put when the model moves.
//
// Shapes with a `part` move on their own in the finale (src/bricks/build.ts): `parts`
// gives the point they turn around and, if needed, how they are tilted at rest.
// `wheels` are round and come in pairs. `yaw` is the side you see first.
// The same shapes in several places.
const each = <const T>(list: readonly T[], shapes: (item: T) => Shape | Shape[]): Shape[] => list.flatMap(shapes);

const tree = (x: number, floor: number, z: number): Shape[] => [
  { box: 'N', x, y: [floor - 2, floor - 1], z },
  { box: 'G', x: [x - 1, x + 1], y: [floor - 4, floor - 3], z: [z - 1, z + 1] },
  { box: 'G', x, y: floor - 5, z },
];
const flower = (color: string, x: number, floor: number, z: number): Shape[] => [
  { box: 'G', x, y: floor - 1, z },
  { box: color, x, y: floor - 2, z },
];

export const MODELS: ModelDef[] = [
  {
    name: 'draak',
    finale: 'fire',
    yaw: -0.6,
    parts: {
      wing: { pivot: [6.5, 7, 1.5], rest: { x: -0.5 } },
      tail: { pivot: [3, 8.5, 0] },
    },
    scene: [
      // a rocky cave floor with lava and a treasure
      { box: 'S', x: [-1, 15], y: 14, z: [-5, 5] },
      { box: 'O', x: [0, 6], y: 14, z: [4, 5] },
      { box: 'R', x: [2, 4], y: 14, z: 5 },
      { box: 'O', x: [14, 15], y: 14, z: [-4, 0] },
      { box: 'S', x: [-1, 1], y: [11, 13], z: [-5, -4] },
      { box: 'S', x: -1, y: [9, 10], z: -5 },
      { box: 'S', x: 2, y: 13, z: [-5, -4] },
      { box: 'N', x: [12, 14], y: 13, z: [3, 4] },
      { box: 'Y', x: [12, 14], y: 12, z: [3, 4] },
      { box: 'M', x: 13, y: 11, z: 3 },
      { box: 'Y', x: 11, y: 13, z: 4 },
    ],
    shapes: [
      {
        z: [-1, 1],
        rows: [
          '................',
          '...........GGG..',
          '...........GGGGG',
          '...........GGGGG',
          '..........GGRRR.',
          '.........GGG....',
          '.......GGGYY....',
          '....GGGGGGYY....',
          '...GGGGGGGYY....',
          '...GGGGGGGYY....',
          '....GGGGGGY.....',
        ],
      },
      { box: 'G', x: [4, 9], y: [8, 10], z: 2, mirror: true },
      { box: 'G', x: [4, 5], y: [11, 12], z: [1, 2], mirror: true },
      { box: 'G', x: [8, 9], y: [11, 12], z: [1, 2], mirror: true },
      { box: 'O', x: [4, 6], y: 13, z: [1, 2], mirror: true },
      { box: 'O', x: [8, 10], y: 13, z: [1, 2], mirror: true },
      { box: 'W', x: 12, y: 1, z: 1, mirror: true },
      { box: 'K', x: 13, y: 1, z: 1, mirror: true },
      { box: 'O', x: 11, y: 0, z: 1, mirror: true },
      { box: 'O', x: 10, y: 3, z: 0 },
      { box: 'O', x: 8, y: 5, z: 0 },
      { box: 'O', x: 5, y: 6, z: 0 },
      { part: 'tail', z: 0, at: [-1, 5], rows: ['O....', 'GG...', '.GG..', '..GG.'] },
      { part: 'wing', box: 'P', x: [5, 8], y: 6, z: 2, mirror: true },
      { part: 'wing', box: 'P', x: [4, 8], y: 6, z: 3, mirror: true },
      { part: 'wing', box: 'P', x: [3, 8], y: 6, z: 4, mirror: true },
      { part: 'wing', box: 'P', x: [3, 7], y: 6, z: 5, mirror: true },
      { part: 'wing', box: 'P', x: [2, 5], y: 6, z: 6, mirror: true },
      { part: 'wing', box: 'P', x: [1, 3], y: 6, z: 7, mirror: true },
    ],
  },
  {
    name: 'brandweerwagen',
    finale: 'spray',
    yaw: -0.6,
    parts: { ladder: { pivot: [0.5, 1.5, 0] } },
    scene: [
      // a street with a pavement
      { box: 'K', x: [-1, 17], y: 9, z: [-3, 4] },
      ...each([0, 4, 8, 12, 16], (x) => ({ box: 'W', x: [x, x + 1], y: 9, z: 4 })),
      { box: 'S', x: [-1, 17], y: [8, 9], z: [-6, -4] },
      { box: 'R', x: 15, y: [6, 7], z: -5 },
      { box: 'Y', x: 15, y: 5, z: -5 },
      ...tree(1, 8, -5),
    ],
    shapes: [
      {
        z: [-2, 2],
        rows: [
          '................',
          '................',
          '...........RRRR.',
          'RRRRRRRRRRRRLLL.',
          'RRRRRRRRRRRRLLLR',
          'RWWWWWWWWWWRRRRR',
          'RRRRRRRRRRRRRRRS',
        ],
      },
      { box: 'Y', x: 15, y: 5, z: 2, mirror: true },
      { box: '.', x: [1, 3], y: 6, z: 2, mirror: true },
      { box: '.', x: [11, 13], y: 6, z: 2, mirror: true },
      { box: 'K', x: [0, 15], y: 7, z: [-1, 1] },
      { box: 'B', x: 12, y: 1, z: 1, mirror: true },
      { box: 'S', x: [0, 1], y: 2, z: [-1, 1] },
      { part: 'ladder', box: 'S', x: [0, 10], y: 1, z: 1 },
      { part: 'ladder', box: 'S', x: [0, 10], y: 1, z: -1 },
      ...each([0, 2, 4, 6, 8, 10], (x) => ({ part: 'ladder', box: 'S', x, y: 1, z: 0 })),
    ],
    wheels: [
      { x: 2.5, y: 7.65, z: 2, r: 1.35 },
      { x: 12.5, y: 7.65, z: 2, r: 1.35 },
    ],
  },
  {
    name: 'krokodil',
    finale: 'snap',
    yaw: -0.6,
    parts: {
      jaw: { pivot: [9, 5, 0] },
      tail: { pivot: [2, 5, 0] },
    },
    scene: [
      // a sandy bank by the water
      { box: 'Y', x: [-5, 16], y: 9, z: [-5, 5] },
      { box: 'B', x: [5, 16], y: 9, z: [3, 5] },
      { box: 'B', x: [11, 16], y: 9, z: [0, 5] },
      { box: 'L', x: [8, 10], y: 9, z: 5 },
      { box: 'L', x: 14, y: 9, z: [2, 3] },
      { box: 'G', x: 13, y: 8, z: 4 },
      { box: 'M', x: 13, y: 7, z: 4 },
      ...each(
        [
          [-4, 5],
          [-2, 6],
          [0, 4],
        ],
        ([x, y]) => [
          { box: 'G', x, y: [y, 8], z: -5 },
          { box: 'N', x, y: [y, y + 1], z: -5 },
        ],
      ),
      { box: 'S', x: [13, 15], y: 8, z: [-5, -4] },
    ],
    shapes: [
      { box: 'G', x: [2, 8], y: [4, 6], z: [-2, 2] },
      { box: 'Y', x: [3, 8], y: 7, z: [-1, 1] },
      { box: 'G', x: 3, y: 3, z: 1, mirror: true },
      { box: 'G', x: 5, y: 3, z: 1, mirror: true },
      { box: 'G', x: 7, y: 3, z: 1, mirror: true },
      { box: 'G', x: [2, 3], y: 7, z: [2, 3], mirror: true },
      { box: 'G', x: [2, 4], y: 8, z: [2, 3], mirror: true },
      { box: 'G', x: [7, 8], y: 7, z: [2, 3], mirror: true },
      { box: 'G', x: [7, 9], y: 8, z: [2, 3], mirror: true },
      { part: 'tail', box: 'G', x: [0, 1], y: [4, 6], z: [-1, 1] },
      { part: 'tail', box: 'G', x: [-3, -1], y: [5, 6], z: 0 },
      { part: 'tail', box: 'G', x: [-5, -4], y: 5, z: 0 },
      { part: 'tail', box: 'G', x: [-1, -1], y: 4, z: 0 },
      { box: 'G', x: [9, 15], y: 6, z: [-1, 1] },
      { box: 'R', x: [9, 13], y: 5, z: 0 },
      ...each([10, 12, 14], (x) => ({ box: 'W', x, y: 5, z: 1, mirror: true })),
      { part: 'jaw', box: 'G', x: [9, 15], y: 4, z: [-1, 1] },
      { part: 'jaw', box: 'G', x: [9, 11], y: 3, z: [-1, 1] },
      { part: 'jaw', box: 'G', x: 15, y: 3, z: 1, mirror: true },
      { part: 'jaw', box: 'W', x: 10, y: 2, z: 1, mirror: true },
      { part: 'jaw', box: 'K', x: 11, y: 2, z: 1, mirror: true },
      { part: 'jaw', box: 'G', x: 9, y: 2, z: 1, mirror: true },
      ...each([11, 13, 15], (x) => ({ part: 'jaw', box: 'W', x, y: 5, z: 1, mirror: true })),
    ],
  },
  {
    name: 'trein',
    finale: 'steam',
    step: 2, // how high it stands on its scene
    yaw: -0.6,
    scene: [
      // rails through the grass
      { box: 'G', x: [-1, 18], y: 13, z: [-5, 4] },
      ...each([0, 3, 6, 9, 12, 15, 18], (x) => ({ box: 'N', x, y: 12, z: [-3, 3] })),
      { box: 'S', x: [-1, 18], y: 12, z: 2, mirror: true },
      ...tree(0, 13, -5),
      ...flower('M', 17, 13, -5),
      ...flower('Y', 8, 13, -5),
      ...flower('Y', 4, 13, 4),
      ...flower('M', 13, 13, 4),
    ],
    shapes: [
      { box: 'G', x: [1, 5], y: [2, 7], z: [-2, 2] },
      { box: 'L', x: [2, 4], y: [3, 4], z: 2, mirror: true },
      { box: 'L', x: 5, y: [3, 4], z: 1, mirror: true },
      { box: 'L', x: 1, y: [3, 4], z: [-1, 1] },
      { box: 'R', x: [0, 6], y: 1, z: [-3, 3] },
      { box: 'G', x: [6, 14], y: [4, 7], z: [-1, 1] },
      { box: 'G', x: [6, 14], y: [5, 6], z: 2, mirror: true },
      { box: 'Y', x: 8, y: [4, 7], z: [-1, 1] },
      { box: 'Y', x: 8, y: [5, 6], z: 2, mirror: true },
      { box: 'Y', x: 12, y: [4, 7], z: [-1, 1] },
      { box: 'Y', x: 12, y: [5, 6], z: 2, mirror: true },
      { box: 'Y', x: 15, y: 5, z: 0 },
      { box: 'Y', x: [9, 10], y: 3, z: 0 },
      { box: 'K', x: 13, y: [2, 3], z: 0 },
      { box: 'R', x: [12, 14], y: 1, z: [-1, 1] },
      { box: 'R', x: [0, 15], y: 8, z: [-2, 2] },
      { box: 'K', x: [1, 14], y: [9, 10], z: [-1, 1] },
      { box: 'R', x: [15, 16], y: 9, z: [-2, 2] },
      { box: 'R', x: 17, y: 10, z: [-2, 2] },
      { box: 'R', x: [15, 16], y: 10, z: [-1, 1] },
    ],
    wheels: [
      { x: 2, y: 10.65, z: 2, r: 1.35 },
      { x: 5, y: 10.65, z: 2, r: 1.35 },
      { x: 8, y: 10.65, z: 2, r: 1.35 },
      { x: 10.8, y: 11, z: 2, r: 1 },
      { x: 13.2, y: 11, z: 2, r: 1 },
    ],
  },
  {
    name: 'raket',
    finale: 'launch',
    yaw: -0.2,
    scene: [
      // the launch pad with its tower
      { box: 'S', x: [-8, 6], y: 15, z: [-6, 6] },
      ...each([-7, -3, 1, 5], (x) => each([6, -6], (z) => ({ box: 'Y', x: [x, x + 1], y: 15, z }))),
      ...each([-4, 0, 4], (z) => ({ box: 'Y', x: 6, y: 15, z: [z, z + 1] })),
      { box: 'O', x: -8, y: [3, 14], z: [-2, -1] },
      ...each([4, 7, 10, 13], (y) => ({ box: 'W', x: -8, y, z: [-2, -1] })),
      { box: 'O', x: [-7, -4], y: 5, z: -1 },
      { box: 'R', x: -8, y: 2, z: -1 },
      { box: 'K', x: 5, y: 14, z: [4, 5] },
      { box: 'L', x: 5, y: 13, z: [4, 5] },
    ],
    shapes: [
      { disc: 'R', x: 0, y: 0, r: 0.5 },
      { disc: 'R', x: 0, y: 1, r: 1.1 },
      { disc: 'R', x: 0, y: 2, r: 1.5 },
      { disc: 'R', x: 0, y: 3, r: 2.3 },
      { disc: 'W', x: 0, y: [4, 11], r: 3.2 },
      { disc: 'B', x: 0, y: 9, r: 3.2 },
      { box: 'L', x: [-1, 1], y: 6, z: 3, mirror: true },
      { box: 'L', x: 0, y: [5, 7], z: 3, mirror: true },
      { disc: 'S', x: 0, y: [12, 13], r: 2.3 },
      { box: 'R', x: 4, y: [9, 12], z: 0 },
      { box: 'R', x: 5, y: [11, 14], z: 0 },
      { box: 'R', x: -4, y: [9, 12], z: 0 },
      { box: 'R', x: -5, y: [11, 14], z: 0 },
      { box: 'R', x: 0, y: [9, 12], z: 4, mirror: true },
      { box: 'R', x: 0, y: [11, 14], z: 5, mirror: true },
    ],
  },
  {
    name: 'helikopter',
    finale: 'fly',
    yaw: -0.6,
    parts: {
      rotor: { pivot: [8.5, 0.5, 0], rest: { y: 0.4 } },
      tailrotor: { pivot: [-1.5, 3.5, 1] },
    },
    scene: [
      // a landing pad with lights and a windsock
      { box: 'S', x: [-1, 17], y: 9, z: [-6, 6] },
      { box: 'Y', x: [2, 15], y: 9, z: [-5, 5] },
      { box: 'S', x: [3, 14], y: 9, z: [-4, 4] },
      ...each([-1, 17], (x) => ({ box: 'R', x, y: 8, z: 6, mirror: true })),
      { box: 'K', x: 0, y: [4, 8], z: -6 },
      { box: 'O', x: 1, y: 4, z: -6 },
      { box: 'W', x: 2, y: 4, z: -6 },
      { box: 'O', x: 3, y: 4, z: -6 },
    ],
    shapes: [
      { box: 'B', x: [6, 11], y: 2, z: [-1, 1] },
      { box: 'B', x: [5, 8], y: 3, z: [-2, 2] },
      { box: 'L', x: [9, 12], y: 3, z: [-2, 2] },
      { box: 'B', x: [4, 8], y: 4, z: [-2, 2] },
      { box: 'L', x: [9, 13], y: 4, z: [-2, 2] },
      { box: 'B', x: [4, 13], y: 5, z: [-2, 2] },
      { box: 'W', x: [6, 7], y: [4, 5], z: 2, mirror: true },
      { box: 'Y', x: 13, y: 5, z: 0 },
      { box: 'B', x: [5, 12], y: 6, z: [-1, 1] },
      { box: 'B', x: [-2, 3], y: 4, z: 0 },
      { box: 'O', x: -2, y: [2, 3], z: 0 },
      { box: 'O', x: -1, y: 3, z: 0 },
      { box: 'K', x: 6, y: [6, 7], z: 2, mirror: true },
      { box: 'K', x: 11, y: [6, 7], z: 2, mirror: true },
      { box: 'K', x: [4, 13], y: 8, z: 2, mirror: true },
      { box: 'K', x: 8, y: 1, z: 0 },
      { part: 'rotor', box: 'Y', x: [2, 14], y: 0, z: 0 },
      { part: 'rotor', box: 'Y', x: 8, y: 0, z: [-6, 6] },
      { part: 'rotor', box: 'K', x: 8, y: 0, z: 0 },
      { part: 'tailrotor', box: 'Y', x: [-3, -1], y: 3, z: 1 },
    ],
  },
  {
    name: 'robot',
    finale: 'dance',
    yaw: 0.45,
    parts: {
      armleft: { pivot: [2.5, 7.5, 0] },
      armright: { pivot: [9.5, 7.5, 0] },
    },
    scene: [
      // a disco floor between two loudspeakers
      ...each([0, 1, 2, 3, 4], (i) =>
        each([0, 1, 2], (j) => ({
          box: 'MYPLB'.charAt((i + j * 2) % 5),
          x: [i * 3 - 1, i * 3 + 1],
          y: 14,
          z: [j * 3 - 4, j * 3 - 2],
        })),
      ),
      ...each([0, 12], (x) => [
        { box: 'K', x: [x - 1, x + 1], y: [9, 13], z: [-5, -4] },
        { box: 'W', x, y: [11, 12], z: -4 },
        { box: 'M', x, y: 10, z: -4 },
      ]),
      { box: 'K', x: [-1, 13], y: 14, z: -5 },
    ],
    shapes: [
      { box: 'Y', x: [5, 6], y: 0, z: 0 },
      { box: 'S', x: [5, 6], y: 1, z: 0 },
      { box: 'S', x: [3, 8], y: [2, 5], z: [-1, 1] },
      { box: 'L', x: 4, y: 3, z: 1 },
      { box: 'L', x: 7, y: 3, z: 1 },
      { box: 'R', x: [4, 7], y: 5, z: 1 },
      { box: 'Y', x: 2, y: [3, 4], z: 0 },
      { box: 'Y', x: 9, y: [3, 4], z: 0 },
      { box: 'K', x: [5, 6], y: 6, z: 0 },
      { box: 'B', x: [3, 8], y: [7, 11], z: [-1, 1] },
      { box: 'W', x: [4, 7], y: [8, 9], z: 1 },
      { box: 'Y', x: 4, y: 8, z: 1 },
      { box: 'R', x: 7, y: 8, z: 1 },
      { box: 'S', x: [3, 4], y: 12, z: [-1, 1] },
      { box: 'S', x: [7, 8], y: 12, z: [-1, 1] },
      { box: 'K', x: [3, 4], y: 13, z: [-1, 2] },
      { box: 'K', x: [7, 8], y: 13, z: [-1, 2] },
      { part: 'armleft', box: 'B', x: [1, 2], y: 7, z: [-1, 1] },
      { part: 'armleft', box: 'B', x: [1, 2], y: [8, 9], z: 0 },
      { part: 'armleft', box: 'S', x: [1, 2], y: 10, z: [-1, 1] },
      { part: 'armright', box: 'B', x: [9, 10], y: 7, z: [-1, 1] },
      { part: 'armright', box: 'B', x: [9, 10], y: [8, 9], z: 0 },
      { part: 'armright', box: 'S', x: [9, 10], y: 10, z: [-1, 1] },
    ],
  },
  {
    name: 'hond',
    finale: 'bark',
    yaw: -0.9,
    parts: { tail: { pivot: [0.5, 7.5, 0] } },
    scene: [
      // a garden with a fence, a bowl and a ball
      { box: 'G', x: [-1, 16], y: 13, z: [-4, 4] },
      ...each([-1, 2, 5, 8, 11, 14, 16], (x) => ({ box: 'W', x, y: [10, 12], z: -4 })),
      { box: 'W', x: [-1, 16], y: 11, z: -4 },
      { box: 'B', x: [14, 15], y: 12, z: [1, 2] },
      { box: 'R', x: [5, 6], y: [11, 12], z: [3, 4] },
      { box: 'W', x: [5, 6], y: 11, z: 4 },
      ...flower('M', 0, 13, 3),
      ...flower('Y', 2, 13, 4),
    ],
    shapes: [
      { box: 'O', x: [1, 10], y: [7, 10], z: [-1, 1] },
      { box: 'W', x: [3, 5], y: [8, 9], z: 1, mirror: true },
      { box: 'W', x: 11, y: [8, 10], z: [-1, 1] },
      { box: 'O', x: [1, 2], y: 11, z: 1, mirror: true },
      { box: 'W', x: [1, 2], y: 12, z: 1, mirror: true },
      { box: 'O', x: [9, 10], y: 11, z: 1, mirror: true },
      { box: 'W', x: [9, 11], y: 12, z: 1, mirror: true },
      { box: 'B', x: [9, 11], y: 7, z: [-1, 1] },
      { box: 'Y', x: 12, y: 8, z: 0 },
      { box: 'O', x: [8, 12], y: [2, 6], z: [-2, 2] },
      { box: 'W', x: [11, 12], y: [2, 6], z: 0 },
      { box: 'W', x: [13, 14], y: [5, 6], z: [-1, 1] },
      { box: 'K', x: 14, y: 5, z: 0 },
      { box: 'R', x: [13, 14], y: 7, z: 0 },
      { box: 'K', x: 12, y: 3, z: 1, mirror: true },
      { box: 'N', x: [9, 10], y: 1, z: 2, mirror: true },
      { box: 'N', x: [9, 10], y: [1, 4], z: 3, mirror: true },
      { part: 'tail', z: 0, at: [-1, 4], rows: ['W.', 'O.', 'OO', '.O'] },
    ],
  },
  {
    name: 'raceauto',
    finale: 'drive',
    step: 1,
    yaw: -0.65,
    scene: [
      // the finish line
      { box: 'K', x: [-2, 17], y: 7, z: [-4, 4] },
      ...each([0, 1, 2, 3, 4], (i) =>
        each([0, 1], (j) => ({
          box: 'RW'.charAt(j),
          x: [i * 4 + j * 2 - 2, i * 4 + j * 2 - 1],
          y: 7,
          z: 5,
          mirror: true,
        })),
      ),
      ...each([-4, -3, -2, -1, 0, 1, 2, 3, 4], (z) => ({ box: 'W', x: z % 2 ? 9 : 8, y: 7, z })),
      { box: 'K', x: 8, y: [0, 6], z: -5 },
      { box: 'W', x: [9, 12], y: [0, 2], z: -5 },
      ...each([9, 11], (x) => ({ box: 'K', x, y: 0, z: -5 })),
      ...each([10, 12], (x) => ({ box: 'K', x, y: 1, z: -5 })),
      ...each([9, 11], (x) => ({ box: 'K', x, y: 2, z: -5 })),
    ],
    shapes: [
      { box: 'R', x: [0, 1], y: 0, z: [-3, 3] },
      { box: 'K', x: 0, y: [1, 2], z: 1, mirror: true },
      { box: 'R', x: [0, 11], y: [3, 5], z: [-1, 1] },
      { box: 'R', x: [4, 8], y: [4, 5], z: 2, mirror: true },
      { box: 'W', x: [4, 7], y: 4, z: 2, mirror: true },
      { box: 'W', x: [0, 11], y: 3, z: 0 },
      { box: 'R', x: [2, 4], y: 2, z: 0 },
      { box: 'Y', x: 5, y: [1, 2], z: 0 },
      { box: 'K', x: 6, y: 2, z: 0 },
      { box: 'L', x: 7, y: 2, z: [-1, 1] },
      { box: 'R', x: [12, 14], y: [4, 5], z: 0 },
      { box: 'B', x: [14, 15], y: 5, z: [-3, 3] },
      { box: 'Y', x: 15, y: 4, z: 0 },
      { box: 'S', x: -1, y: 4, z: 1, mirror: true },
    ],
    wheels: [
      { x: 2, y: 5.4, z: 2.6, r: 1.6 },
      { x: 11, y: 5.5, z: 2.6, r: 1.5 },
    ],
  },
  {
    name: 'piratenschip',
    finale: 'sail',
    yaw: -0.8,
    parts: {
      ship: { pivot: [8, 12, 0] },
      flag: { pivot: [6.5, 0.5, 0], on: 'ship' },
      sea: { pivot: [8, 13, 0] },
    },
    scene: [
      // an island with a palm tree
      { box: 'B', x: [-1, 18], y: 13, z: [-7, -5] },
      { box: 'Y', x: [12, 18], y: 12, z: [-7, -5] },
      { box: 'N', x: 15, y: [7, 11], z: -6 },
      { box: 'G', x: [13, 17], y: 6, z: -6 },
      { box: 'G', x: 15, y: 6, z: [-8, -4] },
      { box: 'G', x: 13, y: 7, z: -6 },
      { box: 'G', x: 17, y: 7, z: -6 },
      { box: 'N', x: 13, y: 11, z: -5 },
    ],
    shapes: [
      { part: 'ship', box: 'N', x: [2, 13], y: 11, z: [-1, 1] },
      { part: 'ship', box: 'N', x: [1, 14], y: 10, z: [-2, 2] },
      { part: 'ship', box: 'N', x: [0, 14], y: 9, z: [-2, 2] },
      { part: 'ship', box: 'N', x: [15, 16], y: 9, z: [-1, 1] },
      { part: 'ship', box: 'O', x: [3, 13], y: 9, z: [-1, 1] },
      { part: 'ship', box: 'O', x: [0, 14], y: 8, z: 2, mirror: true },
      { part: 'ship', box: 'N', x: [0, 2], y: [7, 8], z: [-2, 2] },
      { part: 'ship', box: 'O', x: [0, 2], y: 6, z: 2, mirror: true },
      { part: 'ship', box: 'O', x: 0, y: 6, z: [-1, 1] },
      { part: 'ship', box: 'O', x: [15, 17], y: 8, z: [-1, 1] },
      { part: 'ship', box: 'Y', x: 18, y: 7, z: 0 },
      ...each([4, 7, 10], (x) => ({ part: 'ship', box: 'K', x, y: 10, z: 3, mirror: true })),
      { part: 'ship', box: 'N', x: 7, y: [0, 8], z: 0 },
      { part: 'ship', box: 'W', x: 8, y: [3, 6], z: [-4, 4] },
      { part: 'ship', box: 'R', x: 8, y: 4, z: [-4, 4] },
      { part: 'ship', box: 'R', x: 8, y: 6, z: [-4, 4] },
      { part: 'ship', box: 'N', x: [6, 8], y: 2, z: [-1, 1] },
      { part: 'flag', box: 'K', x: [3, 6], y: [0, 1], z: 0 },
      { part: 'flag', box: 'W', x: [4, 5], y: 0, z: 0 },
      { part: 'sea', box: 'B', x: [-1, 17], y: [12, 13], z: [-4, 4] },
      { part: 'sea', box: 'L', x: [1, 4], y: 12, z: 4 },
      { part: 'sea', box: 'L', x: [10, 13], y: 12, z: 4 },
      { part: 'sea', box: 'L', x: 17, y: 12, z: [-1, 2] },
      { part: 'sea', box: 'L', x: [5, 8], y: 13, z: 4 },
    ],
  },
  {
    name: 'kasteel',
    finale: 'fireworks',
    yaw: 0.5,
    parts: { flag: { pivot: [6.5, 0, 0] } },
    scene: [
      // a moat with a bridge
      { box: 'B', x: [-3, 15], y: 13, z: [-8, 8] },
      { box: 'G', x: [-1, 13], y: 13, z: [-6, 6] },
      { box: 'L', x: [-2, 1], y: 13, z: 8 },
      { box: 'L', x: 15, y: 13, z: [1, 4] },
      { box: 'L', x: [10, 12], y: 13, z: 7 },
      { box: 'N', x: [5, 7], y: 12, z: [7, 8] },
    ],
    shapes: [
      { box: 'G', x: [-1, 13], y: 12, z: [-6, 6] },
      // walls with battlements
      { box: 'S', x: [1, 11], y: [7, 11], z: 4, mirror: true },
      { box: 'S', x: 1, y: [7, 11], z: [-4, 4] },
      { box: 'S', x: 11, y: [7, 11], z: [-4, 4] },
      ...each([4, 6, 8], (x) => ({ box: 'S', x, y: 6, z: 4, mirror: true })),
      ...each([1, 11], (x) => each([-1, 1], (z) => ({ box: 'S', x, y: 6, z }))),
      // gate
      { box: 'N', x: [5, 7], y: [9, 11], z: 4 },
      { box: 'N', x: 6, y: 8, z: 4 },
      { box: 'Y', x: 7, y: 10, z: 4 },
      // corner towers with pointed roofs
      ...each([1, 11], (x) => [
        { box: 'S', x: [x - 1, x + 1], y: [5, 11], z: [3, 5], mirror: true },
        { box: 'L', x, y: 7, z: 5, mirror: true },
        { box: 'P', x: [x - 1, x + 1], y: 4, z: [3, 5], mirror: true },
        { box: 'P', x, y: [2, 3], z: 4, mirror: true },
      ]),
      // keep
      { box: 'S', x: [4, 8], y: [4, 11], z: [-2, 2] },
      { box: 'L', x: 5, y: 5, z: 2, mirror: true },
      { box: 'L', x: 7, y: 5, z: 2, mirror: true },
      ...each([4, 6, 8], (x) => [{ box: 'S', x, y: 3, z: 2, mirror: true }]),
      { box: 'S', x: 4, y: 3, z: 0 },
      { box: 'S', x: 8, y: 3, z: 0 },
      { box: 'K', x: 6, y: [0, 3], z: 0 },
      { part: 'flag', box: 'M', x: [7, 9], y: [0, 1], z: 0 },
    ],
  },
  {
    name: 'ninja',
    finale: 'spin',
    yaw: 0.35,
    parts: { sword: { pivot: [8.5, 7, 0] } },
    scene: [
      // a wooden floor with a red gate
      { box: 'N', x: [-2, 14], y: 14, z: [-5, 4] },
      { box: 'Y', x: [1, 10], y: 14, z: [-2, 3] },
      ...each([0, 12], (x) => ({ box: 'R', x, y: [0, 13], z: -5 })),
      { box: 'R', x: [-1, 13], y: 1, z: -5 },
      { box: 'K', x: [-2, 14], y: -1, z: -5 },
      { box: 'R', x: [-1, 13], y: 0, z: -5 },
      { box: 'G', x: 14, y: [8, 13], z: -3 },
      { box: 'G', x: 14, y: [10, 13], z: -1 },
      { box: 'K', x: -1, y: 13, z: 3 },
      { box: 'Y', x: -1, y: 12, z: 3 },
      { box: 'K', x: -1, y: 11, z: 3 },
    ],
    shapes: [
      { box: 'P', x: [4, 7], y: 0, z: [-1, 1] },
      { box: 'P', x: [3, 8], y: [1, 5], z: [-2, 2] },
      { box: 'R', x: [3, 8], y: 2, z: [-2, 2] },
      { box: 'Y', x: [3, 8], y: 3, z: 2 },
      { box: 'K', x: 4, y: 3, z: 2 },
      { box: 'K', x: 7, y: 3, z: 2 },
      { box: 'R', x: [5, 6], y: 2, z: -3 },
      { box: 'R', x: 4, y: [3, 5], z: -3 },
      { box: 'R', x: 7, y: [3, 4], z: -3 },
      { box: 'P', x: [3, 8], y: [6, 11], z: [-1, 1] },
      { box: 'R', x: [3, 8], y: 9, z: [-1, 1] },
      { box: 'Y', x: [5, 6], y: 9, z: 1 },
      { box: 'P', x: [1, 2], y: [6, 8], z: [-1, 0] },
      { box: 'Y', x: [1, 2], y: 9, z: [-1, 0] },
      { box: 'P', x: [3, 4], y: 12, z: [-1, 1] },
      { box: 'P', x: [7, 8], y: 12, z: [-1, 1] },
      { box: 'K', x: [3, 4], y: 13, z: [-1, 2] },
      { box: 'K', x: [7, 8], y: 13, z: [-1, 2] },
      { part: 'sword', box: 'P', x: [9, 10], y: [6, 7], z: [-1, 0] },
      { part: 'sword', box: 'Y', x: [11, 12], y: [6, 7], z: [-1, 0] },
      { part: 'sword', box: 'K', x: [10, 13], y: 5, z: 0 },
      { part: 'sword', box: 'S', x: [11, 12], y: [-1, 4], z: 0 },
      { part: 'sword', box: 'S', x: 11, y: -2, z: 0 },
    ],
  },
];
