# Chess Variants (Android)

WebView app: the game lives in `app/src/main/assets/www/` (index.html, css/, js/, fonts/).
Native bits (`MainActivity.java`): keep-screen-on, vibration, fullscreen, status-bar colour per theme, clipboard, back button, the network link and local hotspot for two-device play (`LanLink.java`), and in-app updates (`Updater.java`, `ApkDelta.java`, `UpdateReceiver.java`).

- **Themes** (`js/theme.js` data, `css/themes.css` variants): four, and each is a whole design language, not a palette: colours, typefaces, menu style (side drawer, drop-down, full-screen; the menu always opens from the edge or side of the button that opened it: the menu button at the top, New in the toolbar at the bottom), buttons, tabs, toolbar, motion, sounds **and the piece set**.
  | Theme | Look | Pieces | Menu |
  |---|---|---|---|
  | Classic | clean cards, green accent, follows the system light/dark setting | flat outlined (cburnett) | side drawer |
  | Heritage | paper, serif type, wooden board with grain | carved ivory and ebony (shaded cburnett) | side drawer |
  | Modern | hairlines, mono labels, orange accent, follows system light/dark | rounded geometric silhouettes | drop-down |
  | Neon | dark grid, glowing edges, scan-line beam | angular neon outlines | full screen |
- **Pieces** (`js/pieces.js`, `js/pieces-classic.js`): SVG sets drawn to the canvas from cached images. `tools/gen_pieces.py` regenerates the classic artwork from python-chess (cburnett, see `NOTICE`). The round and angular sets are drawn in `pieces.js`. A theme picks its set with `pc.set`.
- **Playing**: tap-tap or drag-and-drop (a touch drag lifts the piece above the finger), legal-move hints, last-move and check highlights, promotion picker (or auto-queen), take back, resign, draw by agreement/claim, hints (Stockfish on Classical, the built-in engine elsewhere), board coordinates, flip board (toolbar, Settings > Board view, the review, or the F key; any surface), captured pieces and material count, clocks with increment.
- **Browsing**: the move list is tappable; ⏮ ◀ ▶ ⏭ (or the arrow keys, Home/End) step through the game while it is still being played.
- **After a game**: result card with Rematch (colours swap), Review and New game. Finished games are archived (last 40, `cos_hist`) under Game > Saved games, and reopen into the browser/review.
- **Import**: Game > Import takes a PGN (comments, variations and NAGs are skipped; coordinate moves work too; a `[Variant]` tag selects the surface) or a FEN to play from a position. A game in progress survives the app being closed or killed (`cos_game`).
- Build: `./build.sh` (needs a JDK and either the Android SDK via `ANDROID_HOME`, or aapt, apksigner, zipalign, dalvik-exchange, android-sdk-platform-23). Outputs `ChessVariants.apk`.
- Releases are signed with one key, certificate SHA-256 `db824a3ea2cd6a7a34b833a38d5fda2015c2299c26e055d876ec0a390621f428` (also in `signing.sha256`). It is **not** in the repository: keep the keystore and password backed up, because without them installed copies cannot be updated. Build with `KS_FILE=/path/to/release.keystore KS_PASS_FILE=/path/to/ks.pass ./build.sh`; `NEW_KEY=1` creates a throwaway key for testing.
- Releases: the `Release APK` workflow (Actions tab > Run workflow, on `main`) builds, signs and publishes a GitHub Release. It needs the repository secrets `KEYSTORE_BASE64` and `KS_PASS` and fails on any other certificate.
- **Piece movement** (Settings): speed Off, Fast, Normal or Slow, and style Straight (default), Settle (a small sway as the piece lands) or Jump (a hop), as lichess and chess.com offer. Independent of *Interface animations*.
- **Voice** (Settings): spoken commentary, off until a voice is chosen. In the review it comments on the moves (the verdict, the better move, a missed or allowed mate, the end of the game); in games against the computer it says the computer's moves and the computer chats a little (a gift, a good move of yours, captures, the result). *How much it talks* (key moments, normal, chatty), speed and volume can be set. Every remark has several wordings used in turn (tools/voice/phrases.json). *Kokoro* is five Kokoro-82M voices recorded once at build time (tools/voice/render.py) and shipped as Opus clips in www/voice/ (about 3.4 MB for all five); no model runs on the phone, so it is instant and works offline. *Phone* reads the same remarks with Android's text-to-speech.
- Settings, the game in progress and saved games are stored in the WebView's localStorage (`cos_*` keys).
- Tests: `node tools/app-tests/replay.js` (save/restore, FEN start, undo), the two-device tests below, and the engine suites. To try the UI in a desktop browser, serve `app/src/main/assets/www` with any static server (for example `python3 -m http.server -d app/src/main/assets/www`).

