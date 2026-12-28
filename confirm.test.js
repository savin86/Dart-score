import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmTap, disarm } from './confirm.js';

test('the second tap confirms, and the button goes back to normal', () => {
  const button = { textContent: 'Remove' };
  assert.equal(confirmTap(button), false);
  assert.equal(button.textContent, 'Tap again');
  assert.equal(confirmTap(button), true);
  assert.equal(button.textContent, 'Remove');
});

test('the button goes back to normal after 3 seconds', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const button = { textContent: 'Remove' };
  confirmTap(button);
  t.mock.timers.tick(2999);
  assert.equal(button.textContent, 'Tap again');
  t.mock.timers.tick(1);
  assert.equal(button.textContent, 'Remove');
  // The next tap is a first tap again, with a full 3 seconds.
  assert.equal(confirmTap(button), false);
  disarm(button);
  assert.equal(confirmTap(button), false);
  t.mock.timers.tick(2999);
  assert.equal(button.textContent, 'Tap again');
});
