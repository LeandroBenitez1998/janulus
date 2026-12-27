#!/usr/bin/env python3
"""Validate generated JSON datasets in public/data/."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[2] / "public" / "data"


def main() -> int:
    errors: list[str] = []

    wb = json.loads((DATA_DIR / "workbook.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA_DIR / "vocab.json").read_text(encoding="utf-8"))
    grammar = json.loads((DATA_DIR / "grammar.json").read_text(encoding="utf-8"))
    curr = json.loads((DATA_DIR / "curriculum.json").read_text(encoding="utf-8"))

    # Workbook checks
    wb_topics = len(wb["topics"])
    wb_ex = sum(len(t["exercises"]) for t in wb["topics"].values())
    wb_key = sum(1 for t in wb["topics"].values() for e in t["exercises"] if e.get("hasKey"))
    wb_items = sum(len(e.get("items", [])) for t in wb["topics"].values() for e in t["exercises"])
    wb_bad_paren = [
        (tid, e["number"], it["label"], it.get("answer"))
        for tid, t in wb["topics"].items()
        for e in t["exercises"]
        for it in e.get("items", [])
        if re.search(r"\b[a-f]\s*\(", it.get("answer") or "")
    ]
    if wb_topics != 45:
        errors.append(f"Expected 45 workbook topics, got {wb_topics}")
    if wb_ex < 680 or wb_key < 680:
        errors.append(f"Workbook counts too low: ex={wb_ex}, withKey={wb_key}")
    if wb_bad_paren:
        errors.append(f"Found broken '(' answer delimiters: {wb_bad_paren[:5]}")

    # Vocab checks
    v_topics = len(vocab["topics"])
    v_entries = sum(len(t["entries"]) for t in vocab["topics"].values())
    v_empty = [
        e["id"]
        for t in vocab["topics"].values()
        for e in t["entries"]
        if not e["term"].strip() or not e["es"].strip()
    ]
    if v_topics < 80 or v_entries < 800:
        errors.append(f"Vocab counts too low: topics={v_topics}, entries={v_entries}")
    if v_empty:
        errors.append(f"Found empty vocab entries: {v_empty[:5]}")

    # Grammar checks
    g_secs = len(grammar["sections"])
    if g_secs < 20:
        errors.append(f"Grammar sections too low: {g_secs}")

    # Curriculum link integrity
    for tid, t in curr["topics"].items():
        if tid not in wb["topics"]:
            errors.append(f"Curriculum topic {tid} missing in workbook")
        for gid in t["grammarIds"]:
            if gid not in grammar["sections"]:
                errors.append(f"Curriculum {tid} links missing grammarId {gid}")
        for vid in t["vocabTopicIds"]:
            if vid not in vocab["topics"]:
                errors.append(f"Curriculum {tid} links missing vocabTopicId {vid}")

    print(
        f"Summary:\n"
        f"  workbook:   {wb_topics} topics, {wb_ex} exercises ({wb_key} with key), {wb_items} items\n"
        f"  vocab:      {v_topics} topics, {v_entries} entries\n"
        f"  grammar:    {g_secs} sections\n"
        f"  curriculum: {len(curr['topics'])} linked topics"
    )
    if errors:
        print("ERRORS:")
        for e in errors:
            print(f"  - {e}")
        return 1
    print("OK: all content checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
