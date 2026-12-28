// Killer rules. No screen code here, so it can be tested.
// Each player has a different number. The own double makes a player a killer.
// A killer hits the doubles of the other players to remove their lives.

// Calculate the game from the list of all darts. Undo = remove the last dart.
export function replayKiller(players, darts, { lives: startLives = 3, selfHit = false } = {}) {
  const lives = players.map(() => startLives);
  const killer = players.map(() => false);
  const newTurn = () => ({ darts: [], became: false, removed: 0, own: 0 });
  let current = 0, now = newTurn(), winner = null, last = null;
  const lasts = players.map(() => null); // the last complete turn of each player
  const thrown = players.map(() => 0); // the number of darts of each player

  for (const dart of darts) {
    now.darts.push(dart);
    thrown[current]++;
    const hit = dart.m === 2 ? players.findIndex(p => p.number === dart.n) : -1;
    if (hit === current) {
      if (!killer[current]) { killer[current] = true; now.became = true; }
      else if (selfHit) { lives[current]--; now.own++; }
    } else if (hit >= 0 && killer[current] && lives[hit] > 0) {
      lives[hit]--;
      now.removed++;
    }
    const alive = lives.flatMap((n, i) => n > 0 ? [i] : []);
    if (alive.length === 1) {
      winner = alive[0];
      lasts[current] = { player: current, ...now, out: lives[current] === 0 };
      break;
    }
    // A player who has no lives stops immediately.
    if (now.darts.length === 3 || lives[current] === 0) {
      last = lasts[current] = { player: current, ...now, out: lives[current] === 0 };
      do current = (current + 1) % players.length; while (lives[current] === 0);
      now = newTurn();
    }
  }
  // The numbers whose doubles are useful for the current player.
  const useful = killer[current]
    ? players.filter((_, i) => i !== current && lives[i] > 0).map(p => p.number)
    : [players[current].number];
  return { lives, killer, current, turn: now.darts, removed: now.removed, winner, last, lasts, thrown, useful };
}
