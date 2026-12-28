import test from 'node:test';
import assert from 'node:assert/strict';
import { replayClock, target, targetLabel } from './clock.js';

const S = n => ({ n, m: 1 }), D = n => ({ n, m: 2 }), T = n => ({ n, m: 3 });
const to20 = Array.from({ length: 20 }, (_, i) => S(i + 1));

test('the targets are 1 to 20, then the bull', () => {
  assert.deepEqual([0, 19, 20, 21].map(target), [1, 20, 25, null]);
  assert.deepEqual([0, 19, 20, 21].map(targetLabel), ['1', '20', 'Bull', 'Done']);
});

test('any ring counts as one step', () => {
  const g = replayClock([{}], [T(1), D(2), S(3)]);
  assert.deepEqual(g.steps, [3]);
  assert.equal(g.last.hits, 3);
});

test('a miss or a wrong number does not count', () => {
  assert.deepEqual(replayClock([{}], [S(0), S(2), S(1)]).steps, [1]);
});

test('three darts pass the turn, and each player keeps their own target', () => {
  const g = replayClock([{}, {}], [S(1), S(2), S(3), S(1), S(5)]);
  assert.deepEqual(g.steps, [3, 1]);
  assert.equal(g.current, 1);
  assert.equal(g.hits, 1);
  assert.equal(replayClock([{}, {}], [S(1), S(2), S(3), S(1), S(5), S(5)]).current, 0);
});

test('each part of the bull wins, and the winner stops the game', () => {
  for (const bull of [S(25), D(25)]) {
    const g = replayClock([{}], [...to20, bull, S(1)]);
    assert.equal(g.winner, 0);
    assert.deepEqual(g.steps, [21]);
    assert.equal(g.turn.length, 3);
  }
  assert.equal(replayClock([{}], to20).winner, null);
});

test('last turn of each player', () => {
  const darts = [S(1), S(2), S(5), S(9), S(9), S(9)];
  const show = list => replayClock([{}, {}], list).lasts.map(t => t && t.hits);
  assert.deepEqual(show(darts), [2, 0]);
  assert.deepEqual(replayClock([{}, {}], darts.slice(0, -1)).thrown, [3, 2]);
  assert.deepEqual(show(darts.slice(0, -1)), [2, null]);
  assert.deepEqual(replayClock([{}], [...to20, S(25)]).lasts.map(t => t.hits), [3]);
});
