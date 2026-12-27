#!/usr/bin/env python3
"""Build unified A1->C1 curriculum linking workbook topics, grammar sections, vocab topics, and matrix presets."""
from __future__ import annotations

import json
import re
from collections import OrderedDict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "public" / "data"

# Keyword rules matching workbook topic title -> grammar section title/id tokens
GRAMMAR_RULES = [
    (r"sustantiv|adjetiv|categor|palabr|oraci", ["plurales", "adjetivos", "genero", "adverbios", "infinitivos"]),
    (r"\bto be\b|presente simple|presente continuo|rutina|h[áa]bit", ["presente-simple", "presente-continuo", "interrogativas", "pronombres-personales"]),
    (r"pasado simple|past simple|pasado continuo|past continuous|pasado\b", ["pasado-simple", "participio-de-pasado", "verbos-irregulares", "pasado-perfecto"]),
    (r"futur|going to|will\b|plan", ["futuro-simple", "be-likely-to"]),
    (r"there is|there are|lugar|preposici", ["there-is-there-are", "preposiciones-de-lugar", "preposiciones-de-tiempo"]),
    (r"posesiv|genitiv|pronombre|demostrativ|reflexiv", ["posesivos", "caso-genitivo", "pronombres-personales", "demostrativos", "reflexivos"]),
    (r"contable|incontable|cuantific|some|any|art[íi]culo|much|many", ["cuantificadores", "some-any-no-none", "articulos", "each-all-every"]),
    (r"gusto|prefer|-ing|gerund|infinitiv", ["gerundio", "gerundios-precedidos", "infinitivos"]),
    (r"presente perfecto|present perfect|perfect", ["presente-perfecto", "pasado-perfecto", "participio-de-pasado"]),
    (r"modal|can\b|must\b|should|might|may\b|would|obligaci|permiso|consejo", ["verbos-modales-can", "verbos-modales-must", "verbos-modales-may", "verbos-modales-should"]),
    (r"comparativ|superlativ|as\s*\/\s*like", ["comparativos", "as-y-like"]),
    (r"condicional|conditional|hip[óo]tesis|wish|if only", ["condicionales"]),
    (r"pasiv|passive|causativ", ["voz-pasiva", "usos-del-verbo-to-have", "participio-de-pasado"]),
    (r"relativ|relative|cleft|reducid", ["pronombres-relativos", "neither"]),
    (r"indirecto|reported|discurso", ["interrogativas", "pasado-perfecto"]),
    (r"phrasal|compuest|preposici[óo]n|colocaci", ["verbos-compuestos", "regimen-preposicional"]),
    (r"conector|cohesi|discurso|formal|inversi|énfasis|enfasis", ["usos-de-it", "neither", "ingles-britanico"]),
    (r"tiempo|aspect", ["presente-simple", "presente-continuo", "pasado-simple", "presente-perfecto", "pasado-perfecto", "futuro-simple"]),
]

# Keyword rules matching workbook topic title + level -> vocab topic keywords
VOCAB_RULES = [
    (r"sustantiv|categor|b[áa]sic|saludo|presentaci", ["colores", "saludos", "acciones cotidianas", "frases útiles"]),
    (r"to be|identidad|descripci|familia|nacionalidad", ["familia", "cuerpo", "emociones", "adjetivos"]),
    (r"presente simple|rutina|h[áa]bit", ["rutinas", "días, meses", "la hora", "frecuencia", "acciones cotidianas"]),
    (r"pasado|past|narrar|historia|experiencia", ["narrar historias", "verbos frecuentes", "emociones"]),
    (r"futur|plan|going to|will", ["planes y futuro", "viajes", "vacaciones", "tiempo"]),
    (r"there is|lugar|casa|ciudad|preposici", ["la casa", "lugares", "preposiciones", "direcciones", "transporte"]),
    (r"comida|compra|contable|cantidad|cuantific", ["números", "comida", "compras", "ropa"]),
    (r"gusto|prefer|opin|acuerdo|debate", ["gustos", "opiniones", "matizar", "debates", "argumentar"]),
    (r"modal|obligaci|permiso|trabajo|salud", ["trabajo", "salud", "profesiones", "reuniones"]),
    (r"comparativ|superlativ|estilo|cambio", ["adjetivos", "personalidad", "cultura", "emociones"]),
    (r"condicional|hip[óo]tes|problema|soluci", ["problemas y soluciones", "hipótesis", "duda"]),
    (r"pasiv|noticias|tecnolog|medio|ciencia", ["noticias", "tecnología", "medio ambiente", "académico"]),
    (r"relativ|formal|cohesi|conector|discurso", ["conectores", "formal vs informal", "colocaciones", "discursos", "cohesión"]),
    (r"indirecto|reported|comunicaci|idioma|idiom", ["idioms", "phrasal verbs", "verbos figurados", "correo"]),
]

