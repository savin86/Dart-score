import { KEY, START_SCORES, parse, addPlayer } from './store.js';
import { initGames } from './game.js';

export const VERSION = '0.2.0';
const $ = id => document.getElementById(id);

let saved = null;
try { saved = localStorage.getItem(KEY); } catch {}
const state = parse(saved);

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { $('player-note').textContent = 'The iPhone did not save the data.'; }
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Games
const games = [['Around the Clock', 3], ['Cricket', 4], ['Killer', 5]];
for (const [name, stage] of games) {
  $('games').append(el('li', {}, el('h2', { textContent: name }), el('span', { className: 'note', textContent: `Available in stage ${stage}` })));
}

// Players
function choice(label, options, value, onChange) {
  const select = el('select', {}, ...options.map(([v, text]) => el('option', { value: v, textContent: text })));
  select.value = value;
  select.addEventListener('change', () => { onChange(select.value); save(); });
  return el('label', {}, label, select);
}

function drawPlayers() {
  $('players').replaceChildren(...state.players.map(p => {
    const remove = el('button', { type: 'button', className: 'remove', textContent: 'Remove' });
    remove.addEventListener('click', () => {
      // Two taps, to prevent an accidental removal.
      if (remove.textContent === 'Remove') { remove.textContent = 'Tap again'; return; }
      state.players = state.players.filter(other => other !== p);
      save();
      drawPlayers();
    });
    return el('li', {},
      el('div', { className: 'head' }, el('h2', { textContent: p.name }), remove),
      el('div', { className: 'pair' },
        choice('Start score', START_SCORES.map(n => [n, n]), p.start, v => { p.start = Number(v); }),
        choice('Finish rule', [['any', 'Any segment'], ['double', 'Double']], p.doubleOut ? 'double' : 'any', v => { p.doubleOut = v === 'double'; })));
  }));
}

$('add-form').addEventListener('submit', event => {
  event.preventDefault();
  const problem = addPlayer(state, $('new-name').value, String(Date.now()));
  $('player-note').textContent = problem;
  if (problem) return;
  $('new-name').value = '';
  save();
  drawPlayers();
});
drawPlayers();

// Settings
for (const id of ['cricketPoints', 'killerSelfHit']) {
  $(id).checked = state.settings[id];
  $(id).addEventListener('change', () => { state.settings[id] = $(id).checked; save(); });
}
$('killerLives').value = state.settings.killerLives;
$('killerLives').addEventListener('change', () => { state.settings.killerLives = Number($('killerLives').value); save(); });
$('version').textContent = `Version ${VERSION}`;

// Navigation
const titles = { games: 'Dart Score', players: 'Players', settings: 'Settings', setup: '301 and 501', game: '301 and 501' };
function show(view) {
  for (const name of Object.keys(titles)) $(`view-${name}`).hidden = name !== view;
  for (const button of document.querySelectorAll('nav button')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  document.querySelector('nav').hidden = view === 'game';
  $('leave').hidden = view !== 'game';
  document.body.classList.toggle('playing', view === 'game');
  $('title').textContent = titles[view];
  window.scrollTo(0, 0);
}
for (const button of document.querySelectorAll('nav button')) button.addEventListener('click', () => show(button.dataset.view));
initGames(state, show);

// Offline copy and updates
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  const hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = worker => {
      $('update').hidden = false;
      $('update').onclick = () => worker.postMessage('update');
    };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  }).catch(() => {});
  navigator.serviceWorker.ready.then(() => { $('offline').textContent = 'Offline copy: ready'; });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadWorker) location.reload(); });
}
