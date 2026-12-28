#!/usr/bin/env python3
"""Renders the voice commentary clips with Kokoro (https://github.com/hexgrad/kokoro, Apache-2.0).

   tools/voice/phrases.json  ->  app/src/main/assets/www/voice/<voice>/<id>.ogg  +  app/src/main/assets/www/js/voice-bank.js, fr-voice.js

The "fr" block of phrases.json holds the same remarks in French, with the same categories and number of wordings, so the
two languages share the clip names. They are spoken by Kokoro's one French voice (ff_siwis) and by the two speakers of the
Piper voice fr_FR-upmc-medium (upmc_jessica, upmc_pierre; CC BY-SA 4.0, see NOTICE).

The phone never runs the model: every line is spoken here once per voice and shipped as a small Opus clip.
Needs: pip install kokoro-onnx soundfile numpy; ffmpeg with libopus; the model files kokoro-v1.0.onnx and voices-v1.0.bin
(release model-files-v1.0 of github.com/thewh1teagle/kokoro-onnx); for the Piper voice, the folder unpacked from
vits-piper-fr_FR-upmc-medium.tar.bz2 (release tts-models of github.com/k2-fsa/sherpa-onnx). Usage:
   python3 tools/voice/render.py MODEL_DIR PIPER_DIR [--force]
Only clips whose text, voice or settings changed are rendered again (tools/voice/render-state.json), so an update to the
app re-sends only those."""
import hashlib, json, os, subprocess, sys, tempfile
import numpy as np, onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro
from phonemizer import phonemize

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WWW = os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'www')
SRC = os.path.join(ROOT, 'tools', 'voice', 'phrases.json')
STATE = os.path.join(ROOT, 'tools', 'voice', 'render-state.json')
SETTINGS = 'v1 speed=1.0 lang=en-us opus=20k trim=-42dB'  # change this to force a full re-render
SQUARES = [f + r for f in 'abcdefgh' for r in '12345678']

def clips(d, french=False):
    """(id, text, pad seconds): lines get a little air around them, move words are joined so they stay tight"""
    out = []
    for cat, lines in d['lines'].items():
        for i, t in enumerate(lines):
            out.append((f'{cat}-{i}', t, .04))
    for p, name in d['moves']['pieces'].items():
        out.append((f'mv-{p}t', name if french else f'{name} to', .015))  # French says "cavalier f3", with no "to"
        out.append((f'mv-{p}x', f'{name} prend' if french else f'{name} takes', .015))
    for s in SQUARES:  # French spells the file as its letter is named
        out.append((f'sq-{s}', f"{d['moves']['files'][s[0]]} {s[1]}." if french else s + '.', .015))
    for k, t in d['moves']['fixed'].items():
        out.append((f'fx-{k}', t + '.', .015))
    return out

class Piper:
    """The French UPMC voice, run directly with ONNX Runtime; its sounds are espeak-ng's, as kokoro-onnx bundles them."""
    SPEAKERS = {'upmc_jessica': 0, 'upmc_pierre': 1}

    def __init__(self, folder):
        from kokoro_onnx.tokenizer import Tokenizer
        Tokenizer()  # points phonemizer at the bundled espeak-ng
        self.ids = {}
        with open(os.path.join(folder, 'tokens.txt'), encoding='utf-8') as f:
            for line in f.read().split('\n'):
                if line:
                    sym, _, i = line.rpartition(' ')
                    self.ids[sym or ' '] = int(i)
        self.model = ort.InferenceSession(os.path.join(folder, 'fr_FR-upmc-medium.onnx'))

    def create(self, text, voice):
        ph = phonemize(text, language='fr-fr', backend='espeak', with_stress=True, preserve_punctuation=True).strip().replace('-', '')
        seq = [self.ids['^'], self.ids['_']]
        for c in ph:
            seq += [self.ids[c], self.ids['_']]
        seq.append(self.ids['$'])
        a = self.model.run(None, {'input': np.array([seq], np.int64), 'input_lengths': np.array([len(seq)], np.int64),
                                  'scales': np.array([0.667, 1.0, 0.8], np.float32), 'sid': np.array([self.SPEAKERS[voice]], np.int64)})[0]
        return a.squeeze().astype(np.float32), 22050

