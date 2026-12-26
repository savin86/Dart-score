import test from 'node:test';
import assert from 'node:assert/strict';
import { suggest } from './finish.js';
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
