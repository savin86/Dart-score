// History screen, statistics and backup buttons.
import { confirmTap } from './confirm.js';
import { TITLES, legsWon, makeRecord, parseHistory, statistics, makeBackup, readBackup, mergeBackup } from './history.js';

const KEY = 'dart-score:history';
const PAGE = 20;
const $ = id => document.getElementById(id);
let history = [];
let shown = PAGE;
try { history = parseHistory(localStorage.getItem(KEY)); } catch {}

// Save first, and change the list only if the save is successful.
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { return false; }
  history = list;
  return true;
}

export const addGame = (modeId, game, winner) =>
  save([makeRecord(modeId, game, winner, Date.now()), ...history.filter(r => r.id !== game.id)]);

// Undo after a win: the game is not complete.
export function removeGame(id) {
  if (history.some(r => r.id === id)) save(history.filter(r => r.id !== id));
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function statCard(s) {
  const rows = [['Games played', s.played]];
  if (s.matches) rows.push(['Games won', `${s.won} of ${s.matches}`]);
  if (s.darts) {
    rows.push(['3-dart average', s.average.toFixed(1)], ['Highest turn', s.high]);
    rows.push(['Finish %', s.tries ? `${Math.round(s.finishRate)}% (${s.finishes} of ${s.tries})` : '–']);
  }
  return el('li', {}, el('h2', { textContent: s.name }),
    el('dl', {}, ...rows.flatMap(([name, text]) => [el('dt', { textContent: name }), el('dd', { textContent: text })])));
}

const dateText = date => new Date(date).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function gameCard(r) {
  const remove = el('button', { type: 'button', className: 'remove', textContent: 'Remove' });
  remove.addEventListener('click', () => {
    if (!confirmTap(remove)) return;
    removeGame(r.id);
    drawHistory();
  });
  return el('li', {},
    el('div', { className: 'head' }, el('h2', { textContent: TITLES[r.mode] }), remove),
    el('p', { className: 'note', textContent: dateText(r.date) }),
    el('p', { className: 'result', textContent: `Winner: ${r.players[r.winner].name}` }),
    el('p', { className: 'note', textContent: r.legs
      ? `Best of ${r.bestOf}. Legs: ${legsWon(r).map((n, i) => `${r.players[i].name} ${n}`).join(', ')}`
      : `Players: ${r.players.map(p => p.name).join(', ')}` }));
}

export function drawHistory() {
  $('no-history').hidden = history.length > 0;
  $('history-content').hidden = !history.length;
  $('stats').replaceChildren(...statistics(history).map(statCard));
  $('history').replaceChildren(...history.slice(0, shown).map(gameCard));
  $('more').hidden = history.length <= shown;
}

// The date of the last successful export. It is not part of the backup, because it is for this phone only.
const BACKUP_KEY = 'dart-score:last-backup';
function drawBackupDate() {
  let date = 0;
  try { date = Number(localStorage.getItem(BACKUP_KEY)); } catch {}
  $('backup-date').textContent = `Last backup: ${date > 0 ? dateText(date) : 'none'}`;
}
function backupDone(text) {
  try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch {}
  drawBackupDate();
  $('backup-note').textContent = text;
}

export function initHistory(state, afterImport) {
  drawBackupDate();
  $('more').addEventListener('click', () => { shown += PAGE; drawHistory(); });

  $('export').addEventListener('click', async () => {
    const name = `dart-score-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([makeBackup(state, history, Date.now())], name, { type: 'application/json' });
    // On the iPhone, the share sheet can save the file.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        backupDone('The backup file is ready.');
        return;
      } catch (error) {
        if (error.name === 'AbortError') { $('backup-note').textContent = 'Export stopped.'; return; }
      }
    }
    const url = URL.createObjectURL(file);
    el('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    backupDone('The backup file is in your downloads.');
  });

  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const [file] = $('import-file').files;
    if (!file) return;
    let backup = null;
    try { backup = readBackup(await file.text()); } catch {}
    // Clear the field, so the same file can be selected again.
    $('import-file').value = '';
    if (!backup) { $('backup-note').textContent = 'This file is not a Dart Score backup.'; return; }
    const result = mergeBackup(state, history, backup);
    if (!save(result.history)) { $('backup-note').textContent = 'The iPhone did not save the data.'; return; }
    state.players = result.players;
    Object.assign(state.settings, result.settings);
    $('backup-note').textContent = `Import complete. New games: ${result.games}. New players: ${result.added}.`
      + (result.skipped ? ` Players not added, because the list is full: ${result.skipped}.` : '');
    afterImport();
  });
}
