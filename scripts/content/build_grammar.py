#!/usr/bin/env python3
"""Extract GramaticaIngles.pdf into public/data/grammar.json."""
from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from collections import OrderedDict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_SOURCES_DIR", REPO_ROOT / "sources"))
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCES_DIR / "GramaticaIngles.pdf"
OUT = REPO_ROOT / "public" / "data" / "grammar.json"
TEXT_CACHE = Path("/private/tmp/gram_pp.txt")

# Explicit top-level section headings from GramaticaIngles.pdf (sub-headings like FORMAS/USOS stay inside parent).
SUB_HEADINGS = {
    "GRAMÁTICA",
    "INGLES",
    "GRAMÁTICA DE INGLÉS",
    "PRESENTE",
    "PASADO",
    "PRESENTE:",
    "PASADO:",
    "PRESENTE PASADO",
    "FORMAS",
    "FORMAS:",
    "USOS",
    "USOS:",
    "POSICION",
    "FORMACION",
    "COMPARATIVOS",
    "SUPERLATIVOS",
    "DETERMINANTES POSESIVOS",
    "PRONOMBRES POSESIVOS",
    "NUMERALES CARDINALES NUMERALES ORDINALES",
    "1) GRIEGO:",
    "2) LATÍN:",
    "COMPARATIVO+THAN",
    "POSITIVO+THAN",
    "NOMBRE DEL POSEEDOR+MARCA DE GENITIVO+COSA POSEIDA.",
    "1) CONDICIONALES POSIBLES O PROBABLES:",
    "2) CONDICIONALES IMPROBABLES:",
    "3) CONDICIONALES PRESENTES IMPOSIBLES:",
    "4) CONDICIONALES PASADAS IMPOSIBLES:",
    "RUBBISH.",
    "LOWER LAYERS OF THE CHALK.",
    "============THE END===========",
}


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    norm = re.sub(r"[^a-z0-9]+", "-", norm.lower()).strip("-")
    return norm[:64] or "section"


def load_pages() -> dict[int, str]:
    if len(sys.argv) <= 2 and TEXT_CACHE.exists():
        raw = TEXT_CACHE.read_text(encoding="utf-8")
        parts = re.split(r"<<<PAGE (\d+)>>>", raw)
        return {int(parts[i]): parts[i + 1] for i in range(1, len(parts), 2)}
    import pdfplumber

    pages: dict[int, str] = {}
    with pdfplumber.open(PDF) as pdf:
        for idx, page in enumerate(pdf.pages, start=1):
            pages[idx] = page.extract_text() or ""
    return pages


def is_top_heading(line: str) -> bool:
    s = line.strip()
    if not s or len(s) < 6 or len(s) > 72:
        return False
    if s in SUB_HEADINGS:
        return False
    if s.startswith("====") or s.endswith("."):
        return False
    if not s.isupper():
        return False
    # Must contain at least 4 letters
    letters = [c for c in s if c.isalpha()]
    return len(letters) >= 4


def parse_grammar(pages: dict[int, str]) -> dict:
    sections: OrderedDict[str, dict] = OrderedDict()
    cur: dict | None = None
    body_lines: list[str] = []

    def flush() -> None:
        nonlocal cur, body_lines
        if cur is not None:
            # Collapse excessive blank lines while preserving table/example line breaks
            cleaned: list[str] = []
            blank = False
            for ln in body_lines:
                if not ln.strip():
                    if not blank and cleaned:
                        cleaned.append("")
                    blank = True
                else:
                    cleaned.append(ln.rstrip())
                    blank = False
            cur["body"] = "\n".join(cleaned).strip()
            if cur["body"]:
                sections[cur["id"]] = cur
        cur = None
        body_lines = []

    for pno in sorted(pages):
        if pno < 2:
            continue
        for raw in pages[pno].splitlines():
            s = raw.strip()
            if "THE END" in s:
                flush()
                return {"sections": sections}
            if pno == 2 and s == "GRAMÁTICA DE INGLÉS":
                continue
            if is_top_heading(s):
                flush()
                base_id = slugify(s)
                sid = base_id
                n = 2
                while sid in sections:
                    sid = f"{base_id}-{n}"
                    n += 1
                title = s.capitalize()
                cur = {"id": sid, "title": title, "rawTitle": s, "pages": [pno], "body": ""}
                continue
            if cur is not None:
                if pno not in cur["pages"]:
                    cur["pages"].append(pno)
                body_lines.append(raw)

    flush()
    return {"sections": sections}


def main() -> None:
    pages = load_pages()
    data = parse_grammar(pages)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"grammar: {len(data['sections'])} sections -> {OUT}")
    for sec in data["sections"].values():
        print(f"  {sec['id']:45s} p{sec['pages'][0]}-{sec['pages'][-1]} ({len(sec['body'])} chars)")


if __name__ == "__main__":
    main()
