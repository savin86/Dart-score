import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, makeRecord, parseHistory, x01Numbers, legsWon, statistics, makeBackup, readBackup, mergeBackup } from './history.js';
import { defaults, addPlayer, MAX_PLAYERS } from './store.js';

const T = n => ({ n, m: 3 }), D = n => ({ n, m: 2 }), S = n => ({ n, m: 1 }), X = S(0);
const A = { id: '1', name: 'A', start: 101, doubleOut: true }, B = { id: '2', name: 'B', start: 101, doubleOut: false };
const record = (darts, { id = 'g1', players = [A, B], winner = 0, mode = 'x01', date = 1000 } = {}) =>
  makeRecord(mode, { id, players, darts, options: {} }, winner, date);

test('a saved dart reads back unchanged', () => {
  for (const d of [T(20), D(25), S(25), S(1), X]) assert.deepEqual(decode(encode(d)), d);
});

test('a record reads back unchanged, and damaged records are removed', () => {
  const good = record([T(20), S(1), D(20)]);
  assert.deepEqual(parseHistory(JSON.stringify([good])), [good]);
  const bad = [null, {}, { ...good, mode: 'other' }, { ...good, mode: 'toString' }, { ...good, winner: 2 }, { ...good, darts: [264] },
    { ...good, darts: ['x'] }, { ...good, players: [] }, { ...good, date: 'x' }, { ...good, date: 1e300 }];
  assert.deepEqual(parseHistory(JSON.stringify([...bad, good, good])), [good]);
  assert.deepEqual(parseHistory('{oops'), []);
  assert.deepEqual(parseHistory(null), []);
});

test('301/501: points, highest turn and darts at a finish', () => {
  // A: 61 and a miss at 40, then a miss and D20. B: 60.
  const [a, b] = x01Numbers(record([T(20), S(1), X, S(20), S(20), S(20), S(0), D(20)]));
  assert.deepEqual(a, { darts: 5, points: 101, high: 61, tries: 3, finishes: 1 });
  assert.deepEqual(b, { darts: 3, points: 60, high: 60, tries: 0, finishes: 0 });
});

test('a bust gives no points, but its darts count', () => {
  const [a] = x01Numbers(record([T(20), T(20)]));
  assert.equal(a.points, 0);
  assert.equal(a.darts, 2);
});

test('a finish that was not the suggestion counts as a dart at a finish', () => {
  const [a] = x01Numbers(record([T(17), D(25)], { players: [A] }));
  assert.deepEqual([a.tries, a.finishes, a.high], [1, 1, 101]);
});

test('statistics for each name', () => {
  const list = [
    record([T(20), S(1), D(20)]),
    record([S(1)], { id: 'g2', mode: 'cricket', winner: 1, players: [{ ...A, id: '9', name: 'a' }, B] }),
    record([S(1)], { id: 'g3', mode: 'clock', players: [A] }),
  ];
  const [a, b] = statistics(list);
  assert.deepEqual([a.name, a.played, a.matches, a.won], ['A', 3, 2, 1]);
  assert.equal(a.average, 101);
  assert.equal(a.finishRate, 100);
  assert.deepEqual([b.played, b.won, b.average, b.finishRate], [2, 1, null, null]);
});

test('a backup goes to an empty phone', () => {
  const state = defaults();
  addPlayer(state, 'A', '1');
  state.settings.killerLives = 5;
  const history = [record([T(20), S(1), D(20)])];
  const result = mergeBackup(defaults(), [], readBackup(makeBackup(state, history, 1)));
  assert.deepEqual(result.players, state.players);
  assert.deepEqual(result.settings, state.settings);
  assert.deepEqual(result.history, history);
});

test('import removes nothing and adds no doubles', () => {
  const state = defaults();
  addPlayer(state, 'A', '1');
  const other = defaults();
  addPlayer(other, 'a', '5');
  addPlayer(other, 'C', '1');
  const mine = [record([S(1)], { date: 1 })];
  const backup = readBackup(makeBackup(other, [record([S(1)], { date: 1 }), record([S(2)], { id: 'g2', date: 2 })], 1));
  const result = mergeBackup(state, mine, backup);
  assert.deepEqual(result.players.map(p => p.name), ['A', 'C']);
  assert.notEqual(result.players[0].id, result.players[1].id);
  assert.deepEqual(result.history.map(r => r.id), ['g2', 'g1']);
  assert.deepEqual([result.games, result.added, result.skipped], [1, 1, 0]);
});

test('import keeps the player limit', () => {
  const state = defaults();
  for (let i = 0; i < MAX_PLAYERS; i++) addPlayer(state, `P${i}`, String(i));
  const other = defaults();
  addPlayer(other, 'New', '99');
  const result = mergeBackup(state, [], readBackup(makeBackup(other, [], 1)));
  assert.equal(result.players.length, MAX_PLAYERS);
  assert.equal(result.skipped, 1);
});

test('a file that is not a backup is refused', () => {
  for (const text of ['', '{}', 'null', '[]', '{"app":"other"}']) assert.equal(readBackup(text), null);
});

test('a match is one record, and the numbers use all legs', () => {
  const player = name => ({ id: name, name, start: 101, doubleOut: false });
  // Leg 1 (A, B): A wins. Leg 2 (B, A): B wins. Leg 3 (A, B): A wins.
  const win = [T(20), S(1), D(20)];
  const game = { id: 'm', bestOf: 3, options: {}, players: [player('A'), player('B')], darts: win, legs: [{ darts: win, winner: 0 }, { darts: [T(17), D(25)], winner: 1 }] };
  const saved = makeRecord('x01', game, 0, 5);
  assert.deepEqual([saved.players.map(p => p.name).join(''), saved.winner, saved.legs.length], ['AB', 0, 3]);
  assert.deepEqual(legsWon(saved), [2, 1]);
  assert.deepEqual(parseHistory(JSON.stringify([saved])), [saved]);
  const [a, b] = statistics([saved]);
  assert.deepEqual([a.played, a.matches, a.won, a.darts, a.points, a.high, a.finishes], [1, 1, 1, 6, 202, 101, 2]);
  assert.deepEqual([b.played, b.matches, b.won, b.darts, b.points], [1, 1, 0, 2, 101]);
  // The match ends in leg 2: the order of play is B, A, but the record has the order of leg 1.
  const short = makeRecord('x01', { ...game, players: [player('B'), player('A')], legs: game.legs.slice(0, 1) }, 1, 5);
  assert.deepEqual([short.players.map(p => p.name).join(''), short.winner], ['AB', 0]);
  const bad = [{ ...saved, legs: [] }, { ...saved, bestOf: 4 }, { ...saved, mode: 'clock' }, { ...saved, legs: [{ darts: [999], winner: 0 }] }, { ...saved, legs: [{ darts: [], winner: 7 }] }, { ...saved, legs: 'x' }];
  assert.deepEqual(parseHistory(JSON.stringify(bad)), []);
});