## Two devices (same Wi-Fi or hotspot)
Play > Opponent > **2 devices**. One phone taps **Host a game** and chooses the surface, side and clock; the other joins:
- **With the app**: Join a game lists the games hosted on the network (Android network service discovery, `_cvchess._tcp`), or the guest types the address the host shows.
- **Without the app**: the host shows a QR code with its address (`http://<address>:47323/`). Any phone's camera or browser opens it (iPhone included) and plays in the browser: the host serves the game's own files and a WebSocket, so the guest installs nothing.
- **No shared Wi-Fi?** *Create a Wi-Fi network for it* (Android 8+) starts a local-only hotspot and shows a second QR code that joins it (the standard `WIFI:` code that phone cameras understand) plus its name and password. No internet is needed. Android asks once for the permission this needs (Nearby devices on Android 13+, Location before that); some phones also need Location turned on, and the host may leave its own Wi-Fi while the network is up.

Rematch, draw offers, resignation and flags reach the other device; Undo and Hint are off in these games.
- `LanLink.java`: one port (47323, or any free port if taken) for both kinds of guest, told apart by the first byte: another app speaks newline-delimited JSON over TCP; a browser gets the files from `www/` (no path outside it) and a WebSocket at `/ws` carrying the same messages. A ping every 4 s and a 15 s read timeout notice dropped links. The newest player connection replaces the previous one.
- `MainActivity`: the bridge (`NativeApp.lan*`), service discovery, and the local-only hotspot. `app/src/stubs/` holds compile-only stand-ins for the Android 8+/11+ hotspot API, because `build.sh` compiles against API 23 (see its README).
- `www/js/lan.js`: the protocol (documented at the top of the file), the transports (app, web guest, a two-tab BroadcastChannel for desktop testing) and the UI; `www/js/qr.js`: a small QR encoder (no network needed). Each device checks every incoming move with its own rules; the host's game is the reference when they disagree. A dropped guest reconnects by itself (a browser guest that reloads the page is put back into the game), and an unfinished network game is saved like any other (`cos_game`).
- Clocks: a move carries the mover's remaining time, so the network delay is never charged to either player. A player whose own clock reaches zero loses at once; the other side waits 3 s for a last move before calling the flag.
- The link is neither encrypted nor authenticated: it is meant for a trusted local network.
- Tests: `node tools/app-tests/lan-e2e.js` (two app tabs: moves, draw offer, resync, resign, rematch, restore after restart), `node tools/app-tests/web-guest-e2e.js` (the real Java host on the JVM serving a browser guest: QR codes, redirect, WebSocket play, reload and resync, resignation; plus the updater screens), `tools/lan-tests/run.sh` (the Java link: TCP and WebSocket, files, path traversal, timeouts, reconnects). Both `.js` tests take a screenshot folder as an optional argument and need Playwright.

