#!/usr/bin/env python3
"""
Extract all 18 full IELTS practice tests (Listening, Academic/GT Reading,
Academic/GT Writing, Speaking) + embedded MP3 URLs + answers + transcripts
from IELTSforFREE-practice-tests.pdf -> public/data/ielts_tests.json.
"""
import json
import os
import re
import sys
from pathlib import Path
import pdfplumber

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_IELTS_DIR", REPO_ROOT / "sources"))
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCES_DIR / "IELTSforFREE-practice-tests.pdf"
OUT = REPO_ROOT / "public" / "data" / "ielts_tests.json"

NOISE_RE = re.compile(
    r"^(IELTSforFREE\.com\s+IELTS Practice Tests|Free IELTS preparation, with no signup.*|NO SIGNUP\..*|\d+)$",
    re.I,
)


def clean_page_text(text: str) -> str:
    lines = []
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or NOISE_RE.match(line):
            continue
        lines.append(line)
    return "\n".join(lines)


def split_chapters(pdf):
    chapters = []
    current = None
    for idx, page in enumerate(pdf.pages):
        raw = page.extract_text() or ""
        m = re.search(r"CHAPTER\s+(\d+)\s*\n([^\n]+)", raw)
        if m:
            if current:
                chapters.append(current)
            current = {
                "num": int(m.group(1)),
                "title": m.group(2).strip(),
                "start_page": idx + 1,
                "pages": [],
                "audio_urls": [],
            }
        if current:
            current["pages"].append((idx + 1, clean_page_text(raw)))
            for h in (page.hyperlinks or []):
                uri = h.get("uri") or ""
                if uri.lower().endswith(".mp3") or "audio-files" in uri.lower():
                    if uri not in current["audio_urls"]:
                        current["audio_urls"].append(uri)
    if current:
        chapters.append(current)
    return chapters


def parse_answer_lines(answer_text: str):
    """Extract numbered answers (1-40) + explanations, stopping before band tables."""
    answers = []
    expected_next = 1
    # Allow decimals/colons like "7.95" or "12.00" inside the answer token without splitting.
    pattern = re.compile(
        r"^(\d{1,2}(?:\s+and\s+\d{1,2})?)\s+((?:\d+[.,:]\d+|[^\n.]){1,45}?)(?:\.\s*(.*))?$"
    )
    stop_re = re.compile(
        r"^(Your approximate band|Correct answers\b|This book is free\b)",
        re.I,
    )
    for line in answer_text.splitlines():
        s = line.strip()
        if not s or len(s) < 3:
            continue
        if stop_re.match(s):
            break
        # Skip heading/band-conversion noise
        if re.match(r"^(ANSWERS|The answers|Listening|Reading|Score|Band|Raw score)", s, re.I):
            continue
        m = pattern.match(s)
        if m and not s.lower().startswith(("in ", "the ", "note ", "write ")):
            num_str = m.group(1)
            ans = m.group(2).strip()
            exp = (m.group(3) or "").strip()
            nums = [int(n) for n in re.findall(r"\d+", num_str)]
            valid_seq = (
                bool(nums)
                and all(1 <= n <= 40 for n in nums)
                and nums[0] >= expected_next
                and nums[0] <= expected_next + 4
            )
            # Filter out wrapped numbers inside explanations (e.g. "12 hours.")
            if valid_seq and len(ans.split()) <= 6 and not re.search(r"\bor more\b|\bBand\s*\d", ans, re.I):
                answers.append({"num": num_str, "answer": ans, "explanation": exp})
                expected_next = nums[-1] + 1
                continue
        if answers and len(answers[-1]["explanation"]) < 520:
            answers[-1]["explanation"] = (answers[-1]["explanation"] + " " + s).strip()
    return answers


def extract_sections(text: str, markers):
    """Split text into named chunks by regex markers in order."""
    hits = []
    for key, pat in markers:
        m = re.search(pat, text, re.M)
        if m:
            hits.append((m.start(), key))
    hits.sort()
    out = {}
    for i, (pos, key) in enumerate(hits):
        end = hits[i + 1][0] if i + 1 < len(hits) else len(text)
        out[key] = text[pos:end].strip()
    return out


def parse_listening(ch):
    full = "\n".join(txt for _, txt in ch["pages"])
    secs = extract_sections(full, [
        ("questions", r"The questions\b"),
        ("answers", r"^ANSWERS\b"),
        ("transcript", r"^TRANSCRIPT\b"),
    ])
    ans_list = parse_answer_lines(secs.get("answers", ""))
    return {
        "id": f"ielts-l-{ch['num']}",
        "title": ch["title"],
        "module": "both",
        "durationMin": 30,
        "audioUrl": ch["audio_urls"][0] if ch["audio_urls"] else "",
        "questionsText": secs.get("questions", full)[:26000],
        "answers": ans_list,
        "answersRaw": secs.get("answers", "")[:16000],
        "transcript": secs.get("transcript", "")[:32000],
        "pages": [ch["start_page"], ch["pages"][-1][0]],
    }


