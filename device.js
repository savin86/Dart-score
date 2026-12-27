// Speech and screen lock. If the browser does not have a function, the app continues without it.
let utterance = null;

// 'playback' lets the iPhone speak in silent mode. 'auto' is the usual condition.
export const canUseSilentMode = 'audioSession' in navigator;
function setAudio(type) {
  try { if (canUseSilentMode && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch {}
}
export const releaseAudio = () => setAudio('auto');

// Call this in the tap handler. Set the audio type before the speech starts.
export function say(text, silentMode = false, whenDone = null) {
  const speech = window.speechSynthesis;
  if (!speech || !text) return;
  hush();
  utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  if (whenDone) {
    const mine = utterance;
    mine.onend = mine.onerror = () => { if (utterance === mine) whenDone(); };
  }
  setAudio(silentMode ? 'playback' : 'auto');
  speech.speak(utterance);
}

export function hush() {
  const speech = window.speechSynthesis;
  if (speech?.speaking || speech?.pending) speech.cancel();
}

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
