// Recorded voice for silent mode. No screen code here, so it can be tested.
// The iPhone can stop its own voice in silent mode, but it plays audio files, the same as music.
import { CLIPS, RATE } from './voice-index.js';

// Find the clips for a text. Each result is a clip name or a pause in seconds.
export function clipsFor(text) {
  const result = [];
  for (const part of text.toLowerCase().match(/[^.,:!]+[.,:!]?/g) ?? []) {
    const words = part.replace(/[.,:!]/g, '').trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length;) {
      // Use the longest clip that agrees with the next words.
      let size = words.length - i;
      while (size && !Object.hasOwn(CLIPS, words.slice(i, i + size).join(' '))) size--;
      if (size) { result.push(words.slice(i, i + size).join(' ')); i += size; continue; }
      const n = Number(words[i]);
      const and = `${Math.floor(n / 100)}00 and`;
      if (Object.hasOwn(CLIPS, and)) result.push(and, String(n % 100));
      i++;
    }
    result.push(/,$/.test(part) ? 0.03 : 0.1);
  }
  return result;
}

// Make one WAV file (16-bit, mono) from the clips.
export function makeWav(data, parts) {
  const sizes = parts.map(p => typeof p === 'number' ? Math.round(p * RATE) : CLIPS[p][1]);
  const count = sizes.reduce((sum, n) => sum + n, 0);
  const view = new DataView(new ArrayBuffer(44 + count * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + count * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, count * 2, true);
  let at = 44;
  parts.forEach((p, i) => {
    // A pause stays at zero.
    if (typeof p === 'number') { at += sizes[i] * 2; return; }
    const [start, length] = CLIPS[p];
    for (let k = start; k < start + length; k++, at += 2) {
      // The clips use the mu-law method: 8 bits for each sample.
      const y = data[k] / 127.5 - 1;
      view.setInt16(at, Math.round(Math.sign(y) * (256 ** Math.abs(y) - 1) / 255 * 32767), true);
    }
  });
  return view.buffer;
}
