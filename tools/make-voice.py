"""Make the recorded voice for silent mode: voice.bin and voice-index.js.

The app does not need this file. Use it only to change the words.
Voice model: Kokoro v0.19 (Apache License 2.0), file kokoro-en-v0_19.tar.bz2 from
https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
Install: pip install "sherpa-onnx<2" numpy
Use: python tools/make-voice.py <folder of the model> [--all]
It makes only the clips that are absent. With --all, it makes all clips again.
"""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np

SPEAKER = 1  # The clearest voice for one-word clips
RATE = 16000
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split()
PHRASES = ['miss', 'bull', 'bust', 'no score', 'you need', 'next player', 'the game is won', 'the leg is won', 'the match is won', 'points', 'no hit', 'now a killer',
           'out', 'hit bull', 'speech in silent mode is on', 'speech is on']


def words(n):
    if n < 20:
        return ONES[n]
    return TENS[n // 10] + (f'-{ONES[n % 10]}' if n % 10 else '')


def clips():
    """The key is the text in the app. The value is the text for the voice model."""
    out = {str(n): words(n) for n in range(100)}
    for h in range(1, 6):
        out[f'{h}00'] = f'{ONES[h]} hundred'
        out[f'{h}00 and'] = f'{ONES[h]} hundred and'
    for n in range(1, 21):
        out[f'double {n}'] = f'double {words(n)}'
        out[f'triple {n}'] = f'triple {words(n)}'
        out[f'hit {n}'] = f'hit {words(n)}'
        out[f'hit double {n}'] = f'hit double {words(n)}'
    # Full phrases sound better than single words.
    for n in range(10):
        out[f'{n} mark' + ('' if n == 1 else 's')] = f'{words(n)} mark' + ('' if n == 1 else 's')
    for n in range(4):
        out[f'{n} hit' + ('' if n == 1 else 's')] = f'{words(n)} hit' + ('' if n == 1 else 's')
    for n in range(1, 4):
        for verb in ('removed', 'lost'):
            out[f'{verb} {n} ' + ('life' if n == 1 else 'lives')] = f'{verb} {words(n)} ' + ('life' if n == 1 else 'lives')
    out.update({p: p for p in PHRASES})
    return out


def speak(model, items):
    import sherpa_onnx as so
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, kokoro=so.OfflineTtsKokoroModelConfig(
        model=f'{model}/model.onnx', voices=f'{model}/voices.bin', tokens=f'{model}/tokens.txt', data_dir=f'{model}/espeak-ng-data'))))
    result = {}
    for key, text in items:
        # A full stop gives a complete word. "and" continues, so it has a comma.
        audio = tts.generate(text.capitalize() + (',' if text.endswith(' and') else '.'), sid=SPEAKER, speed=1.0)
        result[key] = (np.array(audio.samples, dtype=np.float32), audio.sample_rate)
    return result


def resample(x, rate):
    # Remove the frequencies above the new limit, then select the samples.
    spectrum = np.fft.rfft(x)
    n = int(len(x) * RATE / rate)
    return np.fft.irfft(spectrum[:n // 2 + 1], n) * n / len(x)


def tidy(x):
    """Remove the silence, make the volume equal, and make the ends smooth."""
    frame = RATE // 100
    level = np.array([np.sqrt(np.mean(x[i:i + frame] ** 2)) for i in range(0, len(x) - frame, frame)])
    loud = np.flatnonzero(level > level.max() * 0.02)
    x = x[max(0, (loud[0] - 3) * frame):(loud[-1] + 5) * frame].copy()
    rms = np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))
    x *= min(0.14 / rms, 0.95 / np.abs(x).max())
    fade = np.linspace(0, 1, RATE // 200)
    x[:len(fade)] *= fade
    x[-len(fade):] *= fade[::-1]
    return x


def mulaw(x):
    y = np.sign(x) * np.log1p(255 * np.abs(np.clip(x, -1, 1))) / np.log(256)
    return np.round((y + 1) * 127.5).astype(np.uint8)


if __name__ == '__main__':
    model, root = sys.argv[1], os.path.join(os.path.dirname(__file__), '..')
    index, data = {}, bytearray()
    if '--all' not in sys.argv:
        with open(os.path.join(root, 'voice-index.js')) as f:
            index = json.loads(re.search(r'CLIPS = (.*);', f.read())[1])
        with open(os.path.join(root, 'voice.bin'), 'rb') as f:
            data = bytearray(f.read())
    items = [item for item in clips().items() if item[0] not in index]
    jobs = min(4, os.cpu_count() or 1)
    recorded = {}
    with ProcessPoolExecutor(jobs) as pool:
        for part in pool.map(speak, [model] * jobs, [items[i::jobs] for i in range(jobs)]):
            recorded.update(part)
    for key, _ in items:
        clip = mulaw(tidy(resample(*recorded[key]))).tobytes()
        index[key] = [len(data), len(clip)]
        data += clip
    with open(os.path.join(root, 'voice.bin'), 'wb') as f:
        f.write(data)
    with open(os.path.join(root, 'voice-index.js'), 'w') as f:
        f.write('// Made by tools/make-voice.py. Each clip: start and length in voice.bin.\n')
        f.write(f'export const RATE = {RATE};\nexport const CLIPS = {json.dumps(index, separators=(",", ":"))};\n')
    print(len(index), 'clips,', len(data), 'bytes,', round(len(data) / RATE), 'seconds')
