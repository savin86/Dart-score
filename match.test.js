import test from 'node:test';
import assert from 'node:assert/strict';
import { legsToWin, standing, nextLeg, previousLeg, newMatch, firstOrder, legResults } from './match.js';
import { replay } from './rules.js';

const names = game => game.players.map(p => p.name).join('');
const start = (list, bestOf) => ({ id: 'm', players: [...list].map(name => ({ name, start: 101 })), darts: [], legs: [], bestOf });
// Play legs. Each letter is the name of the leg winner.
function play(game, winners) {
  for (const name of winners) game = nextLeg(game, game.players.findIndex(p => p.name === name));
  return game;
}
const wins = (game, legWinner = null) => Object.fromEntries(standing(game, legWinner).wins.map((n, i) => [game.players[i].name, n]));

test('legs to win', () => assert.deepEqual([1, 3, 5].map(legsToWin), [1, 2, 3]));

test('the next player starts each leg', () => {
  const game = start('ABC', 5);
  assert.deepEqual([0, 1, 2, 3].map(n => names(play(game, 'AAAA'.slice(0, n)))), ['ABC', 'BCA', 'CAB', 'ABC']);
  assert.equal(firstOrder(play(game, 'BC')).map(p => p.name).join(''), 'ABC');
});

test('best of 3: two legs win the match', () => {
  const game = play(start('AB', 3), 'BA');
  assert.deepEqual(wins(game), { A: 1, B: 1 });
  assert.equal(standing(game, null).winner, null);
  assert.equal(names(game), 'AB');
  assert.equal(standing(game, 1).winner, 1);
  assert.deepEqual(wins(game, 1), { A: 1, B: 2 });
});

test('with 3 players a best of 3 can have more than 3 legs', () => {
  const game = play(start('ABC', 3), 'ABC');
  assert.deepEqual(wins(game), { A: 1, B: 1, C: 1 });
  assert.equal(standing(game, null).winner, null);
  assert.equal(standing(game, 2).winner, 2);
});

test('best of 5 needs three legs, and one leg is a usual game', () => {
  assert.equal(standing(play(start('AB', 5), 'A'), 1).winner, null);
  assert.equal(standing(play(start('AB', 5), 'AA'), 0).winner, 0);
  assert.equal(standing(start('AB', 1), 1).winner, 1);
  assert.equal(standing(start('AB', 1), null).winner, null);
});

test('undo goes back to the end of the leg before', () => {
  const first = { ...start('ABC', 3), darts: [{ n: 20, m: 1 }] };
  assert.deepEqual(previousLeg(nextLeg(first, 1)), first);
});

test('a new match starts with the next player', () => {
  const game = newMatch(play(start('ABC', 3), 'AB'), 'new');
  assert.equal(names(game), 'BCA');
  assert.deepEqual([game.id, game.legs, game.darts, game.bestOf], ['new', [], [], 3]);
  assert.equal(names(newMatch(start('AB', 1), 'x')), 'BA');
});

test('results of all legs stay with the correct player', () => {
  const T = n => ({ n, m: 3 }), S = n => ({ n, m: 1 }), D = n => ({ n, m: 2 }), X = { n: 0, m: 1 };
  let game = { ...start('AB', 3), darts: [T(20), S(1), X, X, X, X, D(20)] };
  game = { ...nextLeg(game, 0), darts: [S(20), X, X, T(20), S(1), D(20)] };
  assert.equal(names(game), 'BA');
  const totals = legResults(game, replay).map(list => [
    list.reduce((sum, { g, i }) => sum + 101 - g.left[i], 0), list.reduce((sum, { g, i }) => sum + g.thrown[i], 0)]);
  assert.deepEqual(totals, [[20, 6], [202, 7]]);
});