# Recommended matrix preset per workbook level/topic pattern
def pick_preset(level: str, title: str) -> str:
    tl = title.lower()
    if "pasado continuo" in tl or ("past" in tl and "tenses" in tl):
        return "past-continuous"
    if "pasado" in tl or "past" in tl:
        return "past-simple"
    if "futur" in tl or "going to" in tl or "will" in tl:
        return "future-plans"
    if "presente perfecto" in tl or "present perfect" in tl:
        return "present-perfect"
    if "condicional" in tl or "conditional" in tl:
        return "conditionals-c1" if level == "C1" else "conditionals"
    if "pasiv" in tl or "passive" in tl:
        return "passive-voice"
    if "comparativ" in tl or "superlativ" in tl:
        return "comparatives"
    if "modal" in tl or "obligaci" in tl or "consejo" in tl or "permiso" in tl:
        return "modals-daily"
    if "relativ" in tl or "relative" in tl:
        return "relative-clauses"
    if "gusto" in tl or "prefer" in tl:
        return "preferences"
    if "continuo" in tl or "continuous" in tl:
        return "present-continuous"
    if level == "A1":
        return "present-simple"
    if level == "A2":
        return "past-simple"
    if level == "B1":
        return "present-perfect"
    if level == "B2":
        return "passive-voice"
    return "conditionals-c1"


def main() -> None:
    wb = json.loads((DATA_DIR / "workbook.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA_DIR / "vocab.json").read_text(encoding="utf-8"))
    grammar = json.loads((DATA_DIR / "grammar.json").read_text(encoding="utf-8"))

    g_secs = list(grammar["sections"].values())
    v_topics = list(vocab["topics"].values())

    topics_out: OrderedDict[str, dict] = OrderedDict()
    levels_out: OrderedDict[str, dict] = OrderedDict()

    for lv, lv_info in wb["levels"].items():
        level_topic_ids = []
        for t in lv_info["topics"]:
            tid = t["id"]
            title_l = t["title"].lower()
            # Match grammar sections
            g_ids: list[str] = []
            for pat, tokens in GRAMMAR_RULES:
                if re.search(pat, title_l, re.I):
                    for tok in tokens:
                        for sec in g_secs:
                            if tok in sec["id"] and sec["id"] not in g_ids:
                                g_ids.append(sec["id"])
            if not g_ids:
                # Sensible fallback per level
                fallback = {
                    "A1": ["presente-simple", "interrogativas"],
                    "A2": ["pasado-simple", "futuro-simple"],
                    "B1": ["presente-perfecto", "verbos-modales-should"],
                    "B2": ["voz-pasiva", "condicionales"],
                    "C1": ["condicionales", "pronombres-relativos"],
                }.get(lv, [])
                for tok in fallback:
                    for sec in g_secs:
                        if tok in sec["id"] and sec["id"] not in g_ids:
                            g_ids.append(sec["id"])
            g_ids = g_ids[:4]

            # Match vocab topics preferring the same CEFR level
            v_ids: list[str] = []
            same_lv = [vt for vt in v_topics if vt["level"] == lv]
            for pat, kws in VOCAB_RULES:
                if re.search(pat, title_l, re.I):
                    for kw in kws:
                        for vt in same_lv:
                            if kw in vt["title"].lower() and vt["id"] not in v_ids:
                                v_ids.append(vt["id"])
            # Also backfill with same-level vocab topics in order if fewer than 2 matched
            if len(v_ids) < 2 and same_lv:
                start = (t["number"] - 1) % len(same_lv)
                for offset in range(len(same_lv)):
                    cand = same_lv[(start + offset) % len(same_lv)]["id"]
                    if cand not in v_ids:
                        v_ids.append(cand)
                    if len(v_ids) >= 2:
                        break
            v_ids = v_ids[:4]

            ex_count = len(t["exercises"])
            item_count = sum(len(ex.get("items", [])) for ex in t["exercises"])
            topics_out[tid] = {
                "id": tid,
                "level": lv,
                "number": t["number"],
                "title": t["title"],
                "exerciseCount": ex_count,
                "itemCount": item_count,
                "grammarIds": g_ids,
                "vocabTopicIds": v_ids,
                "presetId": pick_preset(lv, t["title"]),
                "externalMatrices": [],  # Ready for future Matrices_Janulus_C1*.xlsx imports
            }
            level_topic_ids.append(tid)

        levels_out[lv] = {
            "id": lv,
            "topicIds": level_topic_ids,
            "vocabTopicIds": vocab["levels"].get(lv, {}).get("topics", []),
        }

    out = {"levels": levels_out, "topics": topics_out}
    out_path = DATA_DIR / "curriculum.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"curriculum: {len(levels_out)} levels, {len(topics_out)} topics -> {out_path}")


if __name__ == "__main__":
    main()
