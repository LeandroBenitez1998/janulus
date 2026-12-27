#!/usr/bin/env python3
"""Extract English PATH vocabulario.pdf into public/data/vocab.json."""
from __future__ import annotations

import json
import os
import re
import sys
from collections import OrderedDict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_SOURCES_DIR", REPO_ROOT / "sources"))
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCES_DIR / "English PATH vocabulario.pdf"
OUT = REPO_ROOT / "public" / "data" / "vocab.json"
TEXT_CACHE = Path("/private/tmp/vocab_pp.txt")

LEVEL_RANGES = [
    ("A1", 1, 20),
    ("A2", 21, 35),
    ("B1", 36, 52),
    ("B2", 53, 69),
    ("C1", 70, 87),
]


def level_for_topic(num: int) -> str:
    for lv, lo, hi in LEVEL_RANGES:
        if lo <= num <= hi:
            return lv
    return "EXTRA"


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


TOPIC_HEAD_RE = re.compile(r"^(\d{1,2})\.\s+([A-ZÁÉÍÓÚÑ].{2,90})$")
SUBSEC_RE = re.compile(r"^(\d{1,2}\.\d{1,2})\.?\s+(.+)$")
ENTRY_RE = re.compile(r"^(.{1,90}?)\s+[–—-]\s+(.+)$")
PAGE_NUM_RE = re.compile(r"^\d{1,3}$")
SKIP_RE = re.compile(r"^(?:ÍNDICE|Anexos\s*[-–]|Bloque\s+\d+\s*[–-])", re.I)


def clean_spaces(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def split_example(lines: list[str]) -> tuple[str, str]:
    joined = clean_spaces(" ".join(lines))
    if not joined:
        return "", ""
    # Match trailing parenthesized Spanish translation, e.g. "I have a red car. (Tengo un coche rojo.)"
    m = re.match(r"^(.*?)\s*\(([^()]+)\)\s*\.?$", joined)
    if m:
        return clean_spaces(m.group(1)), clean_spaces(m.group(2))
    # Fallback: first '(' opens translation even if closing ')' was cut across pages
    idx = joined.rfind("(")
    if idx > 3:
        en = clean_spaces(joined[:idx])
        es = clean_spaces(joined[idx + 1 :].rstrip(")"))
        return en, es
    return joined, ""


def is_term_line(line: str, prev_was_term: bool) -> bool:
    if prev_was_term:
        return False
    m = ENTRY_RE.match(line)
    if not m:
        return False
    left, right = m.group(1).strip(), m.group(2).strip()
    if not left or not right:
        return False
    # Exclude ordinary example sentences that happen to contain a hyphen/dash
    if left.startswith("(") or left.endswith("."):
        return False
    if len(left.split()) > 8 or len(right.split()) > 12:
        return False
    # Avoid splitting lines containing inline parenthesized translation
    if "(" in right and ")" in right and "." in left:
        return False
    return True


def parse_vocab(pages: dict[int, str]) -> dict:
    topics: OrderedDict[str, dict] = OrderedDict()
    cur_topic: dict | None = None
    cur_subsec = ""
    cur_entry: dict | None = None
    pending_ex: list[str] = []
    seen_topic_nums: set[int] = set()
    stopped_at_annex = False

    def flush_entry() -> None:
        nonlocal cur_entry, pending_ex
        if cur_entry is not None:
            ex_en, ex_es = split_example(pending_ex)
            cur_entry["exampleEn"] = ex_en
            cur_entry["exampleEs"] = ex_es
            if cur_topic is not None:
                cur_topic["entries"].append(cur_entry)
        cur_entry = None
        pending_ex = []

    for pno in sorted(pages):
        if pno < 6 or stopped_at_annex:
            continue
        lines = pages[pno].splitlines()
        for raw in lines:
            s = raw.strip()
            if not s or PAGE_NUM_RE.match(s):
                continue
            if re.match(r"^(?:Anexos|Bloque\s+1\s*[–-]\s*Tablas)", s, re.I) and cur_topic and cur_topic["number"] >= 85:
                flush_entry()
                stopped_at_annex = True
                break
            if SKIP_RE.match(s):
                continue
            # Check subsection header first (e.g. "1.1. Colores básicos")
            ms = SUBSEC_RE.match(s)
            if ms and cur_topic is not None and ms.group(1).startswith(f"{cur_topic['number']}."):
                flush_entry()
                cur_subsec = clean_spaces(s)
                continue
            # Check new numbered topic header (monotonic / expected range 1..87)
            mt = TOPIC_HEAD_RE.match(s)
            if mt and not re.match(r"^\d+\.\d+", s):
                num = int(mt.group(1))
                title = clean_spaces(mt.group(2))
                expected_next = 1 if not seen_topic_nums else max(seen_topic_nums) + 1
                if 1 <= num <= 87 and num not in seen_topic_nums and num == expected_next:
                    flush_entry()
                    seen_topic_nums.add(num)
                    tid = f"V-{num}"
                    cur_topic = {
                        "id": tid,
                        "number": num,
                        "level": level_for_topic(num),
                        "title": title,
                        "intro": "",
                        "entries": [],
                    }
                    topics[tid] = cur_topic
                    cur_subsec = ""
                    continue
            if cur_topic is None:
                continue
            # Entry line: "Term – traducción"
            if is_term_line(s, prev_was_term=False):
                # Do not treat Spanish prose containing " – " inside an intro as an entry
                if cur_subsec == "" and not cur_topic["entries"] and len(cur_topic["intro"]) < 260 and s.endswith("."):
                    cur_topic["intro"] = clean_spaces(f"{cur_topic['intro']} {s}")
                    continue
                flush_entry()
                m = ENTRY_RE.match(s)
                assert m is not None
                idx = len(cur_topic["entries"]) + 1
                cur_entry = {
                    "id": f"{cur_topic['id']}-{idx:03d}",
                    "subsection": cur_subsec,
                    "term": clean_spaces(m.group(1)),
                    "es": clean_spaces(m.group(2)),
                    "exampleEn": "",
                    "exampleEs": "",
                }
                continue
            if cur_entry is None:
                if len(cur_topic["intro"]) < 500:
                    cur_topic["intro"] = clean_spaces(f"{cur_topic['intro']} {s}")
            else:
                pending_ex.append(s)

    flush_entry()

    levels: OrderedDict[str, dict] = OrderedDict()
    for lv, _, _ in LEVEL_RANGES:
        tids = [t["id"] for t in topics.values() if t["level"] == lv]
        levels[lv] = {"id": lv, "topics": tids}

    return {"levels": levels, "topics": topics}


def main() -> None:
    pages = load_pages()
    data = parse_vocab(pages)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total_entries = sum(len(t["entries"]) for t in data["topics"].values())
    with_ex = sum(1 for t in data["topics"].values() for e in t["entries"] if e["exampleEn"])
    print(f"vocab: {len(data['topics'])} topics, {total_entries} entries ({with_ex} with example) -> {OUT}")
    for lv, info in data["levels"].items():
        cnt = sum(len(data["topics"][tid]["entries"]) for tid in info["topics"])
        print(f"  {lv}: {len(info['topics'])} topics, {cnt} entries")


if __name__ == "__main__":
    main()
