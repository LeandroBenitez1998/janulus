#!/usr/bin/env bash
# Compila el motor Blood (engine/) a WebAssembly para el frontend React.
set -euo pipefail

export PATH="$HOME/.blood/bin:$PATH"
# En macOS, Blood usa LLVM + wasm-ld de Homebrew para el target wasm32.
if [ -d /opt/homebrew/opt/llvm/bin ] && [ -z "${BLOOD_CC:-}" ]; then
  export BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang
fi
if [ -z "${BLOOD_WASM_LD:-}" ] && command -v wasm-ld >/dev/null 2>&1; then
  export BLOOD_WASM_LD="$(command -v wasm-ld)"
fi

cd "$(dirname "$0")/../engine"
blood test
blood build janulus_engine.janulus_root \
  --emit cdylib \
  --target wasm32-unknown-unknown \
  -o ../src/engine/janulus_engine.wasm
echo "ok: src/engine/janulus_engine.wasm"
