// Free post-processing of a solution: merge same-face turns that are
// adjacent, or separated only by turns of the opposite face (which commute).
// Quarter-turn counts add mod 4; a total of 0 removes the pair. Deterministic,
// and the caller re-verifies the result against the cube before using it.

const OPPOSITE = [3, 4, 5, 0, 1, 2]; // U<->D, R<->L, F<->B (face order U,R,F,D,L,B)
const QUARTERS = [1, 2, 3];          // power 0,1,2 -> quarter turns
const POWER_OF_QUARTERS = { 1: 0, 2: 1, 3: 2 };

export function simplifyMoves(moves) {
  const a = moves.slice();
  let changed = true;
  while (changed) {
    changed = false;
    // Commute: A B A -> B A A when B is the opposite face of A.
    for (let i = 0; i + 2 < a.length; i++) {
      const f0 = (a[i] / 3) | 0, f1 = (a[i + 1] / 3) | 0, f2 = (a[i + 2] / 3) | 0;
      if (f0 === f2 && OPPOSITE[f0] === f1) {
        const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t;
        changed = true;
      }
    }
    // Merge adjacent same-face turns.
    for (let i = 0; i + 1 < a.length; i++) {
      const f0 = (a[i] / 3) | 0, f1 = (a[i + 1] / 3) | 0;
      if (f0 === f1) {
        const q = (QUARTERS[a[i] % 3] + QUARTERS[a[i + 1] % 3]) % 4;
        if (q === 0) a.splice(i, 2);
        else a.splice(i, 2, f0 * 3 + POWER_OF_QUARTERS[q]);
        changed = true;
        break;
      }
    }
  }
  return a;
}