def trim(a, sr, pad):
    """cut the silence the model leaves at both ends, keep `pad` seconds, and bring the peak to -1 dBFS"""
    th = 10 ** (-42 / 20) * max(1e-6, float(np.max(np.abs(a))))
    win = int(sr * .01)
    env = np.array([np.max(np.abs(a[i:i + win])) for i in range(0, len(a), win)])
    on = np.nonzero(env > th)[0]
    if len(on):
        p = int(sr * pad)
        a = a[max(0, on[0] * win - p): min(len(a), (on[-1] + 1) * win + p)]
    pk = float(np.max(np.abs(a))) or 1.0
    return (a / pk * 0.89).astype(np.float32)

def main():
    dirs = [a for a in sys.argv[1:] if a != '--force']
    if len(dirs) != 2:
        sys.exit(__doc__)
    mdir, force = dirs[0], '--force' in sys.argv
    d = json.load(open(SRC, encoding='utf-8'))
    k = Kokoro(os.path.join(mdir, 'kokoro-v1.0.onnx'), os.path.join(mdir, 'voices-v1.0.bin'))
    state = {} if force or not os.path.exists(STATE) else json.load(open(STATE))
    all_clips = clips(d)
    fr = d['fr']
    piper = Piper(dirs[1])
    done = 0
    fr_clips = clips(fr, True)
    jobs = [(v, all_clips, 'en-us') for v in d['voices']] + [(v, fr_clips, 'fr-fr') for v in fr['voices']]
    for v, voice_clips, lang in jobs:
        vdir = os.path.join(WWW, 'voice', v)
        os.makedirs(vdir, exist_ok=True)
        keep = set()
        for cid, text, pad in voice_clips:
            keep.add(cid + '.ogg')
            h = hashlib.sha1(f'{SETTINGS.replace("en-us", lang)}|{v}|{text}|{pad}'.encode()).hexdigest()[:16]
            out = os.path.join(vdir, cid + '.ogg')
            if state.get(f'{v}/{cid}') == h and os.path.exists(out):
                continue
            a, sr = piper.create(text, v) if v in Piper.SPEAKERS else k.create(text, voice=v, speed=1.0, lang=lang)
            a = trim(a, sr, pad)
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
                wav = f.name
            sf.write(wav, a, sr)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libopus',
                            '-b:a', '20k', '-vbr', 'on', '-application', 'voip', '-fflags', '+bitexact', '-flags:a', '+bitexact', out], check=True)
            os.unlink(wav)
            state[f'{v}/{cid}'] = h
            done += 1
        for f in os.listdir(vdir):  # clips of lines that were removed
            if f.endswith('.ogg') and f not in keep:
                os.unlink(os.path.join(vdir, f))
    json.dump(state, open(STATE, 'w'), indent=0, sort_keys=True)
    bank = {'voices': d['voices'], 'lines': d['lines'], 'pieces': list(d['moves']['pieces']), 'fixed': list(d['moves']['fixed'])}
    with open(os.path.join(WWW, 'js', 'voice-bank.js'), 'w', encoding='utf-8') as f:
        f.write('/* Generated by tools/voice/render.py from tools/voice/phrases.json: do not edit by hand.\n'
                '   Clips: voice/<voice>/<category>-<n>.ogg, mv-<piece>t|x.ogg ("knight to" / "knight takes"), sq-<square>.ogg, fx-<id>.ogg.\n'
                '   Spoken by Kokoro-82M (Apache-2.0, see NOTICE). */\n')
        f.write('const VBANK=' + json.dumps(bank, ensure_ascii=False, separators=(',', ':')) + ';\n')
    with open(os.path.join(WWW, 'js', 'fr-voice.js'), 'w', encoding='utf-8') as f:
        f.write('/* Generated by tools/voice/render.py from the "fr" block of tools/voice/phrases.json: do not edit by hand.\n'
                '   The spoken remarks in French (js/voice.js): wording n of a category stands for wording n of the English one. The\n'
                '   phone voice reads these words; the recorded clips are in voice/<voice>/, one folder for each of these. */\n')
        f.write('const VBANK_FR=' + json.dumps({'voices': fr['voices'], 'lines': fr['lines']}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'rendered {done} clips, {len(all_clips)} per voice, {len(d["voices"])} English and {len(fr["voices"])} French voices')

if __name__ == '__main__':
    main()
