// Speech and screen lock. If the browser does not have a function, the app continues without it.
import { clipsFor, makeWav } from './voice.js';

// New speech waits for the speech before it. Only Undo, Leave and a hidden app stop the speech.
export function say(text, whenDone = null) {
  const speech = window.speechSynthesis;
  if (!speech || !text) return;
  setAudio('auto');
  // If the voice of the phone stops and does not start again, clear it.
  if (waiting.size && Date.now() - lastEvent > 15000) speech.cancel(), waiting.clear();
  if (!waiting.size) lastEvent = Date.now();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  utterance.onstart = () => { lastEvent = Date.now(); };
  utterance.onend = utterance.onerror = () => {
    lastEvent = Date.now();
    if (waiting.delete(utterance)) whenDone?.();
  };
  // Keep each utterance here. If not, the browser can delete it before the end.
  waiting.add(utterance);
  speech.speak(utterance);
}
const waiting = new Set();
let lastEvent = 0;

// 'playback' = the same as a music app. 'auto' = the usual condition.
function setAudio(type) {
  try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch {}
}
export const releaseAudio = () => setAudio('auto');

// Recorded voice for silent mode. One audio element plays all texts, because the iPhone
// lets an element play again without a tap after a tap started it one time.
let voice = null, loading = null, player = null, playing = false, round = 0;
let queue = [];

export function loadVoice() {
  loading ??= fetch('voice.bin')
    .then(response => { if (!response.ok) throw new Error(response.status); return response.arrayBuffer(); })
    .then(buffer => { voice = new Uint8Array(buffer); })
    .catch(() => { loading = null; });
  return loading;
}

function play(parts, whenDone) {
  const url = URL.createObjectURL(new Blob([makeWav(voice ?? [], parts)], { type: 'audio/wav' }));
  let open = true;
  const done = () => {
    if (!open) return;
    open = false;
    URL.revokeObjectURL(url);
    whenDone();
  };
  player.onended = player.onerror = done;
  player.src = url;
  // If more speech waits, speak faster.
  player.playbackRate = queue.length ? 1.25 : 1;
  player.play().catch(done);
}

function playNext() {
  if (playing || !voice || !queue.length) return;
  const { text, whenDone } = queue.shift(), mine = round;
  playing = true;
  play(clipsFor(text), () => {
    if (mine !== round) return;
    playing = false;
    whenDone?.();
    playNext();
  });
}

// Call this in the tap handler.
export function sayRecorded(text, whenDone = null) {
  setAudio('playback');
  player ??= new Audio();
  queue.push({ text, whenDone });
  if (voice) { playNext(); return; }
  // The voice file is not ready. Play a short silence in this tap, so the element can play later.
  if (queue.length === 1) play([0.05], () => {});
  loadVoice().then(playNext);
}

export function hush() {
  if (waiting.size) { waiting.clear(); window.speechSynthesis.cancel(); }
  round++;
  queue = [];
  if (playing) { playing = false; player.pause(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hush(); });

export const canStayAwake = 'wakeLock' in navigator;
let wanted = false, lock = null, busy = false;

// The phone removes the lock when the app is not visible, so get it again after that.
export async function stayAwake(on) {
  wanted = on;
  if (!canStayAwake || busy) return;
  busy = true;
  try {
    if (wanted && document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen');
    if (!wanted && lock) { const old = lock; lock = null; await old.release(); }
  } catch {}
  busy = false;
  // The value changed during the request.
  if (!wanted && lock) stayAwake(false);
}
document.addEventListener('visibilitychange', () => { if (wanted) stayAwake(true); });
