import hashlib
import json
import re
import os
import subprocess
import sys
import tempfile
import wave

from piper import PiperVoice, SynthesisConfig

if len(sys.argv) < 3:
    sys.exit('Usage: python tools/generate_audio.py PHRASES_JSON VOICE_ONNX [SPEAKER_ID]')

phrases_file, model = sys.argv[1], sys.argv[2]
speaker = int(sys.argv[3]) if len(sys.argv) > 3 else None
out_dir = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
os.makedirs(out_dir, exist_ok=True)

voice = PiperVoice.load(model)
config = SynthesisConfig(speaker_id=speaker, length_scale=1.12)

SPOKEN = {'W': 'Wee'}
SPOKEN_WORDS = {'quad': 'kwad', 'iglo': 'ieglo', 'ufo': 'oefo', 'pizza': 'pietsa'}


def spoken(text):
    text = re.sub(r'\b([A-Z])\b', lambda m: SPOKEN.get(m.group(1), m.group(1)), text)
    return re.sub(r'\w+', lambda m: SPOKEN_WORDS.get(m.group(0), m.group(0)), text)


phrases = json.load(open(phrases_file, encoding='utf-8'))
index = {}
for text in phrases:
    name = hashlib.sha1(spoken(text).encode('utf-8')).hexdigest()[:12] + '.mp3'
    index[text] = name
    target = os.path.join(out_dir, name)
    if os.path.exists(target):
        continue
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        with wave.open(tmp.name, 'wb') as wav:
            voice.synthesize_wav(spoken(text), wav, syn_config=config)
        subprocess.run(
            ['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp.name,
             '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
                    'silenceremove=start_periods=1:start_threshold=-50dB,areverse',
             '-ac', '1', '-b:a', '64k', target],
            check=True)

for f in os.listdir(out_dir):
    if f.endswith('.mp3') and f not in index.values():
        os.remove(os.path.join(out_dir, f))

with open(os.path.join(out_dir, 'index.json'), 'w', encoding='utf-8') as fh:
    json.dump(index, fh, ensure_ascii=False, indent=1, sort_keys=True)
print(f'{len(index)} phrases')
