#!/usr/bin/env python3
"""Update deltas for the in-app updater (see ApkDelta.java for the format).

  apkdelta.py make OLD.apk NEW.apk OUT.cvd      delta that turns OLD into NEW
  apkdelta.py apply OLD.apk DELTA.cvd OUT.apk   rebuild NEW (what the app does)
  apkdelta.py release --apk NEW.apk --prev DIR --repo OWNER/REPO --tag vX --code N --name X [--notes TEXT] --out DIR
      writes update.json and one delta per previous APK found in DIR (each checked by applying it)

The app downloads update.json from the latest release, looks for a delta whose "from" is the SHA-256 of the APK it
is running, and otherwise downloads the full APK. Unchanged files keep their compressed bytes from one build to the
next, so a delta holds little more than the files that changed, the dex and the signature.
"""
import argparse, glob, hashlib, json, os, struct, sys, zlib

BLOCK = 1024
MOD = 1 << 16


def weak(data):
    a = sum(data) % MOD
    b = sum((len(data) - i) * x for i, x in enumerate(data)) % MOD
    return a, b


def make(old, new):
    """rsync-style matching: old is cut into blocks; new is scanned with a rolling checksum."""
    index = {}
    for off in range(0, len(old) - BLOCK + 1, BLOCK):
        a, b = weak(old[off:off + BLOCK])
        index.setdefault((b << 16) | a, []).append(off)
    ops = []  # ('c', off, len) or ('a', bytes)
    lit = bytearray()

    def copy(off, ln):
        if ops and ops[-1][0] == 'c' and ops[-1][1] + ops[-1][2] == off and not lit:
            ops[-1] = ('c', ops[-1][1], ops[-1][2] + ln)
        else:
            if lit:
                ops.append(('a', bytes(lit))); lit.clear()
            ops.append(('c', off, ln))

    i, n = 0, len(new)
    a = b = None
    while i + BLOCK <= n:
        if a is None:
            a, b = weak(new[i:i + BLOCK])
        hit = None
        for off in index.get((b << 16) | a, ()):
            if old[off:off + BLOCK] == new[i:i + BLOCK]:
                hit = off
                break
        if hit is not None:
            ln = BLOCK
            while i + ln < n and hit + ln < len(old) and old[hit + ln] == new[i + ln]:
                ln += 1
            # grow backwards into the pending literal
            back = 0
            while back < len(lit) and hit - back - 1 >= 0 and old[hit - back - 1] == new[i - back - 1]:
                back += 1
            if back:
                del lit[len(lit) - back:]
            copy(hit - back, ln + back)
            i += ln
            a = None
            continue
        x, y = new[i], new[i + BLOCK] if i + BLOCK < n else None
        lit.append(x)
        i += 1
        if y is None:
            break
        a = (a - x + y) % MOD
        b = (b - BLOCK * x + a) % MOD
    lit += new[i:]
    if lit:
        ops.append(('a', bytes(lit)))
    body = bytearray()
    for op in ops:
        if op[0] == 'c':
            body += struct.pack('>BII', 1, op[1], op[2])
        else:
            body += struct.pack('>BI', 2, len(op[1])) + op[1]
    body += b'\0'
    return b'CVD1' + zlib.compress(bytes(body), 9)


def apply(old, delta):
    if delta[:4] != b'CVD1':
        raise ValueError('not a delta')
    body, p, out = zlib.decompress(delta[4:]), 0, bytearray()
    while True:
        op = body[p]; p += 1
        if op == 0:
            return bytes(out)
        if op == 1:
            off, ln = struct.unpack_from('>II', body, p); p += 8
            if off + ln > len(old):
                raise ValueError('copy outside the old file')
            out += old[off:off + ln]
        elif op == 2:
            (ln,) = struct.unpack_from('>I', body, p); p += 4
            out += body[p:p + ln]; p += ln
        else:
            raise ValueError('bad op')


def sha(b):
    return hashlib.sha256(b).hexdigest()


def release(a):
    new = open(a.apk, 'rb').read()
    os.makedirs(a.out, exist_ok=True)
    apk_name = os.path.basename(a.apk)
    deltas, seen = [], set()
    for p in sorted(glob.glob(os.path.join(a.prev, '**', '*.apk'), recursive=True)):
        old = open(p, 'rb').read()
        h = sha(old)
        if h in seen or h == sha(new):
            continue
        seen.add(h)
        d = make(old, new)
        if apply(old, d) != new:
            sys.exit('delta check failed for ' + p)
        if len(d) >= len(new) * 0.8:
            print('skip delta from %s: %d bytes is not worth it' % (p, len(d)))
            continue
        name = 'delta-%s.cvd' % h[:16]
        open(os.path.join(a.out, name), 'wb').write(d)
        # the release the old APK came from (its folder is named after the tag), so the app can say which versions are covered
        tag = os.path.basename(os.path.dirname(p))
        deltas.append({'from': h, 'fromName': tag[1:] if tag.startswith('v') else tag, 'name': name, 'size': len(d)})
        print('delta from %s: %d bytes (full APK %d)' % (p, len(d), len(new)))
    info = {
        'versionCode': int(a.code), 'versionName': a.name, 'tag': a.tag, 'notes': a.notes or '',
        'base': 'https://github.com/%s/releases/download/%s/' % (a.repo, a.tag),
        'apk': {'name': apk_name, 'size': len(new), 'sha256': sha(new)},
        'deltas': deltas,
    }
    json.dump(info, open(os.path.join(a.out, 'update.json'), 'w'), indent=1)
    print(json.dumps(info, indent=1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    m = sub.add_parser('make'); m.add_argument('old'); m.add_argument('new'); m.add_argument('out')
    p = sub.add_parser('apply'); p.add_argument('old'); p.add_argument('delta'); p.add_argument('out')
    r = sub.add_parser('release')
    for k in ('apk', 'prev', 'repo', 'tag', 'code', 'name', 'out'):
        r.add_argument('--' + k, required=True)
    r.add_argument('--notes', default='')
    a = ap.parse_args()
    if a.cmd == 'make':
        old, new = open(a.old, 'rb').read(), open(a.new, 'rb').read()
        d = make(old, new)
        assert apply(old, d) == new
        open(a.out, 'wb').write(d)
        print('%d bytes (new file %d)' % (len(d), len(new)))
    elif a.cmd == 'apply':
        open(a.out, 'wb').write(apply(open(a.old, 'rb').read(), open(a.delta, 'rb').read()))
    else:
        release(a)


if __name__ == '__main__':
    main()
