// Cricket rules. No screen code here, so it can be tested.
// Three marks close a number. A double = 2 marks, a treble = 3 marks.
export const NUMBERS = [20, 19, 18, 17, 16, 15, 25];
const CLOSED = 3;

// Calculate the game from the list of all darts. Undo = remove the last dart.
// With points: marks after a number is closed give points, while a different player has it open.
export function replayCricket(players, darts, { points: usePoints = true } = {}) {
  const marks = players.map(() => Object.fromEntries(NUMBERS.map(n => [n, 0])));
  const points = players.map(() => 0);
  let current = 0, turn = [], hits = 0, scored = 0, winner = null, last = null;
  const lasts = players.map(() => null); // the last complete turn of each player
  const thrown = players.map(() => 0); // the number of darts of each player

  const open = (player, n) => marks[player][n] < CLOSED;
  const canScore = (player, n) => usePoints && players.some((_, i) => i !== player && open(i, n));

  for (const dart of darts) {
    turn.push(dart);
    thrown[current]++;
    if (NUMBERS.includes(dart.n)) {
      const closing = Math.min(dart.m, CLOSED - marks[current][dart.n]);
      marks[current][dart.n] += closing;
      hits += closing;
      const extra = dart.m - closing;
      if (extra && canScore(current, dart.n)) {
        points[current] += extra * dart.n;
        scored += extra * dart.n;
        hits += extra;
      }
    }
    // The winner has all numbers closed, and no player has more points.
    if (NUMBERS.every(n => !open(current, n)) && points[current] === Math.max(...points)) {
      winner = current;
      lasts[current] = { player: current, darts: turn, hits, scored };
      break;
    }
    if (turn.length === 3) {
      last = lasts[current] = { player: current, darts: turn, hits, scored };
      current = (current + 1) % players.length;
      turn = [];
      hits = 0;
      scored = 0;
    }
  }
  // The numbers that are useful for the current player.
  const useful = NUMBERS.filter(n => open(current, n) || canScore(current, n));
  return { marks, points, current, turn, hits, scored, winner, last, lasts, thrown, useful };
}
