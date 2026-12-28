import test from 'node:test';
import assert from 'node:assert/strict';
import { replayKiller } from './killer.js';

const S = n => ({ n, m: 1 }), D = n => ({ n, m: 2 }), T = n => ({ n, m: 3 }), X = S(0);
const two = [{ number: 5 }, { number: 7 }];
const three = [...two, { number: 9 }];
const miss = [X, X, X];

test('only the own double makes a killer', () => {
  assert.deepEqual(replayKiller(two, [S(5), T(5), D(7)]).killer, [false, false]);
  const g = replayKiller(two, [D(5)]);
  assert.deepEqual(g.killer, [true, false]);
  assert.deepEqual(g.lives, [3, 3]);
});

test('a player who is not a killer cannot remove a life', () => {
  assert.deepEqual(replayKiller(two, [D(7), D(7), D(7)]).lives, [3, 3]);
});

test('a killer removes one life with each double, also in the same turn', () => {
  const g = replayKiller(two, [D(5), D(7), S(7)]);
  assert.deepEqual(g.lives, [3, 2]);
  assert.equal(g.last.became, true);
  assert.equal(g.last.removed, 1);
  assert.equal(g.current, 1);
});

test('own double of a killer: the setting controls the life', () => {
  const darts = [D(5), D(5), X];
  assert.deepEqual(replayKiller(two, darts).lives, [3, 3]);
  const g = replayKiller(two, darts, { selfHit: true });
  assert.deepEqual(g.lives, [2, 3]);
  assert.equal(g.last.own, 1);
});

test('a player who has no lives does not throw, and more hits do not count', () => {
  const g = replayKiller(three, [D(5), D(7), D(7)], { lives: 1 });
  assert.deepEqual(g.lives, [1, 0, 1]);
  assert.equal(g.last.removed, 1);
  assert.equal(g.current, 2);
  assert.equal(replayKiller(three, [D(5), D(7), D(7), ...miss], { lives: 1 }).current, 0);
});

test('a killer who removes the last own life stops immediately', () => {
  const g = replayKiller(three, [D(5), D(5)], { lives: 1, selfHit: true });
  assert.equal(g.last.out, true);
  assert.equal(g.current, 1);
  assert.deepEqual(g.turn, []);
});

test('the last player with lives wins', () => {
  const g = replayKiller(two, [D(5), D(7), D(7), ...miss, D(7), X]);
  assert.equal(g.winner, 0);
  assert.equal(g.turn.length, 1);
  assert.equal(replayKiller(two, [D(5), D(5)], { lives: 1, selfHit: true }).winner, 1);
});

test('useful doubles: the own number first, then the other players with lives', () => {
  assert.deepEqual(replayKiller(three, []).useful, [5]);
  assert.deepEqual(replayKiller(three, [D(5)]).useful, [7, 9]);
  assert.deepEqual(replayKiller(three, [D(5), D(7)], { lives: 1 }).useful, [9]);
});

test('last turn of each player, also when the thrower does not win', () => {
  const darts = [D(5), D(7), D(7), ...miss];
  const show = (list, options) => replayKiller(two, list, options).lasts.map(t => t && t.removed);
  assert.deepEqual(show(darts), [2, 0]);
  assert.deepEqual(replayKiller(two, darts.slice(0, -1)).thrown, [3, 2]);
  assert.deepEqual(show(darts.slice(0, -1)), [2, null]);
  const g = replayKiller(two, [D(5), D(5)], { lives: 1, selfHit: true });
  assert.equal(g.winner, 1);
  assert.equal(g.lasts[0].out, true);
  assert.equal(g.lasts[1], null);
});
