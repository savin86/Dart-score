// Finish suggestions for 301 and 501. No screen code here, so it can be tested.
import { value } from './rules.js';

const DARTS = [];
for (let n = 20; n >= 1; n--) for (const m of [1, 2, 3]) DARTS.push({ n, m });
DARTS.push({ n: 25, m: 1 }, { n: 25, m: 2 });

// A lower cost is better. Each dart adds 2, so a short finish is better if the darts are equally easy.
const small = d => (25 - d.n) / 100;
const GOOD_DOUBLES = { 20: 0, 16: 0.15, 18: 0.5, 12: 0.5, 10: 0.5, 8: 0.2, 4: 0.5, 14: 1, 6: 1, 2: 1, 25: 6 };

function setupCost(d) {
  if (d.n === 25) return 2 + 3 * d.m;
  return 2 + [1, 5, 3][d.m - 1] + small(d) * (d.m === 3 ? 4 : 1);
}
// With the rule "any segment", singles are much easier than doubles and trebles.
function anyCost(d) {
  if (d.n === 25) return d.m === 1 ? 5 : 12;
  return (d.m === 1 ? 2 : 9) + small(d) * (d.m === 1 ? 1 : 4);
}

// The best darts to get from `left` to 0 with `count` darts or fewer, or null.
// Keep each answer, because the statistics ask the same questions many times.
const known = new Map();
export function suggest(left, count, doubleOut) {
  const key = `${left} ${count} ${Boolean(doubleOut)}`;
  if (!known.has(key)) known.set(key, search(left, count, doubleOut));
  return known.get(key)?.slice() ?? null;
}

function search(left, count, doubleOut) {
  let best = null, bestCost = Infinity;
  const step = (rest, route, cost, from) => {
    for (const d of DARTS) {
      if (value(d) !== rest || (doubleOut && d.m !== 2)) continue;
      const total = cost + (doubleOut ? 2 + (GOOD_DOUBLES[d.n] ?? 2) : anyCost(d));
      if (total < bestCost) { best = [...route, d]; bestCost = total; }
    }
    if (route.length + 1 >= count) return;
    // Start at the last dart, so each group of darts is examined one time.
    for (let i = from; i < DARTS.length; i++) {
      const d = DARTS[i];
      if (value(d) < rest) step(rest - value(d), [...route, d], cost + (doubleOut ? setupCost(d) : anyCost(d)), i);
    }
  };
  if (left > 0 && left <= 60 * count) step(left, [], 0, 0);
  if (!best) return null;
  // Throw the high darts first. With the double rule, the double stays last.
  const last = doubleOut ? [best.pop()] : [];
  return [...best.sort((a, b) => value(b) - value(a)), ...last];
}

// One dart that prepares a finish, for a score that has no finish with the darts left.
// The result is { dart, leaves }, or null if the score is more than 230.
const GOOD_LEAVES = [32, 40, 16, 36, 24, 20, 8];
export function setUp(left, doubleOut) {
  if (left > 230 || left < 2) return null;
  const advise = (n, m) => ({ dart: { n, m }, leaves: left - n * m });
  // Singles are easier, so examine all singles before the trebles.
  for (const m of [1, 3]) {
    if (doubleOut) {
      for (const leaves of GOOD_LEAVES) {
        const n = (left - leaves) / m;
        if (Number.isInteger(n) && n >= 1 && n <= 20) return advise(n, m);
      }
    } else {
      for (let n = 20; n >= 1; n--) if (left - n * m >= 1 && left - n * m <= 20) return advise(n, m);
    }
  }
  // Leave the highest even number.
  if (doubleOut && left < 62) return advise(left % 2 ? 1 : 2, 1);
  return advise(20, 3);
}
