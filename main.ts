// Build the best Rubik's Cube solver — make.fun bounty entry.
//
// One program answers every instance in MAKEFUN_INPUT_DIR: for each
// subdirectory <id>/cube.txt (a 54-letter facelet string) it writes
// <MAKEFUN_OUTPUT_DIR>/<id>/solution.txt with a whitespace-separated move
// string in the half-turn metric.
//
// Method: Herbert Kociemba's two-phase algorithm (the cubejs implementation
// shipped in the competition kit, see NOTICE) run as a portfolio — the same
// solver is run on many equivalent views of each cube (all 24 whole-cube
// rotations, and the inverse cube), because the two-phase search is not
// symmetric: different views yield different solution lengths. The shortest
// verified solution wins, with a final pass that merges cancellable turns.
// All search budgets are node counts, never the clock, so two runs of this
// program on the same input produce byte-identical output.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { ensureTables, solveCube } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

ensureTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets);
  if (moves === null) throw new Error(`${id}/cube.txt names no cube`);
  // Belt and braces: never write a solution that does not solve the cube.
  const check = Cube.fromFacelets(facelets);
  if (check === null || !check.apply(moves).isSolved()) {
    throw new Error(`${id}: internal error — solution does not solve the cube`);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
