// Game screens for 301 and 501.
import { replay, label, value } from './rules.js';

const GAME_KEY = 'dart-score:game';
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
let game = null;
let show;

function load() {
  try {
    const g = JSON.parse(localStorage.getItem(GAME_KEY));
    if (g && Array.isArray(g.players) && g.players.length && Array.isArray(g.darts)) return g;
  } catch {}
  return null;
}
function store() {
  try {
    if (game) localStorage.setItem(GAME_KEY, JSON.stringify(game));
    else localStorage.removeItem(GAME_KEY);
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
    const path = svg('path', { d, fill, stroke: '#d9d3c6', 'stroke-width': 1.5, role: 'button', 'aria-label': label(dart) });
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
  if (!game || replay(game.players, game.darts).winner !== null) return;
  game.darts.push(dart);
  store();
  draw();
}

function span(className, textContent) {
  return Object.assign(document.createElement('span'), { className, textContent });
}

function draw() {
  const g = replay(game.players, game.darts);
  $('scores').replaceChildren(...game.players.map((p, i) => {
    const box = span(i === (g.winner ?? g.current) ? 'score active' : 'score', '');
    box.append(span('name', p.name), span('left', g.left[i]));
    return box;
  }));
  $('slots').replaceChildren(...[0, 1, 2].map(i => span('slot', g.turn[i] ? label(g.turn[i]) : '–')),
    span('total', g.turn.reduce((sum, d) => sum + value(d), 0)));
  const name = game.players[g.current].name;
  let message = `${name}: throw`;
  if (g.winner !== null) message = `${game.players[g.winner].name} wins!`;
  else if (g.last && !g.turn.length) {
    const who = game.players[g.last.player].name;
    message = `${who}: ${g.last.bust ? 'BUST' : g.last.score} (${g.last.darts.map(label).join(', ')}). Next: ${name}`;
  }
  $('message').textContent = message;
  $('miss').disabled = g.winner !== null;
  $('again').hidden = g.winner === null;
  $('undo').disabled = !game.darts.length;
}

export function initGames(state, showView) {
  show = showView;
  drawBoard();
  game = load();

  const listPlayers = () => {
    $('pick').replaceChildren(...state.players.map(p => {
      const row = document.createElement('label');
      row.className = 'check';
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: p.id, checked: true });
      row.append(box, `${p.name}: ${p.start}, ${p.doubleOut ? 'double to finish' : 'any finish'}`);
      return row;
    }));
    $('start').disabled = !state.players.length;
    $('setup-note').textContent = state.players.length ? '' : 'Add players first, on the Players screen.';
    $('resume').hidden = !game;
    $('start').textContent = 'Start a new game';
  };

  $('play-x01').addEventListener('click', () => { listPlayers(); show('setup'); });
  $('start').addEventListener('click', () => {
    const ids = [...$('pick').querySelectorAll('input:checked')].map(box => box.value);
    const players = state.players.filter(p => ids.includes(p.id)).map(p => ({ ...p }));
    if (!players.length) { $('setup-note').textContent = 'Select one player or more.'; return; }
    // A second tap is necessary before an unfinished game is replaced.
    if (game?.darts.length && replay(game.players, game.darts).winner === null && $('start').textContent !== 'Tap again to replace the last game') {
      $('start').textContent = 'Tap again to replace the last game';
      return;
    }
    game = { players, darts: [] };
    store(); draw(); show('game');
  });
  $('resume').addEventListener('click', () => { draw(); show('game'); });
  $('miss').addEventListener('click', () => add({ n: 0, m: 1 }));
  $('undo').addEventListener('click', () => { game.darts.pop(); store(); draw(); });
  $('again').addEventListener('click', () => { game.darts = []; game.players.push(game.players.shift()); store(); draw(); });
  $('leave').addEventListener('click', () => show('games'));
}