## Updates
Settings > Updates shows the version and **Check for updates**; with *Check automatically* on (default) the app looks once a day and shows a banner when a newer version is published. **Update** downloads it and hands it to Android's installer, which asks the user to confirm (the first time, Android also asks to allow installing from this app).
- Source: the latest GitHub release of `ARHeritiana/Chess-variants` (`Updater.REPO`), file `update.json` (`https://github.com/<repo>/releases/latest/download/update.json`). No account or token is used.
- **Only what changed is downloaded**: each release carries deltas from the APKs of the previous three releases (`tools/apkdelta.py`, rsync-style matching; unchanged files keep their compressed bytes, so 2.0 to 2.1 is about 90 KB instead of 5.8 MB). The app looks for the delta made from the exact APK it is running (by SHA-256), rebuilds the new APK from it (`ApkDelta.java`), and checks the result against the SHA-256 in `update.json`; if anything does not match it downloads the full APK instead, which is checked the same way. Android installs the result only if it is signed with the same key as the installed app.
- Releasing: Actions > *Release APK* with a higher version code (and optional notes for the banner). The workflow builds, makes the deltas and `update.json`, and publishes them with the APK. The workflow refuses a version code that is not higher than the latest release.
- Version 2.0 has no updater and was signed with a different key: copy your games (Game > Copy PGN), uninstall it, then install 2.1 or later by hand once. Later versions arrive in the app.
- Tests: `tools/update-tests/run.sh [OLD.apk NEW.apk]` (deltas made by the Python tool, applied by the app's Java code, compared byte for byte).

## Maia opponent (Classical surface only)
- `www/js/maia.js` runs [Maia](https://maiachess.com) (lc0-format nets, 6 blocks x 64 filters, SE) in plain JS: no native code, no network. It plays by sampling the policy head over the legal moves (temperature 1, top-95% nucleus), so it makes human-like mistakes. No search.
- Weights: `www/maia/maia-{1100,1500,1900}.bin` (BN-folded fp16, ~1.2 MB each) + `maia-map.json` (lc0 policy tables). Source nets: `maia_weights/*.pb.gz` in github.com/CSSLab/maia-chess.
- `tools/convert.py` regenerates the .bin files from the .pb.gz nets (needs lczero-training's `net.proto`, `policy_index.py`, `lc0_az_policy_map.py`, protobuf, numpy). Any other Maia level (1200-1800) works the same; add it to `MAIAS`/`OPS` in app.js.
- Maia is trained on standard chess, so on Cylinder / Bounce surfaces the opponent falls back to the built-in engine (Maia buttons are disabled there).

## Stockfish and game review
- **Opponent**: New game > Play against > Maia (default, 1500) | Stockfish | Built-in | Two players. Stockfish levels are UCI_Elo limits (1500/2000/2500) plus Max (full strength). Maia and Stockfish need the Classical surface; on Cylinder/Bounce the built-in engine plays.
- **Stockfish 19 lite (single-thread WASM, GPL-3)** lives in `www/js/sf/` and runs in a Web Worker (`js/sf.js` is the wrapper). `MainActivity` serves `.wasm` as `application/wasm`, which the streaming loader requires. Source/licence: github.com/nmrugg/stockfish.js, `js/sf/COPYING.txt`.
- **Game review** (Game > Review game, the result card, or Library > Review on a saved game; works on any game with moves, not only finished ones). Every position is analysed, then each move is graded by the win probability it gave away: Best, Excellent, Good, Inaccuracy (5-10%), Mistake (10-20%), Blunder (20%+). Accuracy uses the Lichess formula. Engines: Stockfish (default; Fast/Standard/Deep = 250/600/1500 ms per position), Maia 1100/1500/1900 (value head win/draw/loss + "how many players of this rating would play it" + exact mate-in-1 check, because Maia has no search), and the built-in engine on the variant surfaces.
  - **Summary**: accuracy for both sides, the evaluation graph, how many moves of each grade each side played, and a list of key moments (mistakes and blunders) that jump into the walkthrough.
  - **Walkthrough**: step through the game with Next/Previous (or the move list, the graph, the arrow keys). Each move gets a grade badge on the board, the evaluation, a plain-language verdict, the engine's better move as a green arrow (the move actually played as a red one for mistakes and blunders), the best line, and a vertical eval bar beside the board. "Mistake" buttons jump between the critical moments.
  - **Try your own moves**: play any legal move on the board during the review to start a "what if" line from that position. The line shows in the move list after a marker, each new position is evaluated with the review's engine and settings, and each move is graded like the game's own. Previous/Next and the arrow keys step through the line; **Resume game** (or Back, Escape, or tapping a game move) returns to the game at the move where the line started, which is never changed. Works on every surface and with the board flipped.
  - The card shows the evaluation as a number (White's point of view: +0.3, -1.2, +M3 = White mates in 3). A move that lets the opponent force mate, when no mate was forced before, is graded at least a Mistake.
  - The captured pieces and material count follow the position on the board, also when browsing a game.
  - Analyses are cached per game and, for saved games, stored with the game, so reopening a review is instant.
- `www/js/review.js` holds all review logic and drives the same move browser as normal play (`viewTo`); `maia/*.bin` also contain Maia's value head (regenerate with `tools/convert.py`).

## Menu
Four tabs: **Play** (surface, opponent, level, side, time control; host or join a two-device game), **Game** (review, draw, copy PGN/FEN), **Library** (saved games, import) and **Settings** (appearance, board, piece movement, sound, voice, screen, updates; each section folds open and closed). Maia and Stockfish only play standard chess, so they are not offered at all on Cylinder and Bounce, where the built-in engine is the opponent. On Classical you pick Maia, Stockfish or the built-in engine and then the level (for the built-in engine: how long it may think).

## Threads
Nothing heavy runs on the UI thread: Stockfish (`js/sf.js`), the built-in engine (`js/engine-worker.js`, used through `Eng.searchAsync`) and Maia (`js/maia-worker.js`, used through `js/maia-proxy.js`) each run in a Web Worker, so the board, animations and Back button stay responsive while the computer thinks. If a worker cannot start the same code runs on the UI thread. If Stockfish crashes or stops answering, its worker is replaced and the search retried once; starting a new game cancels any search in progress.

## Built-in engine (`engine-rs/` Rust → WebAssembly, `www/js/engine.js` JS fallback)
Rewritten for speed and strength on all four surfaces (Classical, Cylinder, Bounce sides, Bounce all): mailbox board with per-surface precomputed ray/knight/king/pawn tables that mirror `step()`/`adv()` exactly, make/unmake, Zobrist hashing, typed-array transposition table, PVS with aspiration windows, reverse futility, futility/late-move pruning, LMR, killers + history, check extensions, quiescence with check evasions, and an evaluation with surface-normalised mobility, king-zone attacks, pawn structure, passed pawns and rook activity. About 250k nodes/s in Node.
- Null-move pruning is disabled on Cylinder (wrap-around makes it unsound: 65% -> 97% score vs the old engine at 100 ms/move).
- Rules are verified against the app's own move generator: `tools/engine-tests/test_gen.js` (0 mismatches over ~19k random positions plus perft, all surfaces). `match.js <mode> <openings> <ms>` plays it against the old engine (`app.old.js`). At 100 ms/move the new engine scored 85% Classical, 97% Cylinder (after the null-move fix), 98% Bounce-sides, 85% Bounce-all; at 400 ms the margin is smaller (Cylinder 69% over a small sample).
- **Thinking time** instead of levels: the engine always searches as deep as it can within a time limit that you choose (1, 3, 10 or 30 s per move, default 3 s; less when the clock is low). More time means stronger play.
- **Benchmark** (`tools/engine-tests/vs_sf.js`, Classical, against Stockfish limited with UCI_Elo, 24 games per row, equal time per move): at 1 s the engine scored 83% against Stockfish 1500, 79% against 2000 and 29% against 2500; at 3.5 s it scored 20/24 against Stockfish 2000. Stockfish's own Elo scale is only approximate at these time controls, and the variant surfaces have no reference opponent.

### Rust / WebAssembly engine (`engine-rs/`)
- `engine-rs/src/lib.rs` is a line-by-line port of `engine.js` to Rust (no dependencies, ~57 KB of WASM). Same rules tables, search, pruning and evaluation; plus a 2^20-entry transposition table (was 2^19) and an xorshift RNG for the move noise.
- `www/js/engine-wasm.js` loads `www/js/rs/engine.wasm` after startup and then swaps `Eng.search/legalMoves/perft/evalState` for the WASM versions. `engine.js` stays as the fallback: it plays until the module has loaded, and takes over again if WASM fails to load or traps (`Eng.engine` is `'rust-wasm'` or `'js'`).
- Rebuild: `engine-rs/build.sh` (rust + `wasm32-unknown-unknown` target, optional `wasm-opt`), then `./build.sh` for the APK. `.cargo/config.toml` pins an MVP-ish feature set (no bulk-memory) so older WebViews can still instantiate the module; sign-ext and mutable-globals (WebView 74+) are still used.
- Strength calibration: `node tools/engine-tests/vs_sf.js <sfElo> <games> <engMs> <sfMs> [workers]` plays the built-in engine against Stockfish (UCI_Elo limited) on Classical and prints an Elo estimate.
- Tests (Node): `tools/engine-tests/test_rs.js` (Rust move generation vs the original rules in `app.old.js`, perft, eval), `speed_rs.js` (nodes/s, JS vs Rust), `match_rs.js <mode> <openings> <ms>` (Rust vs JS at equal time per move).

## License
GPL-3.0-or-later (see `LICENSE`); third-party components are listed in `NOTICE`.

## Future work

See [FUTURE_WORK.md](FUTURE_WORK.md) for reported mobile game-review and Cylinder-game defects, planned improvements, and regression checks.
