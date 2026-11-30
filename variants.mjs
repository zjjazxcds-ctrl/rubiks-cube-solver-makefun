// Variant machinery for the two-phase solver: whole-cube rotations (via facelet
// geometry) and cube inversion, so one solver can be run on many equivalent
// views of the same cube and the best solution kept. Pure and deterministic.

import { Cube, FACES } from './cube.mjs';

// ---- facelet geometry -------------------------------------------------------
// Facelet index = 9*face + r*3 + c, faces in FACES order (U,R,F,D,L,B), each
// face read as seen from outside (Kociemba net, see cube.mjs header).
// Axes: x toward R, y toward U, z toward F. For each facelet we record its
// cubie position (each coordinate -1, 0 or 1) and its outward normal.
function faceletGeom(face, r, c) {
  switch (face) {
    case 'U': return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };   // row0 at B, row2 at F
    case 'D': return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] }; // row0 at F, row2 at B
    case 'F': return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 'B': return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] }; // col0 at R side
    case 'R': return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };   // col0 at F
    case 'L': return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };  // col0 at B
    default: throw new Error('bad face');
  }
}

const GEOM = [];
const GEOM_INDEX = new Map();
for (let fi = 0; fi < 6; fi++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const g = faceletGeom(FACES[fi], r, c);
      GEOM.push(g);
      GEOM_INDEX.set(g.p.join(',') + '|' + g.n.join(','), GEOM.length - 1);
    }
  }
}

const applyMat = (M, v) => [
  M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
  M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
  M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
];

/** Permutation of the 54 facelets induced by rotation matrix M: perm[i] is where facelet i moves to. */
function permFromMat(M) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const p = applyMat(M, GEOM[i].p);
    const n = applyMat(M, GEOM[i].n);
    perm[i] = GEOM_INDEX.get(p.join(',') + '|' + n.join(','));
  }
  return perm;
}

const composePerm = (a, b) => a.map((_, i) => a[b[i]]); // apply b, then a

const RX = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];   // +90 deg about x: y->z, z->-y
const RY = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]];   // +90 deg about y: z->x, x->-z
const RZ = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];   // +90 deg about z: x->y, y->-x

/** All 24 whole-cube rotations as facelet permutations, in a fixed order (identity first). */
export function allRotations() {
  const gens = [permFromMat(RX), permFromMat(RY), permFromMat(RZ)];
  const ident = Array.from({ length: 54 }, (_, i) => i);
  const key = (p) => p.join(',');
  const seen = new Map([[key(ident), ident]]);
  const queue = [ident];
  while (queue.length) {
    const cur = queue.shift();
    for (const g of gens) {
      const nxt = composePerm(g, cur);
      const k = key(nxt);
      if (!seen.has(k)) { seen.set(k, nxt); queue.push(nxt); }
    }
  }
  return [...seen.values()];
}

export function rotateFacelets(facelets, perm) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = facelets[i];
  return out.join('');
}

/**
 * The rotated cube written in standard form (centres back at their own
 * letters, as Cube.fromFacelets requires): rotate the stickers spatially,
 * then rename each colour by where its centre travelled. The result is the
 * conjugate state R*C*R^-1, whose solutions map back via moveMapForPerm.
 */
export function rotateToStandard(facelets, perm) {
  const spatial = rotateFacelets(facelets, perm);
  const rename = new Array(6);
  for (let a = 0; a < 6; a++) rename[a] = FACES[Math.floor(perm[9 * a + 4] / 9)];
  return [...spatial].map((ch) => rename[FACES.indexOf(ch)]).join('');
}

/**
 * Move-number map for a rotation: a solution found on the rotated cube uses
 * spatial face turns; mapFace[b] is the original face whose centre the
 * rotation carried to face b. Powers are unchanged (proper rotations).
 */
export function moveMapForPerm(perm) {
  const mapFace = new Array(6);
  for (let a = 0; a < 6; a++) {
    const dest = Math.floor(perm[9 * a + 4] / 9);
    mapFace[dest] = a;
  }
  return (m) => mapFace[(m / 3) | 0] * 3 + (m % 3);
}

// ---- inversion --------------------------------------------------------------
/** The inverse cubie cube (Kociemba's formulas). */
export function inverseCube(cube) {
  const inv = new Cube();
  const icp = new Array(8), iep = new Array(12);
  for (let i = 0; i < 8; i++) icp[cube.cp[i]] = i;
  for (let i = 0; i < 12; i++) iep[cube.ep[i]] = i;
  for (let i = 0; i < 8; i++) inv.cp[i] = icp[i];
  for (let i = 0; i < 12; i++) inv.ep[i] = iep[i];
  for (let i = 0; i < 8; i++) inv.co[i] = (3 - cube.co[icp[i]]) % 3;
  for (let i = 0; i < 12; i++) inv.eo[i] = cube.eo[iep[i]];
  return inv;
}

const INV_POWER = [2, 1, 0];
/** If moves solve cube C^-1, the reversed, power-inverted sequence solves C. */
export function invertSequence(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    out[i] = ((m / 3) | 0) * 3 + INV_POWER[m % 3];
  }
  return out;
}