def parse_reading(ch, module: str):
    full = "\n".join(txt for _, txt in ch["pages"])
    secs = extract_sections(full, [
        ("body", r"^PASSAGE\s+1\b|^SECTION\s+1\b|^Reading Passage 1\b"),
        ("answers", r"^ANSWERS\b"),
    ])
    body = secs.get("body", full)
    ans_list = parse_answer_lines(secs.get("answers", ""))
    # Split cleanly into 3 passages/sections, merging detached instruction headers
    parts = re.split(r"(?=^(?:PASSAGE\s+[23]|SECTION\s+[23]|Reading Passage [23])\b)", body, flags=re.M)
    raw_passages = [p.strip() for p in parts if len(p.strip()) > 120]
    passages = []
    for p in raw_passages:
        if passages and re.match(r"^(?:Reading Passage [23]|PASSAGE\s+[23]|SECTION\s+[23])\s*\nYou should spend about", p, re.I):
            passages[-1] = passages[-1] + "\n\n" + p
        else:
            passages.append(p)
    return {
        "id": f"ielts-r-{module[0]}-{ch['num']}",
        "title": ch["title"],
        "module": module,
        "durationMin": 60,
        "passages": passages[:3],
        "answers": ans_list,
        "answersRaw": secs.get("answers", "")[:14000],
        "pages": [ch["start_page"], ch["pages"][-1][0]],
    }


def parse_writing(ch, module: str):
    full = "\n".join(txt for _, txt in ch["pages"])
    secs = extract_sections(full, [
        ("task1", r"^TASK\s+1\b|^Task\s+1\b"),
        ("task2", r"^TASK\s+2\b|^Task\s+2\b"),
        ("models", r"^MODEL ANSWERS\b"),
    ])
    task1 = secs.get("task1", "")[:6000]
    requires_visual = bool(
        module == "academic"
        and re.search(r"\b(chart|graph|diagram|map|table|pie chart|bar chart|line graph|below)\b", task1, re.I)
    )
    return {
        "id": f"ielts-w-{module[0]}-{ch['num']}",
        "title": ch["title"],
        "module": module,
        "durationMin": 60,
        "requiresVisual": requires_visual,
        "task1": task1,
        "task2": secs.get("task2", "")[:6000],
        "models": secs.get("models", "")[:14000],
        "pages": [ch["start_page"], ch["pages"][-1][0]],
    }


def parse_speaking(ch):
    full = "\n".join(txt for _, txt in ch["pages"])
    secs = extract_sections(full, [
        ("part1", r"^PART\s+1\b|^Part\s+1\b"),
        ("part2", r"^PART\s+2\b|^Part\s+2\b"),
        ("part3", r"^PART\s+3\b|^Part\s+3\b"),
        ("models", r"^MODEL ANSWERS\b"),
    ])
    return {
        "id": f"ielts-s-{ch['num']}",
        "title": ch["title"],
        "module": "both",
        "durationMin": 14,
        "part1": secs.get("part1", "")[:4000],
        "part2": secs.get("part2", "")[:4000],
        "part3": secs.get("part3", "")[:4000],
        "models": secs.get("models", "")[:12000],
        "pages": [ch["start_page"], ch["pages"][-1][0]],
    }


def main():
    with pdfplumber.open(SRC) as pdf:
        chapters = split_chapters(pdf)

    out = {
        "source": SRC.name,
        "listening": [],
        "readingAcademic": [],
        "readingGeneral": [],
        "writingAcademic": [],
        "writingGeneral": [],
        "speaking": [],
    }
    for ch in chapters:
        t = ch["title"].lower()
        if "listening practice test" in t:
            out["listening"].append(parse_listening(ch))
        elif "academic reading practice test" in t:
            out["readingAcademic"].append(parse_reading(ch, "academic"))
        elif "general training reading practice test" in t:
            out["readingGeneral"].append(parse_reading(ch, "general"))
        elif "academic writing practice test" in t:
            out["writingAcademic"].append(parse_writing(ch, "academic"))
        elif "general training writing practice test" in t:
            out["writingGeneral"].append(parse_writing(ch, "general"))
        elif "speaking practice test" in t:
            out["speaking"].append(parse_speaking(ch))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB): "
        f"L={len(out['listening'])}, RA={len(out['readingAcademic'])}, RG={len(out['readingGeneral'])}, "
        f"WA={len(out['writingAcademic'])}, WG={len(out['writingGeneral'])}, S={len(out['speaking'])}"
    )


if __name__ == "__main__":
    main()
