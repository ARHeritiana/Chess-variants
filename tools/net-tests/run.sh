#!/bin/sh
# Runs the importer and backup writer tests on the JVM (needs a JDK).
set -e
cd "$(dirname "$0")/../.."
OUT=$(mktemp -d)
javac -nowarn -encoding UTF-8 -d "$OUT" app/src/main/java/app/chessonsurfaces/Importer.java \
  app/src/main/java/app/chessonsurfaces/LanLink.java app/src/main/java/app/chessonsurfaces/BackupWriter.java \
  tools/net-tests/ImporterTest.java
java -cp "$OUT" app.chessonsurfaces.ImporterTest
rm -r "$OUT"
