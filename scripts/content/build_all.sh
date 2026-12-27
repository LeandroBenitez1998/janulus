#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
PY="/opt/homebrew/opt/python@3.11/bin/python3.11"
if [ ! -x "$PY" ]; then
  PY="$(command -v python3)"
fi

"$PY" scripts/content/build_workbook.py
"$PY" scripts/content/build_vocab.py
"$PY" scripts/content/build_grammar.py
"$PY" scripts/content/build_curriculum.py
"$PY" scripts/content/validate_data.py
