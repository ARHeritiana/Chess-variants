#!/usr/bin/env bash
# Tests LanLink (the TCP link behind "Other device") on a desktop JVM, over localhost. Takes about 45 s.
set -euo pipefail
cd "$(dirname "$0")/../.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/src/app/chessonsurfaces"
cp app/src/main/java/app/chessonsurfaces/LanLink.java tools/lan-tests/LanLinkTest.java "$T/src/app/chessonsurfaces/"
javac -nowarn -proc:none -d "$T/out" "$T"/src/app/chessonsurfaces/*.java
java -Dfile.encoding=UTF-8 -cp "$T/out" app.chessonsurfaces.LanLinkTest
