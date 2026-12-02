#!/usr/bin/env bash
# Checks tools/apkdelta.py against the app's ApkDelta.java: synthetic files with edits, insertions and deletions,
# plus OLD.apk -> NEW.apk when given (for example the committed APK and a fresh build).
set -euo pipefail
cd "$(dirname "$0")/../.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 - "$T" <<'PY'
import os, random, sys
T = sys.argv[1]; r = random.Random(5)
base = bytes(r.getrandbits(8) for _ in range(300000))
cases = {
 'same': base,
 'edit': base[:1000] + b'X' * 50 + base[1050:],
 'insert': base[:150000] + bytes(r.getrandbits(8) for _ in range(7777)) + base[150000:],
 'delete': base[:20000] + base[90000:],
 'moved': base[200000:] + base[:200000],
 'tail': base + b'more' * 999,
 'tiny': b'abc',
}
for k, v in cases.items():
    open(os.path.join(T, 'old.bin'), 'wb').write(base)
    open(os.path.join(T, k + '.bin'), 'wb').write(v)
PY
ARGS=()
for k in same edit insert delete moved tail tiny; do
  python3 tools/apkdelta.py make "$T/old.bin" "$T/$k.bin" "$T/$k.cvd" >/dev/null
  ARGS+=("$T/old.bin" "$T/$k.cvd" "$T/$k.bin")
done
if [ $# -ge 2 ]; then python3 tools/apkdelta.py make "$1" "$2" "$T/apk.cvd"; ARGS+=("$1" "$T/apk.cvd" "$2"); fi
mkdir -p "$T/src/app/chessonsurfaces"
cp app/src/main/java/app/chessonsurfaces/ApkDelta.java tools/update-tests/ApkDeltaTest.java "$T/src/app/chessonsurfaces/"
javac -nowarn -proc:none -d "$T/out" "$T"/src/app/chessonsurfaces/*.java
java -cp "$T/out" app.chessonsurfaces.ApkDeltaTest "${ARGS[@]}"
