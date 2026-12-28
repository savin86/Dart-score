// X01 rules. No screen code here, so it can be tested.
// A dart is { n, m }: n = 1 to 20, 25 (bull) or 0 (miss); m = 1, 2 or 3.
export const value = d => d.n * d.m;

export function label(d) {
  if (d.n === 0) return 'Miss';
  if (d.n === 25) return d.m === 2 ? 'Bull' : '25';
  return 'SDT'[d.m - 1] + d.n;
}

// The words for speech.
export function spoken(d) {
  if (d.n === 0) return 'miss';
  if (d.n === 25) return d.m === 2 ? 'bull' : '25';
  return ['', 'double ', 'triple '][d.m - 1] + d.n;
}

export function isBust(left, dart, doubleOut) {
  const after = left - value(dart);
  if (after < 0) return true;
  if (!doubleOut) return false;
  return after === 1 || (after === 0 && dart.m !== 2);
}

// Calculate the game from the list of all darts. Undo = remove the last dart.
export function replay(players, darts) {
  const left = players.map(p => p.start);
  let current = 0, turn = [], atStart = left[0], winner = null, last = null;
  const lasts = players.map(() => null); // the last complete turn of each player
  const thrown = players.map(() => 0); // the number of darts of each player
  for (const dart of darts) {
    if (winner !== null) break;
    const bust = isBust(left[current], dart, players[current].doubleOut);
    turn.push(dart);
    thrown[current]++;
    if (!bust) left[current] -= value(dart);
    if (!bust && left[current] === 0) {
      winner = current;
      lasts[current] = { player: current, darts: turn, bust, score: atStart };
      break;
    }
    if (bust || turn.length === 3) {
      if (bust) left[current] = atStart;
      last = lasts[current] = { player: current, darts: turn, bust, score: atStart - left[current] };
      current = (current + 1) % players.length;
      atStart = left[current];
      turn = [];
    }
  }
  return { left, current, turn, winner, last, lasts, thrown };
}

// Points for each 3 darts, or null before the first dart.
export const average = (points, darts) => darts ? points / darts * 3 : null;

// Keep the list order and begin at the starter. Example: C, D, A, B.
export const orderFrom = (players, starter) => [...players.slice(starter), ...players.slice(0, starter)];
