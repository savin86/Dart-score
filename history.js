// History, statistics and backup. No screen code here, so it can be tested.
import { value, isBust, average, orderFrom } from './rules.js';
import { suggest } from './finish.js';
import { allLegs, firstOrder } from './match.js';
import { MAX_PLAYERS, START_SCORES, parse } from './store.js';

export const TITLES = { x01: '301 and 501', clock: 'Around the Clock', cricket: 'Cricket', killer: 'Killer' };

// A saved dart is one number, to use less memory: 203 = T20, 252 = bull, 1 = miss.
export const encode = d => d.n * 10 + d.m;
export const decode = code => ({ n: Math.floor(code / 10), m: code % 10 });
function isDart(code) {
  if (!Number.isInteger(code) || code < 1) return false;
  const { n, m } = decode(code);
  return (n <= 20 && m >= 1 && m <= 3) || (n === 25 && (m === 1 || m === 2));
}

export function makeRecord(modeId, game, winner, date) {
  if (game.bestOf > 1) {
    // One record for the match. The players are in the order of leg 1.
    const legs = allLegs(game, winner);
    return {
      id: game.id,
      mode: modeId,
      date,
      players: firstOrder(game).map(p => ({ ...p })),
      options: { ...game.options },
      darts: [],
      winner: legs.at(-1).winner,
      bestOf: game.bestOf,
      legs: legs.map(leg => ({ darts: leg.darts.map(encode), winner: leg.winner })),
    };
  }
  return {
    id: game.id,
    mode: modeId,
    date,
    players: game.players.map(p => ({ ...p })),
    options: { ...game.options },
    darts: game.darts.map(encode),
    winner,
  };
}

function cleanRecord(r) {
  if (!r || typeof r !== 'object' || !Object.hasOwn(TITLES, r.mode) || r.id === undefined || r.id === null) return null;
  if (!Number.isFinite(r.date) || Number.isNaN(new Date(r.date).getTime())) return null;
  if (!Array.isArray(r.players) || !r.players.length || r.players.length > MAX_PLAYERS) return null;
  if (!r.players.every(p => p && typeof p.name === 'string' && p.name.trim())) return null;
  if (!Array.isArray(r.darts) || !r.darts.every(isDart)) return null;
  const isPlayer = i => Number.isInteger(i) && i >= 0 && i < r.players.length;
  if (!isPlayer(r.winner)) return null;
  const isMatch = r.legs !== undefined;
  if (isMatch && (r.mode !== 'x01' || ![3, 5].includes(r.bestOf) || !Array.isArray(r.legs) || !r.legs.length
    || !r.legs.every(leg => leg && isPlayer(leg.winner) && Array.isArray(leg.darts) && leg.darts.every(isDart)))) return null;
  return {
    id: String(r.id),
    mode: r.mode,
    date: r.date,
    players: r.players.map(p => ({
      id: String(p.id),
      name: p.name.trim().slice(0, 16),
      start: START_SCORES.includes(p.start) ? p.start : 501,
      doubleOut: p.doubleOut === true,
      ...(Number.isInteger(p.number) ? { number: p.number } : {}),
    })),
    options: r.options && typeof r.options === 'object' ? { ...r.options } : {},
    darts: [...r.darts],
    winner: r.winner,
    ...(isMatch ? { bestOf: r.bestOf, legs: r.legs.map(leg => ({ darts: [...leg.darts], winner: leg.winner })) } : {}),
  };
}

// Remove damaged and double records. The newest game is first.
export function cleanHistory(list) {
  if (!Array.isArray(list)) return [];
  const ids = new Set();
  return list.map(cleanRecord)
    .filter(r => r && !ids.has(r.id) && ids.add(r.id))
    .sort((a, b) => b.date - a.date);
}

export function parseHistory(text) {
  try { return cleanHistory(JSON.parse(text)); } catch { return []; }
}

// Legs won by each player of a match.
export const legsWon = record => record.players.map((_, i) => record.legs.filter(leg => leg.winner === i).length);

