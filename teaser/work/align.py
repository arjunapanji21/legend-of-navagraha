import os, json
os.environ.setdefault('HF_HOME', os.path.expanduser('~/workspace/.tools/hf-models'))
import numpy as np, wave
from faster_whisper import WhisperModel
wf = wave.open('work/vo16.wav')
raw = wf.readframes(wf.getnframes())
audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
model = WhisperModel('small', device='cpu', compute_type='int8')
segs, info = model.transcribe(audio, language='id', word_timestamps=True, beam_size=5)
words = []
for s in segs:
    for w in s.words:
        words.append({'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)})
json.dump(words, open('work/words.json', 'w'), ensure_ascii=False, indent=1)
print('kata ter-align:', len(words))
for w in words: print(f"{w['s']:6.2f} {w['w']}")
