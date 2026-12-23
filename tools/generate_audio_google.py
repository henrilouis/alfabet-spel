"""Generate the recordings with Google Cloud Text-to-Speech instead of Piper.

Usage:
  python tools/generate_audio_google.py voices
  python tools/generate_audio_google.py samples OUT_DIR VOICE [VOICE ...]
  node tools/list-phrases.mjs > /tmp/phrases.json
  python tools/generate_audio_google.py all /tmp/phrases.json VOICE

VOICE is a full name such as nl-NL-Chirp3-HD-Kore. Needs ffmpeg, and an API key in
GOOGLE_TTS_KEY (or a proxy that adds the x-goog-api-key header). Never commit the key.
"""
import array
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

API = 'https://texttospeech.googleapis.com/v1/'
AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio')
RATE = 0.9  # a bit slower than normal speech, for young listeners

# Phrases this voice says wrong, mapped to a spelling that sounds right.
SPOKEN = {}

SAMPLES = ['A. A van aap.', 'W.', 'E.', 'I.', 'G.', 'zeven', 'acht', 'negen',
           'Hoeveel is acht min twee?', 'Hoe schrijf je flamingo?',
           'Hoera! Je hebt een ster verdiend!']

# Trim leading/trailing silence so sentence parts join up nicely.
TRIM = ('silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
        'silenceremove=start_periods=1:start_threshold=-50dB,areverse')


def call(path, body=None):
    request = urllib.request.Request(
        API + path,
        data=json.dumps(body).encode() if body else None,
        headers={'Content-Type': 'application/json',
                 'x-goog-api-key': os.environ.get('GOOGLE_TTS_KEY', 'set-by-proxy')})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code in (429, 500, 503) and attempt < 5:
                time.sleep(2 ** (attempt + 1))
                continue
            sys.exit(f'Google answered {error.code}: {error.read().decode()}')


def speech_seconds(wav):
    """Seconds between the first and last audible moment (24 kHz, 16-bit mono)."""
    samples = array.array('h', wav[44:44 + (len(wav) - 44) // 2 * 2])
    loud = [i for i in range(0, len(samples), 240) if max(map(abs, samples[i:i + 240])) > 330]
    return (loud[-1] - loud[0]) / 24000 if loud else 0


def synthesize(text, voice, target):
    spoken = SPOKEN.get(text, text)
    letter = re.fullmatch(r'([A-Z])\.?', spoken)
    # Google now and then returns silence, a cut-off sound or babble, mostly for single
    # letters. Those get spelled out explicitly, and a take of an odd length is redone.
    shortest = max(0.22, 0.035 * len(text))
    longest = 1.15 if letter else 60
    for attempt in range(12):
        if letter and attempt % 3 < 2:
            source = {'ssml': '<speak><say-as interpret-as="characters">'
                              f'{letter[1]}</say-as></speak>'}
        else:
            source = {'text': spoken}
        reply = call('text:synthesize', {
            'input': source,
            'voice': {'languageCode': voice[:5], 'name': voice},
            'audioConfig': {'audioEncoding': 'LINEAR16', 'speakingRate': RATE,
                            'sampleRateHertz': 24000}})
        wav = base64.b64decode(reply['audioContent'])
        if shortest <= speech_seconds(wav) <= longest:
            break
    else:
        sys.exit(f'No usable recording of {text!r} after 12 tries')
    partial = target + '.part'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'pipe:0', '-af', TRIM,
                    '-ac', '1', '-b:a', '64k', '-f', 'mp3', partial], input=wav, check=True)
    os.replace(partial, target)


def synthesize_all(jobs):
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda job: synthesize(*job), jobs))


def main():
    if sys.argv[1:2] == ['voices']:
        for language in ('nl-NL', 'nl-BE'):
            for voice in call(f'voices?languageCode={language}').get('voices', []):
                print(voice['name'], voice['ssmlGender'])
    elif sys.argv[1:2] == ['samples'] and len(sys.argv) > 3:
        os.makedirs(sys.argv[2], exist_ok=True)
        synthesize_all([(text, voice, os.path.join(sys.argv[2], f'{voice}-{number:02}.mp3'))
                        for voice in sys.argv[3:] for number, text in enumerate(SAMPLES, 1)])
    elif sys.argv[1:2] == ['all'] and len(sys.argv) == 4:
        with open(sys.argv[2], encoding='utf-8') as fh:
            phrases = json.load(fh)
        voice = sys.argv[3]
        index, jobs = {}, []
        for text in phrases:
            # The name covers voice, speed and spelling, so changing any of them makes a new clip.
            key = f'{voice}|{RATE}|{SPOKEN.get(text, text)}'
            index[text] = hashlib.sha1(key.encode()).hexdigest()[:12] + '.mp3'
            target = os.path.join(AUDIO_DIR, index[text])
            if not os.path.exists(target):
                jobs.append((text, voice, target))
        synthesize_all(jobs)
        with open(os.path.join(AUDIO_DIR, 'index.json'), 'w', encoding='utf-8') as fh:
            json.dump(index, fh, ensure_ascii=False, indent=1, sort_keys=True)
        used = set(index.values())
        for name in os.listdir(AUDIO_DIR):
            if name.endswith('.mp3') and name not in used:
                os.remove(os.path.join(AUDIO_DIR, name))
        print(f'{len(index)} phrases')
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
