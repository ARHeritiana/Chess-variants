#!/usr/bin/env bash
# Builds app/src/main/assets/www/js/fsf/fsf-eval.wasm: Fairy-Stockfish's classical evaluation of one position, with no
# search and no threads (the WebView has no shared memory, so the usual multi-threaded WebAssembly build cannot run).
# The result is committed, so the app build does not need this.
#   Needs (Ubuntu 24.04): clang lld wasi-libc libclang-rt-18-dev-wasm32 libc++-18-dev-wasm32 libc++abi-18-dev-wasm32
#   To move to a newer engine: change COMMIT and DATE below, run this, run node tools/app-tests/breakdown.js, and change
#   the date for Fairy-Stockfish in www/js/components.js.
set -euo pipefail
COMMIT=8bb355a57fef194b6ede4764642f3045caf9c287
DATE=20261228
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/../../app/src/main/assets/www/js/fsf/fsf-eval.wasm
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
git init -q "$WORK/fsf"
git -C "$WORK/fsf" fetch -q --depth 1 https://github.com/fairy-stockfish/Fairy-Stockfish "$COMMIT"
git -C "$WORK/fsf" checkout -q FETCH_HEAD
SRC=$WORK/fsf/src
cp "$HERE/thread_native.h" "$SRC/thread_native.h"
SRCS="bitbase bitboard endgame engine evaluate material memory misc movegen movepick pawns position psqt search thread
 timeman tt uci ucioption tune syzygy/tbprobe nnue/network nnue/nnue_accumulator nnue/nnue_misc partner parser piece variant
 xboard nnue/features/half_ka_v2_variants nnue/features/half_kp_shogi"
EMU="-D_WASI_EMULATED_MMAN -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_PROCESS_CLOCKS"
FLAGS="--target=wasm32-wasi -std=c++17 -O2 -fno-exceptions -DNDEBUG"
ENGINE="$FLAGS -DNO_THREADS -DNNUE_EMBEDDING_OFF -DGIT_SHA=${COMMIT:0:7} -DGIT_DATE=$DATE $EMU -isystem $HERE/shim -include nofiles.h -I$SRC"
mkdir "$WORK/obj"
for f in $SRCS; do clang++ $ENGINE -c "$SRC/$f.cpp" -o "$WORK/obj/${f//\//_}.o"; done
clang++ $ENGINE -c "$HERE/eval_main.cpp" -o "$WORK/obj/eval_main.o"
clang++ $FLAGS -c "$HERE/stubs.cpp" -o "$WORK/obj/stubs.o"
(cd "$WORK/obj" && clang++ --target=wasm32-wasi -mexec-model=reactor -O2 -Wl,--strip-all -Wl,-z,stack-size=2097152 *.o \
  -lwasi-emulated-mman -lwasi-emulated-signal -lwasi-emulated-process-clocks -o "$OUT")
chmod 644 "$OUT"
ls -l "$OUT"
