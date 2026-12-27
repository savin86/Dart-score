import test from 'node:test';
import assert from 'node:assert/strict';
import { suggest, setUp } from './finish.js';
import { label, value, isBust } from './rules.js';

const text = (...args) => suggest(...args)?.map(label).join(' ') ?? null;

test('double rule: usual finishes', () => {
  assert.equal(text(40, 3, true), 'D20');
  assert.equal(text(60, 3, true), 'S20 D20');
  assert.equal(text(100, 3, true), 'T20 D20');
  assert.equal(text(170, 3, true), 'T20 T20 Bull');
  assert.equal(text(50, 3, true), 'S10 D20');
  assert.equal(text(50, 1, true), 'Bull');
  assert.equal(text(3, 3, true), 'S1 D1');
});

test('double rule: scores without a finish', () => {
  for (const left of [1, 159, 162, 163, 165, 166, 168, 169, 171, 180, 501]) assert.equal(text(left, 3, true), null);
  assert.equal(text(41, 1, true), null);
  assert.equal(text(111, 2, true), null);
});

test('any segment: singles are first', () => {
  assert.equal(text(20, 3, false), 'S20');
  assert.equal(text(40, 3, false), 'S20 S20');
  assert.equal(text(40, 1, false), 'D20');
  assert.equal(text(57, 3, false), 'S20 S20 S17');
  assert.equal(text(180, 3, false), 'T20 T20 T20');
  assert.equal(text(179, 3, false), null);
});

test('each suggestion is a correct finish, and no possible finish is absent', () => {
  const all = [0, 25, 50];
  for (let n = 1; n <= 20; n++) all.push(n, 2 * n, 3 * n);
  for (const doubleOut of [true, false]) {
    const ends = doubleOut ? [50, ...Array.from({ length: 20 }, (_, i) => 2 * i + 2)] : all;
    let possible = new Set(ends);
    for (const count of [1, 2, 3]) {
      if (count > 1) possible = new Set([...possible].flatMap(p => all.map(v => p + v)));
      for (let left = 1; left <= 181; left++) {
        const darts = suggest(left, count, doubleOut);
        assert.equal(darts !== null, possible.has(left), `${left} with ${count}`);
        if (!darts) continue;
        assert.ok(darts.length <= count);
        let rest = left;
        for (const d of darts) { assert.equal(isBust(rest, d, doubleOut), false); rest -= value(d); }
        assert.equal(rest, 0);
      }
    }
  }
});

test('set-up advice', () => {
  const cases = [
    [100, 1, true, 'T20', 40], [70, 1, true, 'T10', 40], [45, 1, true, 'S13', 32], [7, 1, true, 'S1', 6],
    [171, 3, true, 'T20', 111], [229, 3, true, 'T20', 169], [90, 1, false, 'T20', 30], [23, 1, false, 'S20', 3],
    // Singles are before trebles.
    [53, 1, true, 'S13', 40], [56, 1, true, 'S16', 40], [59, 1, true, 'S19', 40], [70, 1, false, 'T20', 10],
  ];
  for (const [left, count, doubleOut, dart, leaves] of cases) {
    assert.equal(suggest(left, count, doubleOut), null, `${left} has no finish`);
    const advice = setUp(left, doubleOut);
    assert.deepEqual([label(advice.dart), advice.leaves], [dart, leaves], String(left));
  }
  assert.equal(setUp(231, true), null);
  assert.equal(setUp(231, false), null);
});

test('set-up advice is always safe, and is not a double or the bull', () => {
  for (const doubleOut of [true, false]) for (const count of [1, 2, 3]) for (let left = 2; left <= 230; left++) {
    if (suggest(left, count, doubleOut)) continue;
    const { dart, leaves } = setUp(left, doubleOut);
    assert.ok(dart.m !== 2 && dart.n !== 25);
    assert.equal(leaves, left - value(dart));
    assert.ok(leaves >= (doubleOut ? 2 : 1), `${left}`);
  }
});
