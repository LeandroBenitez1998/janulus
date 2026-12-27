#!/usr/bin/env python3
"""
Extract:
- 23 native IELTS listening skill MP3s + signpost words from IELTSforFREE-listening.pdf
- Reading question-type strategies from IELTSforFREE-reading.pdf
- Writing Task 1/2 guides + Band 5 vs Band 9 comparison from IELTSforFREE-writing.pdf
- Speaking Part 1/2 model answers from IELTSforFREE-speaking-answers.pdf & speaking.pdf
-> public/data/ielts_guides.json
"""
import json
import os
import re
from pathlib import Path
import pdfplumber

REPO_ROOT = Path(__file__).resolve().parents[2]
BASE = Path(os.environ.get("JANULUS_IELTS_DIR", REPO_ROOT / "sources"))
OUT = REPO_ROOT / "public" / "data" / "ielts_guides.json"

NOISE_RE = re.compile(
    r"^(IELTSforFREE\.com.*|Free IELTS preparation.*|NO SIGNUP\..*|IELTStestONLINE.*|\d+)$",
    re.I,
)


def clean_text(raw: str) -> str:
    return "\n".join(
        l.strip() for l in (raw or "").splitlines() if l.strip() and not NOISE_RE.match(l.strip())
    )


def nice_audio_title(url: str) -> str:
    stem = url.rstrip("/").split("/")[-1].replace(".mp3", "")
    return stem.replace("-", " ").replace("_", " ").title()


def extract_listening_audios():
    audios = []
    seen = set()
    signposts = []
    with pdfplumber.open(BASE / "IELTSforFREE-listening.pdf") as pdf:
        for idx, page in enumerate(pdf.pages):
            txt = clean_text(page.extract_text() or "")
            if "signpost" in txt.lower() and len(signposts) < 12:
                for line in txt.splitlines():
                    if re.match(r"^(However|Although|Actually|Wait|On the other hand|Firstly|Secondly|Finally|In contrast|Rather|Instead|Actually)\b", line, re.I):
                        if line not in signposts:
                            signposts.append(line[:140])
            for h in (page.hyperlinks or []):
                uri = h.get("uri") or ""
                if uri.lower().endswith(".mp3") and uri not in seen:
                    seen.add(uri)
                    title = nice_audio_title(uri)
                    category = "Signposts" if "signpost" in uri else (
                        "Numbers & Details" if ("number" in uri or "detail" in uri or "personal" in uri) else (
                            "Meaning & Intonation" if ("intonation" in uri or "meaning" in uri) else "IELTS Skill"
                        )
                    )
                    audios.append({
                        "id": f"la-{len(audios)+1}",
                        "title": title,
                        "category": category,
                        "page": idx + 1,
                        "url": uri,
                    })
    return audios, signposts


def extract_chapters_summary(filename: str, max_chars: int = 1600):
    items = []
    with pdfplumber.open(BASE / filename) as pdf:
        cur = None
        for idx, page in enumerate(pdf.pages):
            raw = page.extract_text() or ""
            m = re.search(r"CHAPTER\s+(\d+)\s*\n([^\n]+)", raw)
            if m:
                if cur:
                    items.append(cur)
                cur = {
                    "id": f"{Path(filename).stem}-{m.group(1)}",
                    "num": int(m.group(1)),
                    "title": m.group(2).strip(),
                    "page": idx + 1,
                    "text": "",
                }
            if cur and len(cur["text"]) < max_chars:
                cur["text"] = (cur["text"] + "\n" + clean_text(raw)).strip()[:max_chars]
        if cur:
            items.append(cur)
    return items


def extract_writing_comparison():
    with pdfplumber.open(BASE / "IELTSforFREE-writing.pdf") as pdf:
        band_text = []
        for p in range(61, min(70, len(pdf.pages))):
            band_text.append(clean_text(pdf.pages[p].extract_text() or ""))
        joined = "\n".join(band_text)
    m5 = re.search(r"Band 5\b([\s\S]{100,4000}?)(?=Band 9\b|The Band 9|$)", joined)
    m9 = re.search(r"Band 9\b([\s\S]{100,4000}?)(?=CHAPTER \d+|$)", joined)
    return {
        "title": "IELTS Task 2: Band 5 vs Band 9 comparado",
        "band5": (m5.group(1).strip() if m5 else joined[:2600]),
        "band9": (m9.group(1).strip() if m9 else ""),
        "excerpt": joined[:5500],
    }


def extract_speaking_models():
    models = []
    with pdfplumber.open(BASE / "IELTSforFREE-speaking-answers.pdf") as pdf:
        cur = None
        for idx, page in enumerate(pdf.pages):
            if idx < 2:
                continue
            raw = page.extract_text() or ""
            m = re.search(r"CHAPTER\s+(\d+)\s*\n([^\n]+)", raw)
            if m:
                if cur:
                    models.append(cur)
                cur = {
                    "id": f"sm-{m.group(1)}",
                    "num": int(m.group(1)),
                    "title": m.group(2).strip(),
                    "part": "Part 2" if "part 2" in m.group(2).lower() or "describe" in m.group(2).lower() else "Part 1",
                    "page": idx + 1,
                    "raw": "",
                }
            if cur and len(cur["raw"]) < 3600:
                cur["raw"] = (cur["raw"] + "\n" + clean_text(raw)).strip()[:3600]
        if cur:
            models.append(cur)

    # Pull out clean question lines & sample borrowable phrases per chapter
    cleaned = []
    for mod in models:
        lines = [l for l in mod["raw"].splitlines() if l.strip()]
        questions = [l for l in lines if "?" in l and len(l) < 160][:4]
        borrow = [l for l in lines if re.search(r"\b(tend to|in terms of|to be honest|having said that|not only|as far as|looking back|used to|would probably)\b", l, re.I)][:4]
        cleaned.append({
            "id": mod["id"],
            "title": mod["title"],
            "part": mod["part"],
            "questions": questions,
            "modelText": mod["raw"][:2800],
            "borrowChunks": borrow,
        })
    return cleaned


def main():
    audios, signposts = extract_listening_audios()
    reading_guides = extract_chapters_summary("IELTSforFREE-reading.pdf", 1800)
    writing_guides = extract_chapters_summary("IELTSforFREE-writing.pdf", 1800)
    writing_comp = extract_writing_comparison()
    speaking_models = extract_speaking_models()

    data = {
        "listeningAudios": audios,
        "signposts": signposts,
        "readingGuides": reading_guides[:16],
        "writingGuides": writing_guides[:16],
        "writingComparison": writing_comp,
        "speakingModels": speaking_models[:24],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB): "
        f"{len(audios)} MP3s, {len(reading_guides[:16])} reading guides, "
        f"{len(writing_guides[:16])} writing guides, {len(speaking_models[:24])} speaking models"
    )


if __name__ == "__main__":
    main()
