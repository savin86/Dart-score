import { KEY, START_SCORES, parse, addPlayer } from './store.js';
import { initGames } from './game.js';
import { say, sayRecorded, loadVoice, hush, releaseAudio, stayAwake, canStayAwake } from './device.js';
import { initHistory, drawHistory } from './history-view.js';

export const VERSION = '0.11.0';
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

// Players
function choice(label, options, value, onChange, after) {
  const select = el('select', {}, ...options.map(([v, text]) => el('option', { value: v, textContent: text })));
  select.value = value;
  select.addEventListener('change', () => { onChange(select.value); save(); after?.(); });
  return el('label', {}, label, select);
}

// The start score and the finish rule of one player, for the Players screen and the setup screen.
function playerFields(p, after) {
  return el('div', { className: 'pair' },
    choice('Start score', START_SCORES.map(n => [n, n]), p.start, v => { p.start = Number(v); }, after),
    choice('Finish rule', [['any', 'Any segment'], ['double', 'Double']], p.doubleOut ? 'double' : 'any', v => { p.doubleOut = v === 'double'; }, after));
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
      playerFields(p));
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
const switches = ['cricketPoints', 'killerSelfHit', 'speech', 'silentMode', 'keepAwake'];
function drawSettings() {
  for (const id of switches) $(id).checked = state.settings[id];
  $('killerLives').value = state.settings.killerLives;
  $('silentMode').disabled = !state.settings.speech;
}
for (const id of switches) $(id).addEventListener('change', () => { state.settings[id] = $(id).checked; save(); });
$('killerLives').addEventListener('change', () => { state.settings.killerLives = Number($('killerLives').value); save(); });
drawSettings();
initHistory(state, () => { save(); drawPlayers(); drawSettings(); });
// Speak immediately, so the user hears that the switch operates. Then release the audio.
const test = text => {
  hush();
  (state.settings.silentMode ? sayRecorded : say)(text, releaseAudio);
};
if (state.settings.silentMode) loadVoice();
$('speech').addEventListener('change', () => {
  drawSettings();
  if ($('speech').checked) test('Speech is on');
  else { hush(); releaseAudio(); }
});
$('silentMode').addEventListener('change', () => {
  if ($('silentMode').checked) test('Speech in silent mode is on');
  else { hush(); releaseAudio(); }
});
if (!canStayAwake) $('awake-note').textContent = 'This iPhone software cannot keep the screen on.';
$('version').textContent = `Version ${VERSION}`;

// Navigation
const titles = { games: 'Dart Score', players: 'Players', history: 'History', settings: 'Settings', setup: '', starter: '', game: '' };
function show(view, title = titles[view]) {
  for (const name of Object.keys(titles)) $(`view-${name}`).hidden = name !== view;
  for (const button of document.querySelectorAll('nav button')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  document.querySelector('nav').hidden = view === 'game';
  $('leave').hidden = view !== 'game';
  document.body.classList.toggle('playing', view === 'game');
  $('title').textContent = title;
  if (view === 'history') drawHistory();
  if (view !== 'game') releaseAudio();
  stayAwake(view === 'game' && state.settings.keepAwake);
  window.scrollTo(0, 0);
}
for (const button of document.querySelectorAll('nav button')) button.addEventListener('click', () => show(button.dataset.view));
initGames(state, show, p => playerFields(p, drawPlayers));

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
