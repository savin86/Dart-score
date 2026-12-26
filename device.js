// Speech and screen lock. If the browser does not have a function, the app continues without it.
let utterance = null;

export function say(text) {
  const speech = window.speechSynthesis;
  if (!speech || !text) return;
  hush();
  utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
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
