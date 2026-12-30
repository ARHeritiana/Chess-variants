#!/bin/sh
# Builds app/src/main/assets/www/js/maia3.wasm from maia3.c (needs clang and wasm-ld).
cd "$(dirname "$0")" && clang --target=wasm32 -O3 -msimd128 -ffast-math -fno-builtin-memset -fno-builtin-memcpy -nostdlib \
  -Wl,--no-entry -Wl,--export=__heap_base -Wl,--import-memory -Wl,--strip-all \
  -o ../../app/src/main/assets/www/js/maia3.wasm maia3.c
