#!/usr/bin/env bash
set -e

EMSDK_QUIET=1 source ~/emsdk/emsdk_env.sh

[ -d "src_repo" ] || git clone --depth 1 https://github.com/cvc5/cvc5.git src_repo

cd src_repo
rm -rf build_wasm

./configure.sh unrestricted \
  --static \
  --static-binary \
  --auto-download \
  --no-pyvenv \
  --no-poly \
  --no-editline \
  --wasm=JS \
  --wasm-flags='-O2 -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH=1 -sEXPORTED_RUNTIME_METHODS=["FS","callMain"]' \
  --name=build_wasm

make -C build_wasm -j"$(nproc)" cvc5-bin


cd ..
cp src_repo/build_wasm/bin/cvc5.js cvc5.js
cp src_repo/build_wasm/bin/cvc5.wasm cvc5.wasm
cp src_repo/COPYING LICENSE
