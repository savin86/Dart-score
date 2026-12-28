import test from 'node:test';
import assert from 'node:assert/strict';
import { replay, isBust, label, spoken, orderFrom, average } from './rules.js';

const T = n => ({ n, m: 3 }), D = n => ({ n, m: 2 }), S = n => ({ n, m: 1 });
const one = (start, doubleOut = false) => [{ start, doubleOut }];

test('a turn of three darts passes to the next player', () => {
  const g = replay([{ start: 501 }, { start: 301 }], [T(20), T(20), T(20)]);
  assert.deepEqual(g.left, [321, 301]);
  assert.equal(g.current, 1);
  assert.equal(g.last.score, 180);
});

test('a bust restores the score from the start of the turn', () => {
  const g = replay([{ start: 101 }, { start: 101 }], [T(20), T(20)]);
  assert.deepEqual(g.left, [101, 101]);
  assert.equal(g.current, 1);
  assert.equal(g.last.bust, true);
});

test('double rule', () => {
  assert.equal(isBust(21, S(20), true), true);
  assert.equal(isBust(20, S(20), true), true);
  assert.equal(isBust(20, D(10), true), false);
  assert.equal(isBust(50, D(25), true), false);
  assert.equal(isBust(20, S(20), false), false);
});

test('the winner stops the game', () => {
  const g = replay(one(101), [T(17), D(25), S(1), S(5)]);
  assert.equal(g.winner, 0);
  assert.equal(g.left[0], 0);
  assert.equal(g.turn.length, 2);
});

test('undo gives the earlier state', () => {
  const darts = [T(20), T(20), T(20)];
  assert.equal(replay(one(501), darts.slice(0, -1)).left[0], 381);
});

test('labels', () => {
  assert.deepEqual([T(20), D(25), S(25), { n: 0, m: 1 }].map(label), ['T20', 'Bull', '25', 'Miss']);
});

test('spoken darts', () => {
  assert.deepEqual([T(20), D(16), S(20), S(25), D(25), { n: 0, m: 1 }].map(spoken), ['triple 20', 'double 16', '20', '25', 'bull', 'miss']);
});

test('last turn of each player, with a bust, undo and a win', () => {
  const two = [{ start: 101 }, { start: 101 }], X = { n: 0, m: 1 };
  const darts = [T(20), X, X, S(20), S(20), S(20), T(20)];
  const show = list => replay(two, list).lasts.map(t => t && (t.bust ? 'bust' : t.score));
  assert.deepEqual(show([]), [null, null]);
  assert.deepEqual(show(darts), ['bust', 60]);
  assert.deepEqual(show(darts.slice(0, -1)), [60, 60]);
  assert.deepEqual(show(darts.slice(0, -2)), [60, null]);
  assert.deepEqual(show([...darts.slice(0, -1), S(1), D(20)]), [41, 60]);
});

test('order of play from the starter', () => {
  const list = ['A', 'B', 'C', 'D'];
  assert.equal(orderFrom(list, 2).join(''), 'CDAB');
  assert.equal(orderFrom(list, 0).join(''), 'ABCD');
  assert.equal(orderFrom(list, 3).join(''), 'DABC');
  assert.equal(list.join(''), 'ABCD');
});

test('darts and average of each player', () => {
  const X = { n: 0, m: 1 };
  const g = replay([{ start: 101 }, { start: 101 }, { start: 101 }], [T(20), S(1), X, T(20), T(20), X, X, X, D(20)]);
  assert.equal(g.winner, 0);
  assert.deepEqual(g.thrown, [4, 2, 3]);
  assert.equal(average(101 - g.left[0], g.thrown[0]), 75.75);
  // A bust gives no points, but its darts count.
  assert.equal(average(101 - g.left[1], g.thrown[1]), 0);
  assert.equal(average(0, 0), null);
});
