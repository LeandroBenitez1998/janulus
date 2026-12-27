import pdfplumber, re, json, unicodedata, sys
from collections import OrderedDict, defaultdict

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SOURCES_DIR = Path(os.environ.get("JANULUS_SOURCES_DIR", REPO_ROOT / "sources"))
PDF = sys.argv[1] if len(sys.argv) > 1 else str(SOURCES_DIR / "Workbook English Path.pdf")
OUT = str(REPO_ROOT / 'public' / 'data' / 'workbook.json')
CLEAN = "/tmp/workbook_clean.txt"

def norm(s):
    s = s or ''
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = s.lower()
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def interior_gaps(page, words):
    if not words: return []
    W = int(page.width) + 2
    diff = [0] * (W + 3)
    for w in words:
        a = max(0, int(w['x0'])); b = min(W, int(w['x1']))
        diff[a] += 1; diff[b + 1] -= 1
    cur = 0; cov = [0] * (W + 1)
    for x in range(W + 1):
        cur += diff[x]; cov[x] = cur
    gaps = []; start = None
    for x in range(W + 1):
        if cov[x] <= 2:
            if start is None: start = x
        else:
            if start is not None:
                if x - start >= 10 and start > 80:
                    gaps.append((start, x - 1))
                start = None
    return gaps

