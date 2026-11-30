# Build the best Rubik's Cube solver — make.fun entry

A Node program (`main.ts`) that answers every instance in `MAKEFUN_INPUT_DIR`:
for each `<id>/cube.txt` (a 54-letter facelet string) it writes
`<MAKEFUN_OUTPUT_DIR>/<id>/solution.txt` with a whitespace-separated move
string in the half-turn metric.

## Method

Herbert Kociemba's two-phase algorithm (the cubejs implementation provided
in the competition kit — see `NOTICE` and `LICENSE`) run as a **portfolio**:
the two-phase search is not symmetric, so the same solver is run on many
equivalent views of each cube — all 24 whole-cube rotations and the inverse
cube — and the shortest solution wins. A final pass merges cancellable turns
(turns of opposite faces commute). Every candidate is verified against the
cube before it is written.

All search budgets are node counts, never the clock, so two runs on the same
input produce byte-identical output.

## Files

- `main.ts` — entrypoint: reads the input directory, solves, verifies, writes.
- `solver.mjs` — the portfolio driver (staged node budgets per variant).
- `variants.mjs` — whole-cube rotations (facelet geometry) and cube inversion.
- `simplify.mjs` — move-sequence simplification by commutation and merging.
- `cube.mjs`, `twophase.mjs` — the kit's cubie model and two-phase solver (MIT).
