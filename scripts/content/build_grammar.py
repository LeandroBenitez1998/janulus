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

# Curated bodies for sections whose PDF extraction is malformed or hard to read.
CURATED_BODIES = {
    'plurales': '''Generalmente en inglés el plural de un nombre se obtiene añadiendo una -s a la forma de singular. Sin embargo, en determinados casos no se aplica esta regla tan simple. Las reglas aplicables para la formación del plural son las siguientes.

1. Cuando el nombre acaba en -s, -ss, -sh, -ch o en -x, el plural se forma añadiendo -es. Por ejemplo: bus, buses; glass, glasses; dish, dishes; watch, watches; box, boxes.

2. Cuando el nombre acaba en -o pueden darse tres soluciones:
1. Que se cumpla la regla general consistente en añadir sólo una -s. Por ejemplo: concerto, concertos; piano, pianos; photo, photos.
2. Que se añada -es. Por ejemplo: hero, heroes; torpedo, torpedoes; veto, vetoes; tomato, tomatoes; potato, potatoes.
3. Que coexistan las dos formas de plural. Por ejemplo: cargo, cargos/cargoes; volcano, volcanos/volcanoes; tornado, tornados/tornadoes; archipelago, archipelagos/archipelagoes.

3. Cuando el nombre acaba en -y:
1. Si la -y está precedida de vocal, el plural se forma añadiendo simplemente una -s. Por ejemplo: day, days; boy, boys.
2. Si la -y está precedida de consonante, el plural se forma cambiando la -y por -i y añadiendo -es. Por ejemplo: country, countries; colony, colonies.

4. Cuando los nombres acaban en -f o en -ff:
1. Por regla general, se añade -s. Por ejemplo: chief, chiefs; roof, roofs; cliff, cliffs; belief, beliefs.
2. Algunos sustantivos cambian la -f por -v y añaden -es; si acaban en -fe, añaden sólo -s. Por ejemplo: shelf, shelves; thief, thieves; sheaf, sheaves; loaf, loaves; half, halves; self, selves; wolf, wolves; calf, calves; leaf, leaves; life, lives; knife, knives; wife, wives.
3. En ciertos casos se puede elegir entre las dos formas. Por ejemplo: wharf, wharfs/wharves; hoof, hoofs/hooves; turf, turfs/turves; scarf, scarfs/scarves.

5. Algunos sustantivos retienen las formas del plural propias del antiguo sistema anglosajón. Por ejemplo: man, men; woman, women; child, children; ox, oxen; foot, feet; tooth, teeth; goose, geese; mouse, mice; louse, lice.

6. Determinados nombres de animales presentan la misma forma para el singular y el plural. Por ejemplo: sheep, sheep; deer, deer; trout, trout; salmon, salmon; pheasant, pheasant.
Nota: Se dice one fish, six fish, there are many fish, pero también existe la forma fishes, que se usa para referirse a distintas especies de peces.

7. Los sustantivos que sólo se usan en plural se llaman "pluralia tantum". Con frecuencia se trata de objetos formados por dos partes iguales, como las tijeras o las pinzas. Por ejemplo: earnings, belongings; scissors, tongs; tweezers, binoculars; outskirts, surroundings.

8. Algunos sustantivos tomados de otras lenguas e incorporados al inglés conservan las formas originales del plural. Por ejemplo: bureau, bureaux; château, châteaux; genie, genii; cherub, cherubim; seraph, seraphim.
Nota: De origen francés: bureau, bureaux; château, châteaux. De origen árabe: genie, genii. De origen hebreo: cherub, cherubim; seraph, seraphim. También existen las formas regularizadas cherubs y seraphs.''',
    'plurales-sin-morfema-de-plural-marcado': '''Aunque no aparezcan con marca de plural, los siguientes nombres ingleses se consideran plurales; por eso se usan con ellos las formas verbales y los pronombres correspondientes a la tercera persona del plural (are, were, presente simple de los verbos ordinarios sin -s; they, them, their, theirs; these, those).

- cattle -- ganado
Over the years many Mexican cattle were allowed to roam loose. || A lo largo de los años se permitió que mucho ganado mexicano pastara libremente.

- clergy -- clero (también puede considerarse singular)
In the tenth century, the secular clergy were turned out of the English monasteries and their places filled by monks. || En el siglo X, el clero secular fue expulsado de los monasterios ingleses y sus lugares fueron ocupados por monjes.

- folk -- gente, pueblo
Some folk seem unable to solve their own problems. || Algunas personas parece que no pueden resolver sus propios problemas.

- gentry -- pequeña aristocracia
The gentry are familiar to us all from the pages of fiction, if not of history. || La pequeña aristocracia nos resulta familiar a todos por las páginas de la ficción, si no de la historia.

- people -- personas, gente, pueblo
The young people are enjoying themselves. || Los jóvenes se están divirtiendo.

- police -- policía
The police were wearing their new uniforms. || La policía llevaba sus nuevos uniformes.

Sin embargo, dos de estos nombres pueden aparecer con -s final, en cuyo caso tienen un significado y un uso ligeramente distintos:

- folks (término utilizado sólo en lenguaje coloquial) -- amigos, padres
Hullo folks! || ¡Hola, amigos!

- peoples -- pueblos, naciones
These peoples included both grain producers and cattle keepers. || Estos pueblos incluían tanto productores de grano como ganaderos.''',
    'adjetivos-de-nacionalidad-y-nombres-gentilicios': '''Según las reglas ortográficas del inglés, tanto los adjetivos de nacionalidad como los nombres gentilicios se escriben con mayúscula. Los adjetivos que indican nacionalidad se derivan de nombres geográficos.

PAÍSES Y ADJETIVOS
Spain - Spanish (España · español)
England - English (Inglaterra · inglés)
Wales - Welsh (Gales · galés)
Poland - Polish (Polonia · polaco)
France - French (Francia · francés)
Greece - Greek (Grecia · griego)

1. Adjetivos sustantivados con "the": estos adjetivos se convierten en nombres gentilicios en plural cuando los precede el determinante the. Si el adjetivo acaba en -sh o -ch, el nombre correspondiente no lleva -s en plural. Por ejemplo: Irish (adj.), the Irish (los irlandeses); French (adj.), the French (los franceses); Greek (adj.), the Greeks (los griegos).

2. Nombres gentilicios con forma distinta: algunos nombres gentilicios en singular no coinciden con el adjetivo de nacionalidad. Por ejemplo: Spanish (adj.), a Spaniard (un español); Polish (adj.), a Pole (un polaco); Scottish (adj.), a Scot (un escocés).

3. Formación con man / woman: también es frecuente formar el nombre gentilicio añadiendo man/woman al adjetivo en singular, o men/women en plural. Por ejemplo: an Englishman, an Englishwoman (un inglés, una inglesa); two Englishmen, two Englishwomen (dos ingleses, dos inglesas); a Frenchman, a Frenchwoman (un francés, una francesa); ten Frenchmen, ten Frenchwomen (diez franceses, diez francesas).

OTROS SUFIJOS COMUNES
4. -an / -ian: cuando el nombre geográfico acaba en -a, el adjetivo que designa a sus habitantes suele terminar en -an o -ian.
America - American (América · americano)
Indonesia - Indonesian (Indonesia · indonesio)
Canada - Canadian (Canadá · canadiense)
Argentina - Argentinian (Argentina · argentino)

5. Excepciones y casos con -y: el habitante de China es Chinese, el de Malta es Maltese, el de Genoa es Genoese y el de Viena es Viennese. En cambio, el de Germany (que no acaba en -a) es German. Cuando el nombre geográfico acaba en -y, el adjetivo suele terminar en -ian.
China - Chinese (China · chino)
Malta - Maltese (Malta · maltés)
Genoa - Genoese (Génova · genovés)
Vienna - Viennese (Viena · vienés)
Germany - German (Alemania · alemán)
Italy - Italian (Italia · italiano)
Paris - Parisian (París · parisino)

6. -ese: las formas acabadas en -ese no toman -s cuando se usan como nombres en plural (the Japanese). En cambio, las formas acabadas en -an o -ian sí toman -s (the Americans).
Portugal - Portuguese (Portugal · portugués)
Japan - Japanese (Japón · japonés)
Peking - Pekinese (Pekín · pekinés)''',
}


def apply_curated(data: dict) -> None:
    for sid, body in CURATED_BODIES.items():
        if sid in data.get("sections", {}):
            data["sections"][sid]["body"] = body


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
    apply_curated(data)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"grammar: {len(data['sections'])} sections -> {OUT}")
    for sec in data["sections"].values():
        print(f"  {sec['id']:45s} p{sec['pages'][0]}-{sec['pages'][-1]} ({len(sec['body'])} chars)")


if __name__ == "__main__":
    main()
