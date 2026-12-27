#!/usr/bin/env python3
"""
Extract:
- 480 graded words A1-C2 + 10-question quizzes from IELTSforFREE-vocabulary-levels.pdf
- 23 IELTS topics + grouped terms from IELTSforFREE-topic-vocabulary.pdf
-> public/data/ielts_vocab.json
"""
import json
import os
import re
from pathlib import Path
import pdfplumber

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_IELTS_DIR", REPO_ROOT / "sources"))
LVL_SRC = SOURCES_DIR / "IELTSforFREE-vocabulary-levels.pdf"
TOP_SRC = SOURCES_DIR / "IELTSforFREE-topic-vocabulary.pdf"
OUT = REPO_ROOT / "public" / "data" / "ielts_vocab.json"

POS_SET = {"noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "phrase", "determiner"}
NOISE_RE = re.compile(
    r"^(IELTSforFREE\.com.*|Free IELTS preparation.*|NO SIGNUP\..*|\d+)$",
    re.I,
)


def clean_lines(text: str):
    out = []
    for raw in (text or "").splitlines():
        s = raw.strip()
        if not s or NOISE_RE.match(s):
            continue
        out.append(s)
    return out


def parse_level_vocab():
    levels = []
    with pdfplumber.open(LVL_SRC) as pdf:
        chapters = []
        cur = None
        for idx, page in enumerate(pdf.pages):
            raw = page.extract_text() or ""
            m = re.search(r"Level\s+(A1|A2|B1|B2|C1|C2)\s+vocabulary", raw)
            if m and idx >= 3:
                if cur:
                    chapters.append(cur)
                cur = {"level": m.group(1), "lines": []}
            if cur:
                cur["lines"].extend(clean_lines(raw))
        if cur:
            chapters.append(cur)

    for ch in chapters:
        lv = ch["level"]
        lines = ch["lines"]
        # Split list vs practice quiz vs answers
        try:
            prac_idx = next(i for i, l in enumerate(lines) if l == "Practice exercise")
        except StopIteration:
            prac_idx = len(lines)
        try:
            ans_idx = next(i for i, l in enumerate(lines) if l.startswith("Answers and explanations"))
        except StopIteration:
            ans_idx = len(lines)

        list_lines = lines[:prac_idx]
        quiz_lines = lines[prac_idx + 1 : ans_idx]
        ans_lines = lines[ans_idx + 1 :]

        # Parse word entries:
        #   word  definition
        #   pos   example sentence
        words = []
        i = 0
        while i < len(list_lines) - 1:
            l1 = list_lines[i]
            l2 = list_lines[i + 1]
            # Check if line 2 begins with a part of speech
            m_pos = re.match(r"^(noun|verb|adjective|adverb|preposition|conjunction|pronoun|determiner|phrase)\s+(.+)$", l2, re.I)
            if m_pos:
                m_w = re.match(r"^([a-zA-Z][a-zA-Z\-' ]{0,26}?)\s{1,}(.+)$", l1)
                if m_w:
                    term = m_w.group(1).strip()
                    defn = m_w.group(2).strip()
                    pos = m_pos.group(1).lower()
                    ex = m_pos.group(2).strip()
                    if len(term.split()) <= 3 and term.lower() not in {"the", "level", "a1", "a2", "b1", "b2", "c1", "c2"}:
                        words.append({
                            "id": f"ivl-{lv.lower()}-{len(words)+1}",
                            "level": lv,
                            "term": term,
                            "pos": pos,
                            "definition": defn,
                            "example": ex,
                        })
                        i += 2
                        continue
            i += 1

        # Parse 10-question quiz
        quiz = []
        ans_map = {}
        for l in ans_lines:
            ma = re.match(r"^(\d{1,2})\s+([A-D]),\s*([^.]+)\.\s*(.*)$", l)
            if ma:
                ans_map[int(ma.group(1))] = {
                    "letter": ma.group(2),
                    "index": "ABCD".index(ma.group(2)),
                    "word": ma.group(3).strip(),
                    "explanation": ma.group(4).strip(),
                }

        qi = 0
        while qi < len(quiz_lines):
            mq = re.match(r"^(\d{1,2})\s+(.+)$", quiz_lines[qi])
            if mq:
                qnum = int(mq.group(1))
                prompt = mq.group(2).strip()
                opts = []
                j = qi + 1
                while j < len(quiz_lines) and len(opts) < 4:
                    mo = re.match(r"^([A-D])\s+(.+)$", quiz_lines[j])
                    if mo:
                        opts.append(mo.group(2).strip())
                        j += 1
                    else:
                        break
                if len(opts) == 4 and qnum in ans_map:
                    quiz.append({
                        "id": f"q-{lv.lower()}-{qnum}",
                        "num": qnum,
                        "prompt": prompt,
                        "options": opts,
                        "answer": ans_map[qnum]["index"],
                        "word": ans_map[qnum]["word"],
                        "explanation": ans_map[qnum]["explanation"],
                    })
                qi = j
                continue
            qi += 1

        levels.append({"level": lv, "words": words, "quiz": quiz})
    return levels


def parse_topic_vocab():
    topics = []
    with pdfplumber.open(TOP_SRC) as pdf:
        chapters = []
        cur = None
        for idx, page in enumerate(pdf.pages):
            if idx < 2:
                continue
            raw = page.extract_text() or ""
            m = re.search(r"CHAPTER\s+(\d+)\s*\n([^\n]+)", raw)
            if m:
                if cur:
                    chapters.append(cur)
                cur = {"num": int(m.group(1)), "title": m.group(2).strip(), "lines": []}
            if cur:
                cur["lines"].extend(clean_lines(raw))
        if cur:
            chapters.append(cur)

    for ch in chapters:
        items = []
        for l in ch["lines"]:
            # Skip prose paragraphs and headers
            if len(l) > 130 or l.endswith(".") or l.startswith(("CHAPTER", "IELTS vocabulary", "Six groups", "Five groups", "Four groups")):
                continue
            m = re.match(r"^([A-Za-z][A-Za-z\-'/ ]{1,34}?)\s{1,}([a-z].{8,})$", l)
            if m:
                term = m.group(1).strip()
                defn = m.group(2).strip()
                if len(term.split()) <= 5 and not term.lower().startswith(("in ", "the ", "this ", "these ", "many ", "when ", "if ", "most ")):
                    if not any(x["term"] == term for x in items):
                        items.append({
                            "id": f"ivt-{ch['num']}-{len(items)+1}",
                            "term": term,
                            "definition": defn,
                        })
        topics.append({
            "id": f"top-{ch['num']}",
            "title": ch["title"],
            "entries": items[:60],
        })
    return topics


def main():
    levels = parse_level_vocab()
    topics = parse_topic_vocab()
    data = {
        "sources": [LVL_SRC.name, TOP_SRC.name],
        "levels": levels,
        "topics": topics,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    total_words = sum(len(l["words"]) for l in levels)
    total_quiz = sum(len(l["quiz"]) for l in levels)
    total_topic_entries = sum(len(t["entries"]) for t in topics)
    print(
        f"Wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB): "
        f"{len(levels)} levels ({total_words} words, {total_quiz} quiz items), "
        f"{len(topics)} topics ({total_topic_entries} entries)"
    )


if __name__ == "__main__":
    main()