// The 301/501 numbers of a game, or of all legs of a match, for each player.
export function x01Numbers(record) {
  if (!record.legs) return legNumbers(record);
  const count = record.players.length;
  const total = record.players.map(() => ({ darts: 0, points: 0, high: 0, tries: 0, finishes: 0 }));
  record.legs.forEach((leg, k) => {
    legNumbers({ players: orderFrom(record.players, k % count), darts: leg.darts }).forEach((x, i) => {
      const t = total[(i + k) % count];
      for (const name of ['darts', 'points', 'tries', 'finishes']) t[name] += x[name];
      t.high = Math.max(t.high, x.high);
    });
  });
  return total;
}

// tries = darts at a finish: the best finish was one dart, or the dart was the finish.
function legNumbers(record) {
  const result = record.players.map(() => ({ darts: 0, points: 0, high: 0, tries: 0, finishes: 0 }));
  const left = record.players.map(p => p.start);
  let current = 0, thrown = 0, atStart = left[0];
  for (const code of record.darts) {
    const dart = decode(code), r = result[current], { doubleOut } = record.players[current];
    const bust = isBust(left[current], dart, doubleOut);
    const finished = !bust && left[current] === value(dart);
    if (finished || suggest(left[current], 3 - thrown, doubleOut)?.length === 1) r.tries++;
    r.darts++;
    thrown++;
    left[current] = bust ? atStart : left[current] - value(dart);
    if (finished || bust || thrown === 3) {
      const score = atStart - left[current];
      r.points += score;
      r.high = Math.max(r.high, score);
      if (finished) { r.finishes++; break; }
      current = (current + 1) % left.length;
      atStart = left[current];
      thrown = 0;
    }
  }
  return result;
}

// One result for each name. A game with one player does not count for games won.
export function statistics(history) {
  const all = new Map();
  for (const record of history) {
    const numbers = record.mode === 'x01' ? x01Numbers(record) : null;
    record.players.forEach((p, i) => {
      const key = p.name.toLowerCase();
      if (!all.has(key)) all.set(key, { name: p.name, played: 0, matches: 0, won: 0, darts: 0, points: 0, high: 0, tries: 0, finishes: 0 });
      const s = all.get(key);
      s.played++;
      if (record.players.length > 1) {
        s.matches++;
        if (record.winner === i) s.won++;
      }
      if (!numbers) return;
      const x = numbers[i];
      for (const name of ['darts', 'points', 'tries', 'finishes']) s[name] += x[name];
      s.high = Math.max(s.high, x.high);
    });
  }
  return [...all.values()]
    .map(s => ({
      ...s,
      average: average(s.points, s.darts),
      finishRate: s.tries ? s.finishes / s.tries * 100 : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function makeBackup(state, history, date) {
  return JSON.stringify({ app: 'dart-score', format: 1, date, state, history });
}

// Read a backup file. The result is null if the file is not a backup.
export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (data?.app !== 'dart-score' || data.format !== 1 || !data.state || !Array.isArray(data.history)) return null;
  return { state: parse(JSON.stringify(data.state)), history: cleanHistory(data.history) };
}

// Add the backup to the data. Nothing is removed. The settings come from the backup.
export function mergeBackup(state, history, backup) {
  const ids = new Set(history.map(r => r.id));
  const newGames = backup.history.filter(r => !ids.has(r.id));
  const players = [...state.players];
  let added = 0, skipped = 0;
  for (const p of backup.state.players) {
    if (players.some(other => other.name.toLowerCase() === p.name.toLowerCase())) continue;
    if (players.length >= MAX_PLAYERS) { skipped++; continue; }
    let { id } = p;
    while (players.some(other => other.id === id)) id += 'x';
    players.push({ ...p, id });
    added++;
  }
  return {
    players,
    settings: { ...backup.state.settings },
    history: [...history, ...newGames].sort((a, b) => b.date - a.date),
    games: newGames.length,
    added,
    skipped,
  };
}
