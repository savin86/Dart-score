import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clipsFor, makeWav } from './voice.js';
import { CLIPS, RATE } from './voice-index.js';
import { spoken } from './rules.js';

const words = text => clipsFor(text).filter(p => typeof p === 'string');
const heard = text => words(text).join(' ').replace(/(\d)00 and (\d+)/g, (_, h, n) => String(h * 100 + Number(n)));
const complete = text => assert.equal(heard(text), text.toLowerCase().replace(/[.,:!]/g, ''), text);

test('each clip is in the voice file', () => {
  const size = readFileSync(new URL('./voice.bin', import.meta.url)).length;
  for (const [name, [start, length]] of Object.entries(CLIPS)) assert.ok(length > RATE / 5 && start + length <= size, name);
});

test('the recorded voice can say each text of the app', () => {
  for (let n = 0; n <= 501; n++) complete(`${n}. Next player. You need ${n}.`);
  for (let n = 0; n <= 20; n++) for (const m of [1, 2, 3]) complete(`${spoken({ n, m })}.`);
  for (const m of [1, 2]) complete(`${spoken({ n: 25, m })}.`);
  for (let n = 1; n <= 20; n++) complete(`no hit. Next player. Hit double ${n}. Hit ${n}`);
  for (let n = 0; n <= 9; n++) complete(`${n} ${n === 1 ? 'mark' : 'marks'}, 180 points.`);
  for (let n = 0; n <= 3; n++) complete(`${n} ${n === 1 ? 'hit' : 'hits'}. Hit Bull`);
  for (let n = 1; n <= 3; n++) complete(`now a killer, removed ${n} ${n === 1 ? 'life' : 'lives'}, lost ${n} ${n === 1 ? 'life' : 'lives'}, out.`);
  for (const text of ['Bust.', 'No score.', 'The game is won.', 'The leg is won.', 'The match is won.', 'Speech in silent mode is on', 'Speech is on']) complete(text);
});

test('full phrases and long numbers', () => {
  assert.deepEqual(words('triple 20. 100. Next player. You need 241.'), ['triple 20', '100', 'next player', 'you need', '200 and', '41']);
  assert.deepEqual(words('Hit double 7'), ['hit double 7']);
  assert.deepEqual(words('Unknown words 20'), ['20']);
});

test('the WAV file has the correct length and header', () => {
  const data = readFileSync(new URL('./voice.bin', import.meta.url));
  const wav = Buffer.from(makeWav(data, ['20', 0.5]));
  assert.equal(wav.length, 44 + (CLIPS['20'][1] + RATE / 2) * 2);
  assert.equal(wav.toString('latin1', 0, 4) + wav.toString('latin1', 8, 12), 'RIFFWAVE');
  assert.equal(wav.readUInt32LE(24), RATE);
  let loudest = 0;
  for (let i = 44; i < wav.length; i += 2) loudest = Math.max(loudest, Math.abs(wav.readInt16LE(i)));
  assert.ok(loudest > 8000);
});