def extract_page(page):
    words = page.extract_words(x_tolerance=1.5, y_tolerance=3)
    gaps = interior_gaps(page, words)
    if not gaps or not words:
        return page.extract_text(x_tolerance=1.5, y_tolerance=3) or ""
    y_start = 0
    ej = [w['top'] for w in words if (w['text'].startswith('Ejercicio') or w['text'].startswith('Exercise')) and w['top'] > 120]
    if ej: y_start = max(0, min(ej) - 4)
    out = []
    if y_start > 10:
        top = page.crop((0, 0, page.width, y_start)).extract_text(x_tolerance=1.5, y_tolerance=3) or ""
        if top.strip(): out.append(top.strip())
    H = page.height
    edges = [0] + [(a + b) // 2 for a, b in gaps] + [page.width]
    for i in range(len(edges) - 1):
        x0 = max(0, edges[i] - 4); x1 = min(page.width, edges[i + 1] + 4)
        crop = page.crop((x0, y_start if y_start > 0 else 0, x1, H))
        t = crop.extract_text(x_tolerance=1.5, y_tolerance=3) or ""
        if t.strip(): out.append(t.strip())
    return "\n".join(out)

def extract_all():
    with pdfplumber.open(PDF) as pdf:
        with open(CLEAN, 'w', encoding='utf-8') as f:
            for i, p in enumerate(pdf.pages, 1):
                f.write(f"\n<<<PAGE {i}>>>\n")
                f.write((extract_page(p) or '').replace('\u00ad', ''))

if '--extract' in sys.argv:
    extract_all()

raw = open(CLEAN, encoding='utf-8').read()
lines = [ln.rstrip() for ln in raw.splitlines() if not ln.startswith('<<<PAGE')]
# also drop page numbers: lines that are purely digits (page footers)
lines = [ln for ln in lines if not re.fullmatch(r'\s*\d{1,3}\s*', ln)]

# ---------- TOC ----------
levels_order = ['A1', 'A2', 'B1', 'B2', 'C1']
toc = OrderedDict((l, []) for l in levels_order)
# TOC spans pages 2-3 in two columns; headers are grouped separately from the
# topic lists, but each level's intro subtitle directly precedes its topics.
SUBTITLE_LEVEL = {
    'Nivel Principiante': 'A1',
    'Nivel Básico': 'A2',
    'Nivel Intermedio': 'B1',
    'Nivel Intermedio Alto': 'B2',
    'Nivel Avanzado Superior': 'C1',
}
cur = None
in_toc = True
for ln in lines[:140]:
    s = ln.strip()
    if s.startswith('Corección de Respuestas'):
        break
    if s in SUBTITLE_LEVEL:
        cur = SUBTITLE_LEVEL[s]
        continue
    if s == '2' or s.startswith('<<<PAGE'):
        if cur and toc[cur]:
            cur = None
        continue
    if cur is None:
        continue
    m = re.match(r'^(\d+)\.\s*(.+)$', s)
    if m and not s.startswith('1. '):
        pass
    if m:
        toc[cur].append({'number': int(m.group(1)), 'title': m.group(2).strip()})

for lv in levels_order:
    print('TOC', lv, len(toc[lv]), [t['number'] for t in toc[lv]])

def toc_match(level, text):
    t = norm(text)
    if not t:
        return None
    for tpc in toc.get(level, []):
        n = norm(tpc['title'])
        if t == n:
            return tpc
        if len(t) >= 6 and len(n) >= 6 and (n in t or t in n):
            return tpc
        # token overlap (tolerates truncated/garbled parentheticals)
        a = set(t.split()); b = set(n.split())
        if a and b and len(a & b) / max(1, len(a | b)) >= 0.6:
            return tpc
    return None

# ---------- split sections ----------
# find section index ranges
ans_start = next(i for i, ln in enumerate(lines) if re.match(r'^Respuestas Nivel A1\s*$', ln.strip()))
marks = []
for i, ln in enumerate(lines):
    s = ln.strip()
    if i < ans_start:
        m = re.match(r'^Ejercicios Nivel (A1|A2|B1|B2|C1)\s*$', s)
        if m: marks.append(('ex', m.group(1), i)); continue
    else:
        m = re.match(r'^Respuestas Nivel (A1|A2|B1|B2|C1)\s*$', s)
        if m: marks.append(('ans', m.group(1), i)); continue
        if re.match(r'^Ejercicios Nivel B2\s*$', s):
            # mislabeled: answers for B1 carry an "Ejercicios Nivel B2" heading
            marks.append(('ans', 'B1', i)); continue

def nearest_toc_by_title(title):
    # return (level, topic) matching any level
    best = None
    for lv in levels_order:
        t = toc_match(lv, title)
        if t:
            return lv, t
    return None

# ---------- parse exercises ----------
exercise_sections = []
for k, lv, i in marks:
    if k != 'ex': continue
    nxt = min([j for kk, ll, j in marks if j > i] + [ans_start, len(lines)])
    exercise_sections.append((lv, i, nxt))

# map sections to levels in order; note duplicated/mislabeled headings in answers don't matter
exercises = OrderedDict()  # level -> OrderedDict topicNum -> {'topic':..., 'exercises': [...]}
topics_meta = OrderedDict()
for lv, i, end in exercise_sections:
    body = lines[i+1:end]
    level_topics = OrderedDict()
    cur_topic = None
    cur_ex = None
    for rawln in body:
        s = rawln.strip()
        if not s: continue
        # topic heading
        m = re.match(r'^(\d+)\.\s*(.+)$', s)
        if m:
            tc = toc_match(lv, m.group(2))
            if tc and tc['number'] == int(m.group(1)):
                num = tc['number']
                cur_topic = {'number': num, 'title': tc['title'], 'intro_lines': [], 'exercises': []}
                level_topics[num] = cur_topic
                cur_ex = None
                continue
        # exercise heading (tolerate typos / stray leading glyphs)
        m = re.match(r'^(?:[^\w\s]{1,6}\s*|[a-zA-Z]{1,2})?(?:Ejercicio|Exercise|Eercicio|Ejercico)\s*(\d+)\s*[\.:]?\s*(.*)$', s, re.I)
        if m and cur_topic is not None:
            cur_ex = {'number': int(m.group(1)), 'header': s, 'lines': [m.group(2).strip()] if m.group(2).strip() else []}
            cur_topic['exercises'].append(cur_ex)
            continue
        # bare numbered exercise heading, e.g. "20. Escribe un pequeño párrafo..."
        if cur_topic is not None and cur_ex is not None:
            mb = re.match(r'^(\d+)\.\s+(.+)$', s)
            if mb and int(mb.group(1)) == cur_ex['number'] + 1 and len(mb.group(2).split()) >= 4:
                cur_ex = {'number': int(mb.group(1)), 'header': s, 'lines': [mb.group(2).strip()]}
                cur_topic['exercises'].append(cur_ex)
                continue
        if cur_topic is None:
            continue
        if cur_ex is None:
            cur_topic['intro_lines'].append(s)
        else:
            cur_ex['lines'].append(s)
    exercises[lv] = level_topics

# Now parse each exercise into instruction + body items
ITEM_LABEL_RE = re.compile(r'^([a-zA-Z])\s*[\)\.]\s+(.*)$')
NUM_LABEL_RE = re.compile(r'^(\d+)\s*[\)\.]\s*(.*)$')
def parse_exercise(ex, lv, topic_num, seq_index):
    lines_ = [l for l in ex['lines'] if l.strip() and not re.fullmatch(r'\d{1,3}', l.strip())]
    instruction_lines = []
    body = []
    # find first item marker OR special preamble
    first_item = None
    for idx, l in enumerate(lines_):
        if ITEM_LABEL_RE.match(l) or NUM_LABEL_RE.match(l):
            first_item = idx; break
    if first_item is None:
        instruction = ' '.join(lines_).strip()
        instruction = re.sub(r'\s+', ' ', instruction)
        return {
            'id': f"{lv}-T{topic_num}-E{ex['number']}-{seq_index}",
            'level': lv, 'topic': topic_num, 'number': ex['number'], 'seq': seq_index,
            'instruction': instruction, 'items': [], 'bodyText': '\n'.join(lines_).strip(),
            'open': True, 'rawLines': lines_
        }
    preamble = lines_[:first_item]
    body = lines_[first_item:]
    instruction = ' '.join(preamble).strip()
    instruction = re.sub(r'\s+', ' ', instruction)
    # separate instruction from context lines (Lista:, Palabras:, etc.)
    items = []
    cur = None
    for l in body:
        m = ITEM_LABEL_RE.match(l)
        n = None if m else NUM_LABEL_RE.match(l)
        if m:
            cur = {'label': m.group(1).lower(), 'raw': [m.group(2)]}
            items.append(cur)
        elif n:
            cur = {'label': n.group(1), 'raw': [n.group(2)]}
            items.append(cur)
        else:
            if cur is None:
                # stray preamble line
                instruction = (instruction + ' ' + l).strip()
            else:
                cur['raw'].append(l)
    # clean items
    cleaned = []
    for it in items:
        txt = ' '.join(it['raw']).strip()
        # drop trailing "Respuesta: ____" etc.
        txt = re.sub(r'\s*(?:Respuesta|Corrección)\s*:\s*_+\s*', ' ', txt)
        txt = re.sub(r'_+', '_____', txt)
        txt = re.sub(r'\s+', ' ', txt).strip()
        # strip trailing answer-line helpers like "Verbo: _____ Traducción: _____"? keep
        cleaned.append({'label': it['label'], 'prompt': txt})
    # detect items labels uniqueness
    return {
        'id': f"{lv}-T{topic_num}-E{ex['number']}-{seq_index}",
        'level': lv, 'topic': topic_num, 'number': ex['number'], 'seq': seq_index,
        'instruction': instruction, 'items': cleaned, 'bodyText': '\n'.join(lines_).strip(),
        'rawLines': lines_
    }

for lv in levels_order:
    for tnum, t in exercises[lv].items():
        t['parsed'] = []
        for seq, ex in enumerate(t['exercises']):
            pex = parse_exercise(ex, lv, tnum, seq)
            t['parsed'].append(pex)

# ---------- parse answers (geometry-aware, banded by topic headings) ----------
GARBLED_C1_T9 = re.compile(r'spu\s*st\s*s\s*-\s*9\.|9\.\s*st\s*r\s*t|E\s+ilo\s+indi\s+ec\s+o')
LEVEL_ROW_RE = re.compile(r'^Respuestas\s*Nivel\s+(A1|A2|B1|B2|C1)\s*$')
MISLABEL_B1_RE = re.compile(r'^Ejercicios\s*Nivel\s+B2\s*$')
ANS_TOPIC_ROW_RE = re.compile(r'^Respuestas\s*[–-]?\s*(\d+)\.\s*(.*)$')
BARE_ROW_RE = re.compile(r'^(\d+)\.\s*(.+)$')

def band_gaps(words, width, thr=2, minw=10):
    if not words:
        return []
    W = int(width) + 2
    diff = [0] * (W + 3)
    for w in words:
        a = max(0, int(w['x0'])); b = min(W, int(w['x1']))
        diff[a] += 1; diff[b + 1] -= 1
    cur = 0; cov = [0] * (W + 1)
    for x in range(W + 1):
        cur += diff[x]; cov[x] = cur
    gaps = []; start_x = None
    for x in range(W + 1):
        if cov[x] <= thr:
            if start_x is None:
                start_x = x
        else:
            if start_x is not None:
                if x - start_x >= minw and start_x > 80:
                    gaps.append((start_x, x - 1))
                start_x = None
    return gaps

MIN_GUTTER = 10
MIN_COL_W = 50
H_CUT = 34

def _group_rows(words):
    rows = []
    for w in sorted(words, key=lambda w: (w['top'], w['x0'])):
        for r in rows:
            if abs(r['top'] - w['top']) < 4:
                r['ws'].append(w); break
        else:
            rows.append({'top': w['top'], 'ws': [w]})
    for r in rows:
        r['top'] = min(x['top'] for x in r['ws'])
        r['bottom'] = max(x['bottom'] for x in r['ws'])
    rows.sort(key=lambda r: r['top'])
    return rows

def _render_words(words):
    if not words:
        return ''
    rows = _group_rows(words)
    return '\n'.join(' '.join(w['text'] for w in sorted(r['ws'], key=lambda w: w['x0'])) for r in rows).strip()

def _extract_region(page, words, y0, y1, depth=0):
    words = [w for w in words if y0 - 1 <= w['top'] < y1 and w['x1'] > 1 and w['x0'] < page.width - 1]
    if not words:
        return ''
    X0 = max(0.0, min(w['x0'] for w in words) - 2)
    X1 = min(page.width, max(w['x1'] for w in words) + 2)
    Y0 = max(0.0, min(w['top'] for w in words) - 1)
    Y1 = min(page.height, max(w['bottom'] for w in words) + 1)

    def vertical_columns(thr, minw=MIN_GUTTER, min_rows_per_col=2):
        gaps = band_gaps(words, page.width, thr=thr, minw=minw)
        gaps = [(a, b) for a, b in gaps if a > X0 + MIN_COL_W and b < X1 - MIN_COL_W]
        if not gaps:
            return None
        edges = [X0] + [(a + b) / 2.0 for a, b in gaps] + [X1]
        # Group same-row words separated by normal word spacing into runs so a
        # single line slightly overhanging into the next column is never sliced.
        buckets = [[] for _ in range(len(edges) - 1)]
        for r in _group_rows(words):
            rw = sorted(r['ws'], key=lambda w: w['x0'])
            runs = [[rw[0]]]
            for w in rw[1:]:
                if w['x0'] - runs[-1][-1]['x1'] <= 6.0:
                    runs[-1].append(w)
                else:
                    runs.append([w])
            for run in runs:
                anchor = run[0]['x0'] + 1.0
                idx = len(edges) - 2
                for i in range(len(edges) - 1):
                    if edges[i] <= anchor < edges[i + 1]:
                        idx = i; break
                buckets[idx].extend(run)
        cols = []
        for i, cw in enumerate(buckets):
            if cw:
                cols.append((edges[i], edges[i + 1], cw))
        if len(cols) < 2:
            return None
        # A real multi-column region has at least 2 text rows in every column.
        # This rejects slicing a single line (or a ragged paragraph hole) at word gaps.
        for xa, xb, cw in cols:
            if len(_group_rows(cw)) < min_rows_per_col:
                return None
        return cols

    # 1) strict vertical cut: a gutter no word crosses -> read columns left to right
    cols = vertical_columns(0)
    if cols and depth < 8:
        out = []
        for xa, xb, cw in cols:
            t = _extract_region(page, cw, Y0, Y1, depth + 1)
            if t.strip():
                out.append(t.strip())
        if len(out) >= 2:
            return '\n'.join(out)

    # 2) horizontal cut at unusually large blank gaps spanning the region, then recurse
    if depth < 8:
        rows = _group_rows(words)
        chunks = []
        cur = []
        prev_bottom = None
        for r in rows:
            if prev_bottom is not None and r['top'] - prev_bottom >= H_CUT:
                chunks.append(cur); cur = []
            cur.extend(r['ws'])
            prev_bottom = r['bottom'] if prev_bottom is None else max(prev_bottom, r['bottom'])
        if cur:
            chunks.append(cur)
        if len(chunks) >= 2:
            out = []
            for ch in chunks:
                t = _extract_region(page, ch, Y0, Y1, depth + 1)
                if t.strip():
                    out.append(t.strip())
            if out:
                return '\n'.join(out)

    # 3) tolerant vertical split: a few crossing words, but still a genuine multi-column layout.
    # Require a wide gutter, at least 2 rows per side, both sides spanning most of the region height,
    # and every side containing multiple text rows (so a paragraph hole cannot trigger a split).
    if depth < 8:
        tol = vertical_columns(2, minw=20)
        if tol:
            ys = sorted((r['top'], r['bottom']) for r in _group_rows(words))
            total_top, total_bottom = ys[0][0], max(y[1] for y in ys)
            span = max(1.0, total_bottom - total_top)
            ok = True
            for xa, xb, cw in tol:
                screens = _group_rows(cw)
                if len(screens) < 3:
                    ok = False; break
                ctop = min(r['top'] for r in screens)
                cbot = max(r['bottom'] for r in screens)
                if (cbot - ctop) < 0.55 * span:
                    ok = False; break
            if ok:
                out = []
                for xa, xb, cw in tol:
                    t = _render_words(cw)
                    if t.strip():
                        out.append(t.strip())
                if len(out) >= 2:
                    return '\n'.join(out)

    return _render_words(words)

def extract_band(page, band_words, y0, y1):
    return _extract_region(page, band_words, y0, y1, 0)

def answer_heading_kind(text, cur_level):
    """Return ('level', lv) / ('topic', lv, num, kind) / None for a page row."""
    s = re.sub(r'\s+', ' ', text.strip())
    if not s:
        return None
    m = LEVEL_ROW_RE.match(s)
    if m:
        return ('level', m.group(1))
    if cur_level == 'A2' and MISLABEL_B1_RE.match(s):
        return ('level', 'B1')
    if GARBLED_C1_T9.search(s):
        return ('topic', 'C1', 9, 'garbled')
    m = ANS_TOPIC_ROW_RE.match(s)
    if m and cur_level:
        num = int(m.group(1))
        if 1 <= num <= len(toc[cur_level]):
            return ('topic', cur_level, num, 'resp')
    m = BARE_ROW_RE.match(s)
    if m and cur_level:
        num = int(m.group(1)); title = m.group(2).strip()
        tc = toc_match(cur_level, title)
        if tc and tc['number'] == num and len(norm(title)) >= 8:
            return ('topic', cur_level, num, 'bare')
    return None

answer_band_lines = OrderedDict()  # (level, num) -> list[str]
answer_headers = {}
cur_level = None
cur_topic = None
started = False

with pdfplumber.open(PDF) as pdf:
    pages = pdf.pages
    for pno in range(1, len(pages) + 1):
        page = pages[pno - 1]
        words = page.extract_words(x_tolerance=1.5, y_tolerance=3)
        if not words:
            continue
        # Group into rows by vertical proximity
        rows = []
        for w in words:
            for r in rows:
                if abs(r['top'] - w['top']) < 4:
                    r['ws'].append(w); break
            else:
                rows.append({'top': w['top'], 'ws': [w]})
        for r in rows:
            r['ws'].sort(key=lambda w: w['x0'])
            r['text'] = ' '.join(w['text'] for w in r['ws'])
            r['bottom'] = max(w['bottom'] for w in r['ws'])
        rows.sort(key=lambda r: r['top'])
        if not started:
            # find the first answers page
            if any(re.match(r'^Respuestas\s*Nivel\s+A1$', r['text'].strip()) for r in rows):
                # only start if a topic heading follows later (or next pages)
                started = True
            else:
                continue
        # Filter out page footer numbers (bottom area)
        content_rows = [r for r in rows if r['top'] < page.height - 45]
        events = []
        for r in content_rows:
            kind = answer_heading_kind(r['text'], cur_level if not events else cur_level)
            # Note: level updates are applied during sequential processing below;
            # for row classification we evaluate with the current level state.
            if kind:
                events.append((r, kind, r['top'], r['bottom']))
        # Sequential processing requires cur_level updated at each event
        cursor_y = 0
        # process events one by one, updating cur_level as we go
        pending = []
        for r, kind, top, bottom in events:
            # Re-evaluate with latest cur_level for topic/level rows
            k2 = answer_heading_kind(r['text'], cur_level)
            if not k2:
                continue
            pending.append((r, k2, top, bottom))
        # First pass: because heading classification depends on cur_level (e.g. A2->B1),
        # re-run classification sequentially while also splitting bands.
        cursor_y = 0
        idx = 0
        # Build final events with live cur_level
        final_events = []
        for r in content_rows:
            k2 = answer_heading_kind(r['text'], cur_level)
            if k2:
                final_events.append((r, k2))
                if k2[0] == 'level':
                    cur_level = k2[1]
        # Now extract bands using final_events. Recompute cur_level progression for
        # heading assignment (already stored level in event kind for topic rows).
        cursor_y = 0
        for r, k2 in final_events:
            y0, y1 = cursor_y, r['top'] - 1
            if cur_topic and y1 > y0 + 2:
                bw = [w for w in words if y0 - 1 <= w['top'] < y1 and w['top'] < page.height - 45]
                txt = extract_band(page, bw, y0, y1)
                if txt.strip():
                    answer_band_lines.setdefault(cur_topic, []).append(txt)
            if k2[0] == 'topic':
                lv, num = k2[1], k2[2]
                cur_topic = (lv, num)
                answer_headers.setdefault(cur_topic, []).append(r['text'])
            cursor_y = r['bottom'] + 1
        # trailing band after last event
        if cur_topic:
            y0, y1 = cursor_y, page.height - 45
            if y1 > y0 + 2:
                bw = [w for w in words if y0 - 1 <= w['top'] < y1]
                txt = extract_band(page, bw, y0, y1)
                if txt.strip():
                    answer_band_lines.setdefault(cur_topic, []).append(txt)
        # Advance page; level carries over (running headers will reaffirm it)

# Parse each topic's collected answer text into exercises/items
EX_HEAD_RE = re.compile(r'^(?:[^\w\s]{1,6}\s*|[a-zA-Z]{1,2})?(?:Ejercicio|Exercise|Eercicio|Ejercico|Ejericicio|Exercice)\s*(\d+)\b\s*[\.,:]?\s*(.*)$', re.I)
BARE_EX_HEAD_RE = re.compile(r'^(?:Ejercicio|Exercise)\s*$', re.I)
ANS_LABEL_RE = re.compile(r'^([a-zA-Z]|\d{1,2})\s*([\)\.\-–:\(])\s*(.*)$')
SKIP_LINE_RE = re.compile(r'^(?:Respuestas Nivel|Respuestas\s*[–-]?\s*\d+\.|Ejercicios Nivel B2\s*$|<<<PAGE)')

def parse_answer_text(topic_key, text):
    res = OrderedDict()
    cur_ex = None
    last_num = 0
    for rawln in text.splitlines():
        s = rawln.strip()
        if not s: continue
        if SKIP_LINE_RE.match(s) or re.fullmatch(r'\d{1,3}', s):
            continue
        m = EX_HEAD_RE.match(s)
        if m:
            num = int(m.group(1))
            last_num = max(last_num, num)
            cur_ex = res.setdefault(num, {'lines': [], 'headers': []})
            cur_ex['headers'].append(s)
            continue
        if BARE_EX_HEAD_RE.match(s) and cur_ex is not None:
            # Unnumbered heading: infer the next exercise number (e.g. C1 T4 "Ejercicio" = Exercise 4)
            num = last_num + 1
            while num in res:
                num += 1
            last_num = num
            cur_ex = res.setdefault(num, {'lines': [], 'headers': []})
            cur_ex['headers'].append(s)
            continue
        if cur_ex is not None:
            cur_ex['lines'].append(s)
    out = OrderedDict()
    for num, ex in res.items():
        items = []
        cur = None
        for l in ex['lines']:
            m = ANS_LABEL_RE.match(l)
            if m and (m.group(2) != '(' or (len(m.group(1)) == 1 and m.group(1).islower())):
                lab = m.group(1).lower(); rest = m.group(3).strip()
                # Guard against ordinary sentences starting with "I ..." (no delimiter anyway)
                cur = {'label': lab, 'text': rest}
                items.append(cur)
            else:
                if cur is None:
                    cur = {'label': None, 'text': l}
                    items.append(cur)
                else:
                    cur['text'] = (cur['text'] + ' ' + l).strip()
        out[num] = {'items': items, 'raw': '\n'.join(ex['lines']), 'headers': ex['headers']}
    return out

# answers_raw kept in memory

answers_by_topic = {}
duplicates = []
for key, texts in answer_band_lines.items():
    parsed = parse_answer_text(key, '\n'.join(texts))
    if key in answers_by_topic:
        for num, val in parsed.items():
            if num in answers_by_topic[key]:
                existing = answers_by_topic[key][num]
                existing_labels = {(it['label'], it['text']) for it in existing['items']}
                for it in val['items']:
                    if (it['label'], it['text']) not in existing_labels:
                        existing['items'].append(it)
                existing['raw'] = existing['raw'] + '\n' + val['raw']
                existing['headers'] = existing['headers'] + val['headers']
                duplicates.append((key, num))
            else:
                answers_by_topic[key][num] = val
    else:
        answers_by_topic[key] = parsed

# ---------- combine ----------
def find_answer(lv, tnum, ex):
    topic_ans = answers_by_topic.get((lv, tnum), {})
    return topic_ans.get(ex['number'])

stats = {'levels': {}, 'total_exercises': 0, 'total_items': 0, 'mapped_answers': 0, 'items_with_answer': 0}
output = {'levels': OrderedDict(), 'topics': OrderedDict()}
for lv in levels_order:
    lv_out = {'id': lv, 'topics': []}
    for tnum in sorted(exercises[lv].keys()):
        t = exercises[lv][tnum]
        t_out = {'id': f"{lv}-T{tnum}", 'level': lv, 'number': tnum, 'title': t['title'], 'intro': ' '.join(t['intro_lines'])[:600], 'exercises': []}
        seen_nums = set()
        for ex in t['parsed']:
            is_dup = ex['number'] in seen_nums
            seen_nums.add(ex['number'])
            ans = None if is_dup else find_answer(lv, tnum, ex)
            ex_out = {k: v for k, v in ex.items() if k != 'rawLines'}
            ex_out['id'] = ex['id']
            ex_out['answerRaw'] = None
            ex_out['answerItems'] = []
            ex_out['hasKey'] = False
            ex_out['duplicateNumber'] = is_dup
            ex_out['open'] = ex.get('open', False) or is_dup
            if ans:
                ex_out['hasKey'] = True
                ex_out['answerRaw'] = ans['raw']
                ai = []
                for it in ans['items']:
                    ai.append({'label': it['label'], 'text': it['text']})
                ex_out['answerItems'] = ai
                # map answers to items
                if ex_out['items'] and ai:
                    # try label match
                    amap = {}
                    for it in ai:
                        if it['label'] is not None:
                            amap.setdefault(it['label'], it['text'])
                    matched_any = False
                    for idx, item in enumerate(ex_out['items']):
                        lab = item['label']
                        if lab in amap:
                            item['answer'] = amap[lab]; matched_any = True
                        elif idx < len(ai) and ai[idx]['label'] is not None:
                            item['answer'] = ai[idx]['text']
                        elif len(ai) == 1:
                            item['answer'] = ai[0]['text']
                    # positional fallback for all if none matched by label
                    if not matched_any and len(ai) >= len(ex_out['items']):
                        # only if labels are numeric vs letters etc
                        for idx, item in enumerate(ex_out['items']):
                            if 'answer' not in item:
                                item['answer'] = ai[idx]['text']
                    # if number of answer items mismatch, mark open? still keep matched
                # open-ended detection (model/suggested answers in the key)
                hdrs = ' '.join(ans.get('headers', []) or [])
                if re.search(r'posibl|posible|modelo|ejemplo', hdrs, re.I):
                    ex_out['open'] = True
                # items with no answers: leave None
            t_out['exercises'].append(ex_out)
            stats['total_exercises'] += 1
            stats['total_items'] += len(ex_out['items'])
            if ex_out['hasKey']:
                stats['mapped_answers'] += 1
            stats['items_with_answer'] += sum(1 for it in ex_out['items'] if it.get('answer'))
        lv_out['topics'].append(t_out)
        output['topics'][t_out['id']] = t_out
    output['levels'][lv] = lv_out
    stats['levels'][lv] = {'topics': len(lv_out['topics']), 'exercises': sum(len(t['exercises']) for t in lv_out['topics'])}

print(json.dumps(stats, indent=2, ensure_ascii=False))
print('topics with answers:', len(answers_by_topic), 'duplicates:', duplicates[:10])
# list missing exercises per topic
for lv in levels_order:
    for tnum in sorted(exercises[lv]):
        t = exercises[lv][tnum]
        missing = [ex['number'] for ex in t['parsed'] if not find_answer(lv, tnum, ex)]
        ansnums = sorted(answers_by_topic.get((lv,tnum), {}).keys())
        exnums = sorted(set(ex['number'] for ex in t['parsed']))
        if missing or ansnums != exnums:
            print(f"MISMATCH {lv} T{tnum} {t['title'][:40]}: ex={len(t['parsed'])}/{len(exnums)} ansnums={ansnums} missing={missing}")
Path(OUT).parent.mkdir(parents=True, exist_ok=True)
json.dump(output, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('wrote', OUT)
