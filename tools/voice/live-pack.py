#!/usr/bin/env python3
"""Builds the live Kokoro voice pack (Settings > Voice > Live voice) that the app downloads once.

   python3 tools/voice/live-pack.py SRC_DIR OUT.zip

SRC_DIR holds the pinned upstream files (.github/workflows/voice-pack.yml downloads them and checks their SHA-256):
  kokoro-v1.0.int8.onnx, voices-v1.0.bin   github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0 (MIT; the model
                                           is Kokoro-82M, Apache-2.0)
  kokoro-int8-multi-lang-v1_0.tar.bz2      github.com/k2-fsa/sherpa-onnx, release tts-models (Apache-2.0): only its
                                           tokens.txt and English lexicons (made from the misaki dictionaries) are used
  onnxruntime-android-VERSION.aar          Maven Central, com.microsoft.onnxruntime (MIT): only the arm64-v8a libraries

The zip holds model.onnx, tokens.txt, lexicon-us.txt, lexicon-gb.txt, voices/<voice>.bin (510 x 256 little-endian
float32, for the five voices of phrases.json), lib/arm64-v8a/*.so, LICENSES.txt and pack.json (every file's size and
SHA-256, checked by the app after unpacking). Plain Python, no NumPy."""
import ast, glob, hashlib, io, json, os, struct, sys, tarfile, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
VOICES = list(json.load(open(os.path.join(HERE, 'phrases.json'), encoding='utf-8'))['voices'])

def npz_voice(npz, name):
    """one voice of voices-v1.0.bin (a NumPy .npz archive) as raw little-endian float32"""
    raw = npz.read(name + '.npy')
    if raw[:6] != b'\x93NUMPY': raise SystemExit('not a .npy entry: ' + name)
    major = raw[6]
    hl = struct.unpack('<H', raw[8:10])[0] if major == 1 else struct.unpack('<I', raw[8:12])[0]
    off = (10 if major == 1 else 12) + hl
    head = ast.literal_eval(raw[off - hl:off].decode('latin1'))
    if head['descr'] != '<f4' or head['fortran_order'] or tuple(head['shape']) not in ((510, 1, 256), (510, 256)):
        raise SystemExit('unexpected voice layout %r' % (head,))
    data = raw[off:]
    if len(data) != 510 * 256 * 4: raise SystemExit('unexpected voice size')
    return data

def main():
    if len(sys.argv) != 3: sys.exit(__doc__)
    src, out = sys.argv[1], sys.argv[2]
    files = {}
    files['model.onnx'] = open(os.path.join(src, 'kokoro-v1.0.int8.onnx'), 'rb').read()
    with zipfile.ZipFile(os.path.join(src, 'voices-v1.0.bin')) as npz:
        for v in VOICES: files['voices/%s.bin' % v] = npz_voice(npz, v)
    with tarfile.open(os.path.join(src, 'kokoro-int8-multi-lang-v1_0.tar.bz2'), 'r:bz2') as t:
        want = {'tokens.txt': 'tokens.txt', 'lexicon-us-en.txt': 'lexicon-us.txt', 'lexicon-gb-en.txt': 'lexicon-gb.txt', 'LICENSE': 'LICENSE-sherpa-kokoro'}
        for m in t.getmembers():
            b = os.path.basename(m.name)
            if m.isfile() and b in want and m.name.count('/') == 1: files[want[b]] = t.extractfile(m).read()
    aar = glob.glob(os.path.join(src, 'onnxruntime-android-*.aar'))
    if len(aar) != 1: raise SystemExit('need exactly one onnxruntime-android-*.aar')
    with zipfile.ZipFile(aar[0]) as z:
        for n in ('libonnxruntime.so', 'libonnxruntime4j_jni.so'): files['lib/arm64-v8a/' + n] = z.read('jni/arm64-v8a/' + n)
    missing = [k for k in ('tokens.txt', 'lexicon-us.txt', 'lexicon-gb.txt') if k not in files]
    if missing: raise SystemExit('missing from the sherpa-onnx archive: %s' % missing)
    lic = files.pop('LICENSE-sherpa-kokoro', b'')
    files['LICENSES.txt'] = ('Kokoro-82M (model and voices): Apache-2.0, https://huggingface.co/hexgrad/Kokoro-82M\n'
        'ONNX export: kokoro-onnx, MIT, https://github.com/thewh1teagle/kokoro-onnx\n'
        'Lexicons and tokens: sherpa-onnx, Apache-2.0, https://github.com/k2-fsa/sherpa-onnx (from the misaki dictionaries, Apache-2.0)\n'
        'ONNX Runtime: MIT, https://github.com/microsoft/onnxruntime\n\n').encode() + lic
    meta = {'pack': 1, 'voices': VOICES, 'files': {k: {'size': len(v), 'sha256': hashlib.sha256(v).hexdigest()} for k, v in sorted(files.items())}}
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for k in sorted(files):
            zi = zipfile.ZipInfo(k, date_time=(2026, 1, 1, 0, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(zi, files[k])
        zi = zipfile.ZipInfo('pack.json', date_time=(2026, 1, 1, 0, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(zi, json.dumps(meta, indent=1, sort_keys=True))
    print(out, os.path.getsize(out), hashlib.sha256(open(out, 'rb').read()).hexdigest())

if __name__ == '__main__':
    main()
