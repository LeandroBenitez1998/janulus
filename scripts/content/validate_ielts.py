#!/usr/bin/env python3
"""Validate extracted IELTSforFREE JSON datasets in public/data/."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "public" / "data"


def check():
    tests = json.loads((DATA / "ielts_tests.json").read_text())
    vocab = json.loads((DATA / "ielts_vocab.json").read_text())
    guides = json.loads((DATA / "ielts_guides.json").read_text())

    assert len(tests["listening"]) == 3, "Expected 3 listening tests"
    assert len(tests["readingAcademic"]) == 3, "Expected 3 academic reading tests"
    assert len(tests["readingGeneral"]) == 3, "Expected 3 GT reading tests"
    assert len(tests["writingAcademic"]) == 3, "Expected 3 academic writing tests"
    assert len(tests["writingGeneral"]) == 3, "Expected 3 GT writing tests"
    assert len(tests["speaking"]) == 3, "Expected 3 speaking tests"
    assert all(t["audioUrl"].endswith(".mp3") for t in tests["listening"]), "Missing MP3 URL"

    total_words = sum(len(l["words"]) for l in vocab["levels"])
    total_quiz = sum(len(l["quiz"]) for l in vocab["levels"])
    assert total_words >= 300, f"Too few graded words: {total_words}"
    assert total_quiz >= 40, f"Too few quiz items: {total_quiz}"
    assert len(vocab["topics"]) >= 20, f"Too few IELTS topics: {len(vocab['topics'])}"

    assert len(guides["listeningAudios"]) >= 15, "Too few listening MP3s"
    assert len(guides["speakingModels"]) >= 10, "Too few speaking models"

    print(
        "OK ielts validation:",
        f"tests=18 (3L MP3 + 3RA + 3RG + 3WA + 3WG + 3S),",
        f"vocab={total_words} words / {total_quiz} quiz / {len(vocab['topics'])} topics,",
        f"guides={len(guides['listeningAudios'])} skill MP3s / {len(guides['speakingModels'])} speaking models",
    )


if __name__ == "__main__":
    check()
