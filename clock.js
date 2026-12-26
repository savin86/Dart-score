// Around the Clock rules. No screen code here, so it can be tested.
// Each player hits 1 to 20, then the bull. Any ring counts as one step.
export const STEPS = 21;

// The number to hit after a quantity of steps. 25 = bull, null = finished.
export const target = steps => steps >= STEPS ? null : steps === STEPS - 1 ? 25 : steps + 1;

export function targetLabel(steps) {
  const n = target(steps);
  if (n === null) return 'Done';
  return n === 25 ? 'Bull' : String(n);
}

// Calculate the game from the list of all darts. Undo = remove the last dart.
export function replayClock(players, darts) {
  const steps = players.map(() => 0);
  let current = 0, turn = [], hits = 0, winner = null, last = null;
  for (const dart of darts) {
    turn.push(dart);
    if (dart.n === target(steps[current])) { steps[current]++; hits++; }
    if (steps[current] === STEPS) { winner = current; break; }
    if (turn.length === 3) {
      last = { player: current, darts: turn, hits };
      current = (current + 1) % players.length;
      turn = [];
      hits = 0;
    }
  }
  return { steps, current, turn, hits, winner, last };
}
