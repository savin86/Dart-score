// Game screens for all games.
import { replay, label, value, spoken, orderFrom, average } from './rules.js';
import { replayClock, target, targetLabel } from './clock.js';
import { NUMBERS, replayCricket } from './cricket.js';
import { replayKiller } from './killer.js';
import { suggest, setUp } from './finish.js';
import { say, sayRecorded, hush } from './device.js';
import { confirmTap, disarm } from './confirm.js';
import { standing, nextLeg, previousLeg, newMatch, legResults } from './match.js';
import { TITLES } from './history.js';
import { addGame, removeGame } from './history-view.js';

// The best finish in 301 and 501 for the player who throws, or null.
function finish(g) {
  if (g.winner !== null) return null;
  return suggest(g.left[g.current], 3 - g.turn.length, game.players[g.current].doubleOut);
}

// One dart to prepare a finish, if there is no finish with the darts left.
function preparation(g) {
  if (g.winner !== null || finish(g)) return null;
  return setUp(g.left[g.current], game.players[g.current].doubleOut);
}

function nextDarts(g) {
  const advice = preparation(g);
  return advice ? [advice.dart] : finish(g);
}

const matchWinner = g => standing(game, g.winner).winner;

// The two lines of the guidance panel for 301 and 501.
function guidance(g) {
  if (g.winner !== null) {
    const { name } = game.players[g.winner];
    if (game.bestOf === 1) return { name, text: 'wins!', advice: '' };
    if (matchWinner(g) !== null) return { name, text: 'wins the match!', advice: '' };
    return { name, text: 'wins the leg!', advice: 'Tap "Next leg" to continue.' };
  }
  const darts = finish(g), prepare = preparation(g);
  let advice = '';
  if (darts) advice = `Finish: ${darts.map(label).join(', ')}`;
  else if (prepare) advice = `Set up: ${label(prepare.dart)} to leave ${prepare.leaves}`;
  return { name: game.players[g.current].name, text: `needs ${g.left[g.current]}`, advice };
}

// Each game has its own saved game, so one game does not replace a different game.
const MODES = {
  x01: {
    id: 'x01',
    title: TITLES.x01,
    key: 'dart-score:game',
    replay,
    about: p => p.name,
    playerFields: true,
    askStarter: true,
    matchPlay: true,
    score: (g, i) => g.left[i],
    total: g => g.turn.reduce((sum, d) => sum + value(d), 0),
    guide: guidance,
    targets: g => nextDarts(g)?.slice(0, 1) ?? null,
    hint: nextDarts,
    points: (g, i, player) => player.start - g.left[i],
    lastText: last => last.bust ? 'Bust' : last.score,
    sayResult: last => last.bust ? 'Bust' : last.score || 'No score',
    sayNext: g => `You need ${g.left[g.current]}.`,
  },
  clock: {
    id: 'clock',
    title: TITLES.clock,
    key: 'dart-score:game:clock',
    replay: replayClock,
    about: p => p.name,
    score: (g, i) => targetLabel(g.steps[i]),
    total: g => `+${g.hits}`,
    result: last => last.hits === 1 ? '1 hit' : `${last.hits} hits`,
    prompt: g => `hit ${targetLabel(g.steps[g.current])}`,
    targets: g => [{ n: target(g.steps[g.current]) }],
    sayNext: g => `Hit ${targetLabel(g.steps[g.current])}`,
  },
  cricket: {
    id: 'cricket',
    title: TITLES.cricket,
    key: 'dart-score:game:cricket',
    replay: replayCricket,
    // The options stay the same until the game ends.
    options: settings => ({ points: settings.cricketPoints }),
    note: settings => `Points: ${settings.cricketPoints ? 'on' : 'off'}. You can change this in Settings.`,
    about: p => p.name,
    drawScores: drawMarks,
    total: g => `+${g.hits}`,
    lastText: last => last.hits === 1 ? '1 mark' : `${last.hits} marks`,
    result: last => `${last.hits} ${last.hits === 1 ? 'mark' : 'marks'}${last.scored ? `, ${last.scored} points` : ''}`,
    prompt: () => 'throw',
    targets: g => g.useful.map(n => ({ n })),
  },
  killer: {
    id: 'killer',
    title: TITLES.killer,
    key: 'dart-score:game:killer',
    replay: replayKiller,
    minPlayers: 2,
    numbers: true,
    options: settings => ({ lives: settings.killerLives, selfHit: settings.killerSelfHit }),
    note: settings => `Each player must have a different number. Lives: ${settings.killerLives}. Own double removes a life: ${settings.killerSelfHit ? 'on' : 'off'}. You can change the lives and the own-double rule in Settings.`,
    about: p => p.name,
    drawScores: drawLives,
    total: g => g.removed ? `−${g.removed}` : '0',
    lastText: last => last.removed ? `−${last.removed}` : '0',
    result: last => {
      const parts = [];
      if (last.became) parts.push('now a killer');
      if (last.removed) parts.push(`removed ${last.removed} ${last.removed === 1 ? 'life' : 'lives'}`);
      if (last.out) parts.push('OUT');
      else if (last.own) parts.push(`lost ${last.own} ${last.own === 1 ? 'life' : 'lives'}`);
      return parts.join(', ') || 'no hit';
    },
    prompt: g => g.killer[g.current] ? 'hit a bright double' : `hit D${g.useful[0]}`,
    targets: g => g.useful.map(n => ({ n, m: 2 })),
    sayNext: g => g.killer[g.current] ? '' : `Hit double ${g.useful[0]}`,
  },
};
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
let mode = MODES.x01;
let game = null;
let show;
let settings;

