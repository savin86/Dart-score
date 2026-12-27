import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, defaults, addPlayer } from './store.js';

test('damaged data gives the defaults', () => {
  assert.deepEqual(parse('{oops'), defaults());
  assert.deepEqual(parse(null), defaults());
});

test('silent mode is off in old saved data', () => {
  assert.equal(parse('{"settings":{"speech":true}}').settings.silentMode, false);
});

test('players are added with limits', () => {
  const s = defaults();
  assert.equal(addPlayer(s, '  A  ', '1'), '');
  assert.equal(s.players[0].name, 'A');
  assert.notEqual(addPlayer(s, 'a', '2'), '');
  assert.notEqual(addPlayer(s, '   ', '3'), '');
  for (let i = 2; i <= 8; i++) assert.equal(addPlayer(s, `P${i}`, String(i)), '');
  assert.notEqual(addPlayer(s, 'Nine', '9'), '');
});

test('saved data reads back unchanged', () => {
  const s = defaults();
  addPlayer(s, 'A', '1');
  s.players[0].start = 101;
  s.players[0].doubleOut = true;
  s.settings.killerLives = 5;
  s.settings.speech = false;
  s.settings.silentMode = true;
  s.settings.keepAwake = false;
  assert.deepEqual(parse(JSON.stringify(s)), s);
});
