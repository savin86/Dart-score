import test from 'node:test';
import assert from 'node:assert/strict';
import { replayCricket } from './cricket.js';

const S = n => ({ n, m: 1 }), D = n => ({ n, m: 2 }), T = n => ({ n, m: 3 }), X = S(0);
const two = [{}, {}];
const miss = [X, X, X];
const closeAll = [T(20), T(19), T(18), ...miss, T(17), T(16), T(15), ...miss, D(25), S(25)];

test('single, double and treble give 1, 2 and 3 marks', () => {
  const g = replayCricket(two, [S(20), D(19), T(18)]);
  assert.deepEqual([20, 19, 18].map(n => g.marks[0][n]), [1, 2, 3]);
  assert.equal(g.last.hits, 6);
  assert.equal(g.current, 1);
});

test('numbers below 15 and a miss do not count', () => {
  const g = replayCricket(two, [T(14), S(1), X]);
  assert.equal(g.last.hits, 0);
  assert.deepEqual(g.points, [0, 0]);
});

test('extra marks give points while a different player has the number open', () => {
  const g = replayCricket(two, [D(20), T(20), S(20)]);
  assert.equal(g.marks[0][20], 3);
  assert.deepEqual(g.points, [60, 0]);
  assert.equal(g.last.scored, 60);
});

test('no points when all other players have the number closed', () => {
  const darts = [T(20), X, X, T(20), S(20), X, S(20)];
  assert.deepEqual(replayCricket(two, darts).points, [0, 0]);
  assert.deepEqual(replayCricket([{}, {}, {}], [T(20), X, X, T(20), S(20), X]).points, [0, 20, 0]);
});

test('the bull: 25 gives 1 mark, the inner bull gives 2 marks', () => {
  const g = replayCricket(two, [S(25), D(25), D(25)]);
  assert.equal(g.marks[0][25], 3);
  assert.deepEqual(g.points, [50, 0]);
});

test('points off: extra marks give nothing', () => {
  const g = replayCricket(two, [T(20), T(20), X], { points: false });
  assert.deepEqual(g.points, [0, 0]);
  assert.equal(g.last.hits, 3);
});

test('the first player with all numbers closed wins, if the points are equal or more', () => {
  const g = replayCricket(two, [...closeAll, S(20)]);
  assert.equal(g.winner, 0);
  assert.equal(g.turn.length, 2);
  assert.equal(replayCricket(two, closeAll.slice(0, -1)).winner, null);
});

test('a player with fewer points must score before the win', () => {
  // Player 2 closes 20 and gets 60 points before player 1 closes 20.
  const start = [T(19), T(18), T(17), T(20), T(20), X, T(16), T(15), T(20), ...miss, D(25), S(25)];
  const g = replayCricket(two, start);
  assert.equal(g.winner, null);
  assert.deepEqual(g.useful, [19, 18, 17, 16, 15, 25]);
  const more = [...start, T(19), ...miss, S(19)];
  assert.deepEqual(replayCricket(two, more).points, [76, 60]);
  assert.equal(replayCricket(two, more).winner, 0);
  assert.equal(replayCricket(two, start, { points: false }).winner, 0);
});

test('one player can play alone', () => {
  const g = replayCricket([{}], [T(20), T(20), T(19), T(18), T(17), T(16), T(15), D(25), D(25)]);
  assert.deepEqual(g.points, [0]);
  assert.equal(g.winner, 0);
});

test('last turn of each player', () => {
  const darts = [T(20), S(20), X, D(19), X, X];
  const show = list => replayCricket(two, list).lasts.map(t => t && [t.hits, t.scored]);
  assert.deepEqual(show(darts), [[4, 20], [2, 0]]);
  assert.deepEqual(replayCricket(two, darts.slice(0, -1)).thrown, [3, 2]);
  assert.deepEqual(show(darts.slice(0, -1)), [[4, 20], null]);
  assert.deepEqual(show(closeAll), [[3, 0], [0, 0]]);
});
