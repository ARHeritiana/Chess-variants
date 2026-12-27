#!/usr/bin/env bash
# Checks the live voice's text front end (Phonemes.java) with plain Java: no Android, no ONNX Runtime.
set -euo pipefail
cd "$(dirname "$0")/../.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
javac -nowarn -d "$T" app/src/live/java/app/chessonsurfaces/live/Phonemes.java tools/voice/live-test/PhonemesTest.java
java -cp "$T" PhonemesTest tools/voice/live-test
