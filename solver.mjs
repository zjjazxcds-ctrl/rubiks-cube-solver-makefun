// Portfolio driver: run the two-phase solver on several equivalent views of
// the same cube (whole-cube rotations, and the inverse cube), keep the
// shortest solution found. All budgets are node counts, never the clock, so
// the output is byte-identical between runs.

import { Cube } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { allRotations, rotateToStandard, moveMapForPerm, inverseCube, invertSequence } from './variants.mjs';
import { simplifyMoves } from './simplify.mjs';

const ROTS = allRotations();
// Variant list: every rotation, normal cube first, then every rotation on
// the inverse cube. Fixed order keeps the search deterministic.
const VARIANTS = [];
for (const inv of [false, true]) {
  for (let r = 0; r < ROTS.length; r++) VARIANTS.push({ rot: r, inv });
}

let tablesReady = false;
export function ensureTables() {
  if (!tablesReady) { initTables(); tablesReady = true; }
}

/** Solve one facelet string; returns an array of move numbers, or null. */
export function solveCube(facelets, {
  round1Budget = 250_000,
  round2TopK = 10, round2Budget = 1_400_000,
  round3TopK = 4, round3Budget = 2_500_000,
} = {}) {
  ensureTables();
  const orig = Cube.fromFacelets(facelets);
  if (orig === null) return null;
  if (orig.isSolved()) return [];

  // Prepare each variant's cube and its map-back function.
  const prepared = VARIANTS.map(({ rot, inv }) => {
    const perm = ROTS[rot];
    const mapRot = moveMapForPerm(perm);
    let cube = Cube.fromFacelets(rotateToStandard(facelets, perm));
    if (cube === null) return null;
    if (inv) cube = inverseCube(cube);
    return {
      cube,
      back: (moves) => {
        const un = inv ? invertSequence(moves) : moves;
        return un.map(mapRot);
      },
      stageALen: Infinity,
    };
  });

  let best = null;
  // Stage A: a first solution (<= 22 moves) from every variant.
  for (const v of prepared) {
    if (!v) continue;
    const { moves } = solve(v.cube, { maxLength: 22, first: true });
    if (moves) {
      v.stageALen = moves.length;
      const back = v.back(moves);
      if (!best || back.length < best.length) best = back;
    }
  }
  if (!best) {
    // Fallback: the plain baseline behaviour on the untouched cube.
    const { moves } = solve(orig, { maxLength: 25, first: true });
    return moves ?? null;
  }
  // Stage B, in rounds: every variant first gets a short hunt for a strictly
  // shorter solution; later rounds concentrate the node budget on the
  // variants that looked most promising in stage A.
  const ranked = prepared
    .map((v, i) => ({ v, i }))
    .filter(({ v }) => v && v.stageALen !== Infinity)
    .sort((a, b) => (a.v.stageALen - b.v.stageALen) || (a.i - b.i));
  const hunt = (list, budget) => {
    for (const { v } of list) {
      if (best.length <= 12) return;
      const { moves } = solve(v.cube, { maxLength: best.length - 1, nodes: budget, first: false });
      if (moves) {
        const back = v.back(moves);
        if (back.length < best.length) best = back;
      }
    }
  };
  hunt(ranked, round1Budget);
  hunt(ranked.slice(0, round2TopK), round2Budget);
  if (best.length > 16) hunt(ranked.slice(0, round3TopK), round3Budget);
  // Free squeeze: merge cancellable turns; keep it only if it still solves.
  const squeezed = simplifyMoves(best);
  if (squeezed.length < best.length && orig.clone().apply(squeezed).isSolved()) best = squeezed;
  return best;
}
