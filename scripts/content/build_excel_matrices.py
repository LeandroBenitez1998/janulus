#!/usr/bin/env python3
"""
Extract the 75 Janulus matrices + IELTS Speaking / Vocab / Grammar sheets
from Matrices_Janulus_C1_Modo_IELTS.xlsx into public/data/ielts_pack.json.
"""
import json
import os
import re
import sys
from pathlib import Path
import openpyxl

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_SOURCES_DIR", REPO_ROOT / "sources"))
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCES_DIR / "Matrices_Janulus_C1_Modo_IELTS.xlsx"
OUT = REPO_ROOT / "public" / "data" / "ielts_pack.json"

BAD_MID_FREQ = {"every day", "twice a week"}


def clean(val):
    if val is None:
        return ""
    return re.sub(r"\s+", " ", str(val).strip())


def extract_matrices(wb):
    matrices = []
    block_sheets = [s for s in wb.sheetnames if re.match(r"^Bloque_\d+$", s)]
    for sn in block_sheets:
        ws = wb[sn]
        rows = list(ws.iter_rows(values_only=True))
        i = 0
        while i < len(rows):
            first = clean(rows[i][0]) if rows[i] else ""
            if first.startswith("Matriz ") and "—" in first:
                # Parse "Matriz 1 — To be - Present  |  Tiempo: Present"
                m = re.match(r"^Matriz\s+(\d+)\s*—\s*([^|]+)(?:\|\s*Tiempo:\s*(.+))?$", first)
                number = int(m.group(1)) if m else len(matrices) + 1
                title = clean(m.group(2)) if m else first
                tense = clean(m.group(3)) if (m and m.group(3)) else ""

                # Find English matrix header row (within next 3 rows)
                header_idx = None
                for k in range(i + 1, min(i + 4, len(rows))):
                    if rows[k] and clean(rows[k][0]).lower() == "subject":
                        header_idx = k
                        break
                if header_idx is None:
                    i += 1
                    continue

                headers = [clean(c) for c in rows[header_idx][:7]]
                col_values = [[] for _ in range(6)]
                examples = []

                r = header_idx + 1
                while r < len(rows):
                    row = rows[r]
                    if not row or not clean(row[0]):
                        break
                    if clean(row[0]).startswith("Práctica sugerida") or clean(row[0]).startswith("Matriz "):
                        break
                    for ci in range(6):
                        v = clean(row[ci]) if ci < len(row) else ""
                        if v and v not in col_values[ci]:
                            col_values[ci].append(v)
                    ex = clean(row[6]) if len(row) > 6 else ""
                    if ex:
                        # Flag unnatural mid-sentence "every day" / "twice a week" from the source Excel.
                        lower_ex = ex.lower()
                        note = ""
                        for bad in BAD_MID_FREQ:
                            if re.search(rf"\b(is|are|am|was|were)\s+{bad}\b|\b\w+\s+{bad}\s+\w+", lower_ex):
                                note = f'En inglés natural, "{bad}" suele ir al final de la frase.'
                                break
                        examples.append({"en": ex, "note": note})
                    r += 1

                matrices.append({
                    "id": f"jm-{number:02d}",
                    "number": number,
                    "block": sn,
                    "title": title,
                    "tense": tense,
                    "headers": headers[:6],
                    "columns": col_values,
                    "examples": examples,
                })
                i = r
                continue
            i += 1
    return matrices


def extract_speaking(wb):
    out = []
    if "IELTS_Speaking" not in wb.sheetnames:
        return out
    ws = wb["IELTS_Speaking"]
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i < 4 or not row or not clean(row[0]):
            continue
        out.append({
            "id": f"is-{len(out)+1}",
            "part": clean(row[0]),
            "topic": clean(row[1]),
            "question": clean(row[2]),
            "answer": clean(row[3]),
            "reason": clean(row[4]),
            "example": clean(row[5]),
            "upgrade": clean(row[6]),
        })
    return out


def extract_vocab(wb):
    out = []
    if "IELTS_Vocab" not in wb.sheetnames:
        return out
    ws = wb["IELTS_Vocab"]
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i < 3 or not row or not clean(row[1]):
            continue
        out.append({
            "id": f"iv-{len(out)+1}",
            "topic": clean(row[0]),
            "term": clean(row[1]),
            "es": clean(row[2]),
            "collocation": clean(row[3]),
            "usage": clean(row[4]),
            "example": clean(row[5]),
        })
    return out


def extract_grammar(wb):
    out = []
    if "IELTS_Grammar" not in wb.sheetnames:
        return out
    ws = wb["IELTS_Grammar"]
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i < 3 or not row or not clean(row[0]):
            continue
        out.append({
            "id": f"ig-{len(out)+1}",
            "point": clean(row[0]),
            "why": clean(row[1]),
            "pattern": clean(row[2]),
            "commonError": clean(row[3]),
            "example": clean(row[4]),
            "drillEs": clean(row[5]),
            "modelEn": clean(row[7] if len(row) > 7 else ""),
        })
    return out


def main():
    wb = openpyxl.load_workbook(SRC, data_only=True, read_only=True)
    data = {
        "source": SRC.name,
        "matrices": extract_matrices(wb),
        "speaking": extract_speaking(wb),
        "vocab": extract_vocab(wb),
        "grammar": extract_grammar(wb),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Wrote {OUT}: {len(data['matrices'])} matrices, "
        f"{len(data['speaking'])} speaking, "
        f"{len(data['vocab'])} vocab, "
        f"{len(data['grammar'])} grammar"
    )


if __name__ == "__main__":
    main()
