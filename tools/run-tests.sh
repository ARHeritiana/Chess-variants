#!/usr/bin/env bash
# Every test of the app, in one place: the Check workflow (pull requests and main) and the Release APK workflow both run
# this, so a release cannot go out from a build that fails a test CI would have caught. Run it from anywhere.
# Needs node 22, a JDK and python3; the browser tests also need Chromium (Playwright) and jsdom, installed below.
set -euo pipefail
cd "$(dirname "$0")/.."
tools/update-tests/run.sh
tools/lan-tests/run.sh
tools/net-tests/run.sh
node tools/app-tests/replay.js
node tools/app-tests/frc.js
node tools/app-tests/steady.js
node tools/app-tests/openings.js
node tools/app-tests/voice.js
node tools/app-tests/listen.js
tools/voice/live-test.sh
node tools/app-tests/explain.js
node tools/app-tests/french.js
node tools/app-tests/marks.js
node tools/app-tests/phases.js
node tools/app-tests/breakdown.js
node tools/app-tests/mygames.js
node tools/app-tests/playstyle.js
node tools/learn-tests/check.js
node tools/learn-tests/flow.js
node tools/app-tests/repertoire.js
node tools/app-tests/openpages.js
node tools/app-tests/bots.js
node tools/app-tests/backup.js
node tools/puzzles/check.js
# the built-in engine: the compiled one against the JavaScript reference on every board (positions and perft)
node tools/engine-tests/test_gen.js
node tools/engine-tests/test_rs.js
(cd engine-rs && cargo test --target "$(rustc -vV | sed -n 's/^host: //p')")
npm install --no-save --no-package-lock jsdom@26
node tools/app-tests/backup-ui.js
node tools/app-tests/histstore.js
node tools/app-tests/newgames.js
node tools/app-tests/engine-fallback.js
node tools/app-tests/import.js
node tools/app-tests/mygames-ui.js
node tools/app-tests/handsfree-ui.js
node tools/app-tests/hold-ui.js
node tools/app-tests/motion-ui.js
node tools/app-tests/openpages-ui.js
node tools/app-tests/nav-ui.js
node tools/app-tests/review-settings.js
node tools/app-tests/practice-ui.js
node tools/app-tests/puzzles-dom.js
node tools/app-tests/heavy.js
node tools/app-tests/language.js
node tools/app-tests/editor.js
node tools/app-tests/gif.js
npm install --no-save --no-package-lock playwright-core@1
node tools/app-tests/picker-ui.js
node tools/app-tests/reopen-ui.js
node tools/app-tests/editor-ui.js
node tools/app-tests/media-ui.js
node tools/app-tests/tablet-ui.js
node tools/app-tests/review-steady-ui.js
node tools/app-tests/lan-code.js
node tools/app-tests/puzzles-e2e.js
node tools/app-tests/lan-e2e.js
node tools/app-tests/web-guest-e2e.js
