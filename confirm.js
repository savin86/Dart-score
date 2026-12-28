// Two taps for an action that removes data. The button goes back to normal after 3 seconds.
const armed = new WeakMap();
const WAIT = 3000;

export function disarm(button) {
  const state = armed.get(button);
  if (!state) return;
  clearTimeout(state.timer);
  armed.delete(button);
  button.textContent = state.text;
}

// The result is true on the second tap.
export function confirmTap(button, question = 'Tap again') {
  if (armed.has(button)) { disarm(button); return true; }
  armed.set(button, { text: button.textContent, timer: setTimeout(() => disarm(button), WAIT) });
  button.textContent = question;
  return false;
}