const newId = () => String(Date.now());

function load() {
  try {
    const g = JSON.parse(localStorage.getItem(mode.key));
    if (g && Array.isArray(g.players) && g.players.length && Array.isArray(g.darts)) return { ...g, options: g.options ?? {}, id: g.id ?? newId(), bestOf: g.bestOf ?? 1, legs: g.legs ?? [] };
  } catch {}
  return null;
}
function store() {
  try {
    if (game) localStorage.setItem(mode.key, JSON.stringify(game));
    else localStorage.removeItem(mode.key);
  } catch {}
}

function svg(tag, attrs, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

// The treble and double rings are wider than on a real board, for easy taps.
function drawBoard() {
  const point = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)].join(' ');
  const segment = (dart, d, fill) => {
    const path = svg('path', { d, fill, stroke: '#d9d3c6', 'stroke-width': 1.5, 'data-n': dart.n, 'data-m': dart.m, role: 'button', 'aria-label': label(dart) });
    path.addEventListener('click', () => add(dart));
    $('board').append(path);
  };
  ORDER.forEach((n, i) => {
    const a = i * 18 - 9, b = a + 18, dark = i % 2 === 0;
    for (const [m, r1, r2] of [[1, 48, 94], [3, 94, 134], [1, 134, 162], [2, 162, 204]]) {
      const fill = m === 1 ? (dark ? '#1b1b1b' : '#efe4c8') : (dark ? '#b3342b' : '#1e7d4f');
      segment({ n, m }, `M ${point(r1, a)} L ${point(r2, a)} A ${r2} ${r2} 0 0 1 ${point(r2, b)} L ${point(r1, b)} A ${r1} ${r1} 0 0 0 ${point(r1, a)} Z`, fill);
    }
    const [x, y] = point(220, i * 18).split(' ');
    $('board').append(svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'number' }, n));
  });
  const circle = r => `M ${-r} 0 a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  segment({ n: 25, m: 1 }, circle(48), '#1e7d4f');
  segment({ n: 25, m: 2 }, circle(24), '#b3342b');
}

function add(dart) {
  if (!game || mode.replay(game.players, game.darts, game.options).winner !== null) return;
  game.darts.push(dart);
  store();
  draw();
  const { winner } = mode.replay(game.players, game.darts, game.options);
  // A match goes into the history when it is complete.
  if (winner !== null && standing(game, winner).winner !== null && !addGame(mode.id, game, winner)) {
    ($('message').querySelector('.advice') ?? $('message')).append(' The iPhone did not save the game in the history.');
  }
  if (settings.speech) announce(dart);
}

// Speak each dart. At the end of a turn, also speak the result and the next player.
function announce(dart) {
  if (settings.silentMode) sayRecorded(speechText(dart, () => 'Next player.', () => `The ${winKind()} is won.`));
  else say(speechText(dart, name => `Next: ${name}.`, name => winKind() === 'game' ? `${name} wins!` : `${name} wins the ${winKind()}!`));
}

function winKind() {
  if (game.bestOf === 1) return 'game';
  return matchWinner(mode.replay(game.players, game.darts, game.options)) === null ? 'leg' : 'match';
}

// Speak at the start of a 301 or 501 game.
function sayStart() {
  if (!settings.speech) return;
  const [first] = game.players, need = `You need ${first.start}.`;
  if (settings.silentMode) sayRecorded(need);
  else say(game.players.length > 1 ? `${first.name} starts. ${need}` : need);
}

// The recorded voice cannot say names, so the caller gives the words for them.
function speechText(dart, nextWords, winWords) {
  const g = mode.replay(game.players, game.darts, game.options);
  const parts = [`${spoken(dart)}.`];
  if (g.winner !== null) parts.push(winWords(game.players[g.winner].name));
  else if (!g.turn.length) {
    const result = mode.sayResult ? mode.sayResult(g.last) : mode.result(g.last).toLowerCase();
    const next = game.players.length > 1 ? nextWords(game.players[g.current].name) : '';
    parts.push(`${result}.`, next, mode.sayNext?.(g));
  }
  return parts.filter(Boolean).join(' ');
}

function span(className, textContent) {
  return Object.assign(document.createElement('span'), { className, textContent });
}

// The lines below the score, for example "Last: 60".
function lastTurn(g, i) {
  const last = g.lasts[i];
  const lines = [span('last', `Last: ${last ? (mode.lastText ?? mode.result)(last) : '–'}`)];
  if (game.bestOf > 1) lines.unshift(span('last legs', `Legs: ${standing(game, g.winner).wins[i]}`));
  // After a win, also show the numbers of the game. At the end of a match, they are for all legs.
  if (g.winner !== null) {
    const results = matchWinner(g) === null ? [{ g, i }] : legResults(game, (players, darts) => mode.replay(players, darts, game.options))[i];
    const sum = number => results.reduce((total, r) => total + number(r), 0);
    const darts = sum(r => r.g.thrown[r.i]);
    if (mode.points) {
      const points = sum(r => mode.points(r.g, r.i, game.players[i]));
      lines.push(span('last', `Average: ${average(points, darts)?.toFixed(1) ?? '–'}`));
    }
    lines.push(span('last', `Darts: ${darts}`));
  }
  return lines;
}

function drawBoxes(g) {
  return game.players.map((p, i) => {
    const box = span(i === (g.winner ?? g.current) ? 'score active' : 'score', '');
    box.append(span('name', p.name), span('left', mode.score(g, i)), ...lastTurn(g, i));
    return box;
  });
}

// Killer boxes: number, lives and status.
function drawLives(g) {
  return game.players.map((p, i) => {
    const lives = g.lives[i], total = game.options.lives;
    const box = span(i === (g.winner ?? g.current) ? 'score active' : 'score', '');
    box.classList.toggle('out', lives === 0);
    const dots = span('lives', '●'.repeat(lives) + '○'.repeat(total - lives));
    dots.setAttribute('role', 'img');
    dots.setAttribute('aria-label', `${lives} of ${total} lives`);
    box.append(span('name', p.name), span('left', p.number), dots,
      span('status', lives === 0 ? 'Out' : g.killer[i] ? 'Killer' : '–'), ...lastTurn(g, i));
    return box;
  });
}

// Cricket table: one row for each player. 1 mark = line, 2 marks = cross, 3 marks = cross in a circle.
function drawMarks(g) {
  const cell = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
  const table = cell('table', '', 'marks');
  const head = table.createTHead().insertRow();
  head.append(cell('th'));
  for (const n of NUMBERS) {
    const done = g.marks.every(m => m[n] === 3);
    head.append(cell('th', n === 25 ? 'Bull' : n, done ? 'done' : ''));
  }
  if (game.options.points) head.append(cell('th', 'Points', 'total-head'));
  const body = table.createTBody();
  game.players.forEach((p, i) => {
    const row = body.insertRow();
    if (i === (g.winner ?? g.current)) row.className = 'active';
    const who = cell('th');
    who.append(span('name', p.name), ...lastTurn(g, i));
    row.append(who);
    for (const n of NUMBERS) {
      const count = g.marks[i][n], td = cell('td');
      const mark = svg('svg', { viewBox: '-10 -10 20 20', role: 'img', 'aria-label': `${count} of 3` });
      if (count > 0) mark.append(svg('path', { d: 'M -5 5 L 5 -5' }));
      if (count > 1) mark.append(svg('path', { d: 'M -5 -5 L 5 5' }));
      if (count > 2) mark.append(svg('circle', { r: 8.5 }));
      td.append(mark);
      row.append(td);
    }
    if (game.options.points) row.append(cell('td', g.points[i], 'points'));
  });
  return [table];
}

// If the score area scrolls, put the player who throws in the middle of it.
function showActive() {
  const area = $('scores'), active = area.querySelector('.active');
  const a = area.getBoundingClientRect(), b = active.getBoundingClientRect();
  area.scrollTop += (b.top + b.bottom - a.top - a.bottom) / 2;
}

// 301 and 501 have a guidance panel. The other games have one message.
function drawMessage(g) {
  const panel = $('message');
  panel.classList.toggle('guide', Boolean(mode.guide));
  if (mode.guide) {
    const { name, text, advice } = mode.guide(g);
    const needs = span('needs', '');
    needs.append(span('who', name), ` ${text}`);
    panel.replaceChildren(needs, span('advice', advice));
    return;
  }
  const name = game.players[g.current].name;
  let message = `${name}: ${mode.prompt(g)}`;
  if (g.winner !== null) message = `${game.players[g.winner].name} wins!`;
  else if (g.last && !g.turn.length) {
    const who = game.players[g.last.player].name;
    message = `${who}: ${mode.result(g.last)} (${g.last.darts.map(label).join(', ')}). Next: ${name}`;
  }
  panel.textContent = message;
}

const title = () => game.bestOf > 1 ? `Best of ${game.bestOf}, leg ${game.legs.length + 1}` : mode.title;

function draw() {
  const g = mode.replay(game.players, game.darts, game.options);
  $('scores').replaceChildren(...(mode.drawScores ?? drawBoxes)(g));
  showActive();
  const hint = mode.hint?.(g) ?? [];
  $('slots').replaceChildren(...[0, 1, 2].map(i => {
    if (g.turn[i]) return span('slot', label(g.turn[i]));
    const next = hint[i - g.turn.length];
    return span(next ? 'slot hint' : 'slot', next ? label(next) : '–');
  }),
    span('total', mode.total(g)));
  drawMessage(g);
  // Make the targets bright when the game has them.
  const aim = g.winner === null ? mode.targets(g) : null;
  $('board').classList.toggle('aim', aim !== null);
  for (const path of $('board').querySelectorAll('path')) path.classList.toggle('target', Boolean(aim?.some(t => t.n === Number(path.dataset.n) && (!t.m || t.m === Number(path.dataset.m)))));
  $('miss').hidden = g.winner !== null;
  $('again').hidden = g.winner === null;
  $('again').textContent = g.winner !== null && matchWinner(g) === null ? 'Next leg' : 'Play again';
  // At the start of a leg, Undo goes back to the leg before it.
  $('undo').disabled = !game.darts.length && !game.legs.length;
}

export function initGames(state, showView, playerFields) {
  show = showView;
  settings = state.settings;
  drawBoard();

  const listPlayers = () => {
    // Random numbers for Killer, different for each player.
    const random = ORDER.map(n => [Math.random(), n]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);
    $('pick').replaceChildren(...state.players.map((p, i) => {
      const row = document.createElement('label');
      row.className = 'check';
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: p.id, checked: true });
      row.append(box, mode.about(p));
      if (mode.playerFields) {
        // The start score and the finish rule show only for a selected player.
        const fields = playerFields(p), item = document.createElement('div');
        item.className = 'pick-player';
        item.append(row, fields);
        box.addEventListener('change', () => { fields.hidden = !box.checked; });
        return item;
      }
      if (!mode.numbers) return row;
      const select = document.createElement('select');
      select.dataset.id = p.id;
      select.setAttribute('aria-label', `Number for ${p.name}`);
      select.append(...ORDER.map((_, n) => new Option(n + 1)));
      select.value = random[i];
      const line = document.createElement('div');
      line.className = 'pick-number';
      line.append(row, select);
      return line;
    }));
    $('start').disabled = !state.players.length;
    $('setup-note').textContent = state.players.length ? mode.note?.(state.settings) ?? '' : 'Add players first, on the Players screen.';
    $('resume').hidden = !game;
    $('match-row').hidden = !mode.matchPlay || !state.players.length;
    disarm($('start'));
  };

  for (const [name, m] of Object.entries(MODES)) {
    $(`play-${name}`).addEventListener('click', () => {
      mode = m;
      game = load();
      listPlayers();
      show('setup', mode.title);
    });
  }
  $('start').addEventListener('click', () => {
    const ids = [...$('pick').querySelectorAll('input:checked')].map(box => box.value);
    const players = state.players.filter(p => ids.includes(p.id)).map(p => ({ ...p }));
    if (players.length < (mode.minPlayers ?? 1)) {
      $('setup-note').textContent = mode.minPlayers ? 'Select two players or more.' : 'Select one player or more.';
      return;
    }
    if (mode.numbers) {
      for (const select of $('pick').querySelectorAll('select')) {
        const player = players.find(p => p.id === select.dataset.id);
        if (player) player.number = Number(select.value);
      }
      const same = players.find((p, i) => players.findIndex(other => other.number === p.number) !== i);
      if (same) { $('setup-note').textContent = `Two players have the number ${same.number}. Select a different number.`; return; }
    }
    // A second tap is necessary before an unfinished game is replaced.
    if (game && (game.darts.length || game.legs.length) && matchWinner(mode.replay(game.players, game.darts, game.options)) === null
      && !confirmTap($('start'), 'Tap again to replace the last game')) return;
    if (mode.askStarter && players.length > 1) askStarter(players);
    else begin(players);
  });

  const begin = players => {
    game = { id: newId(), players, darts: [], options: mode.options?.(state.settings), bestOf: mode.matchPlay ? Number($('best-of').value) : 1, legs: [] };
    store(); draw(); show('game', title()); showActive();
    if (mode.askStarter) sayStart();
  };

  // "Who starts?" The last game stays in memory until a starter is selected.
  let ready = [], flip = null;
  function askStarter(players) {
    ready = players;
    flip = null;
    $('starter-panel').hidden = true;
    for (const id of methods) $(id).removeAttribute('aria-pressed');
    show('starter', mode.title);
  }
  const methods = ['by-bull', 'by-coin', 'by-hand'];
  const button = (text, action) => {
    const node = Object.assign(document.createElement('button'), { type: 'button', className: 'wide', textContent: text });
    node.addEventListener('click', action);
    return node;
  };
  const showMethod = (id, text, buttons) => {
    for (const other of methods) $(other).setAttribute('aria-pressed', other === id);
    $('starter-text').textContent = text;
    $('starter-text').classList.toggle('starter-name', id === 'by-coin');
    $('starter-buttons').replaceChildren(...buttons);
    $('starter-panel').hidden = false;
  };
  const names = () => ready.map((p, i) => button(p.name, () => begin(orderFrom(ready, i))));
  $('by-bull').addEventListener('click', () => showMethod('by-bull', 'Each player throws 1 dart at the bull. Tap the name of the closest player.', names()));
  $('by-hand').addEventListener('click', () => showMethod('by-hand', 'Tap the name of the player who starts.', names()));
  $('by-coin').addEventListener('click', () => {
    // One flip for each game, so the result is fair.
    flip ??= Math.floor(Math.random() * ready.length);
    showMethod('by-coin', `${ready[flip].name} starts`, [button('Start game', () => begin(orderFrom(ready, flip)))]);
  });
  $('resume').addEventListener('click', () => { draw(); show('game', title()); showActive(); });
  $('miss').addEventListener('click', () => add({ n: 0, m: 1 }));
  $('undo').addEventListener('click', () => {
    hush();
    if (game.darts.length) { removeGame(game.id); game.darts.pop(); }
    else game = previousLeg(game);
    store(); draw(); $('title').textContent = title();
  });
  $('again').addEventListener('click', () => {
    const g = mode.replay(game.players, game.darts, game.options);
    game = matchWinner(g) === null ? nextLeg(game, g.winner) : newMatch(game, newId());
    store(); draw(); $('title').textContent = title();
    if (mode.askStarter) sayStart();
  });
  $('leave').addEventListener('click', () => { hush(); show('games'); });
}
