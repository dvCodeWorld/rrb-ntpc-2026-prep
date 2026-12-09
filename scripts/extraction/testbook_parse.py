"""Parse Testbook "RRB NTPC (GRADUATE) CBT-I OFFICIAL PAPER" PDFs (text layer, two columns, "Ans: X" keys).

Usage : python scripts/extraction/testbook_parse.py <folder with *.pdf> <out.json>
Output: list of {file, number, lang, q, o[4], a, ok, issues}
Needs : pymupdf
"""
import json
import os
import re
import sys
import unicodedata

import pymupdf

DEV = re.compile(r'[ऀ-ॿ]')
HEADER = re.compile(r'^RRB NTPC \(GRADUATE\).*?OFFICIAL PAPER.*$|^\(?HELD ON:.*$|^SHIFT \d\)?$', re.I)
OPT = re.compile(r'^\(([A-D])\)\s*(.*)$')
QSTART = re.compile(r'^(\d{1,3})\.\s+(.*)$')
ANS = re.compile(r'^Ans\s*:\s*([A-D])\s*$')


def clean_hi(s):
    """The Hindi text layer repeats a consonant after a conjunct / repeats a vowel sign
    (पैटर्नन -> पैटर्न, पर्याावरण -> पर्यावरण, वर्ततमान -> वर्तमान)."""
    s = unicodedata.normalize('NFC', s)
    s = re.sub(r'([ा-ौ])\1', r'\1', s)                      # doubled vowel sign
    s = re.sub(r'(्)([क-ह])\2', r'\1\2', s)            # X्YY -> X्Y
    s = re.sub(r'र्([क-ह])([ा-ौ]?)\1', r'र्\1\2', s)  # र्तत / र्मम (reph)
    # reph + i-matra come out of order and split: "तार् क कि" -> तार्किक, "आर् क थि" -> आर्थिक
    s = re.sub(r'र्\s+([क-ह])\s+([क-ह])ि', 'र्\\2ि\\1', s)
    s = re.sub(r'र्\s+([क-ह])\)\s*([क-ह])ि', 'र्\\2ि\\1)', s)   # "वर् त) धि"
    # "अर् जि त" -> अर्जित
    s = re.sub(r'र्\s+([क-ह]ि)\s*([क-ह])', 'र्\\1\\2', s)
    s = re.sub(r'ि\s+([ंँ])', 'ि\\1', s)        # "बि ं दु" -> बिंदु
    s = re.sub(r'([क-हा-ौ])\s+([ंँ])', r'\1\2', s)
    return s


def page_lines(page):
    """Text lines of a page in reading order: left column top-to-bottom, then right column."""
    mid = page.rect.width / 2
    out = []
    for col in (0, 1):
        lines = []
        for b in page.get_text('dict')['blocks']:
            for ln in b.get('lines', []):
                # a pymupdf "line" can hold spans on several baselines, so work per span
                for sp in ln['spans']:
                    x0, y0 = sp['bbox'][0], sp['bbox'][1]
                    if (x0 >= mid - 5) != bool(col):
                        continue
                    if y0 >= page.rect.height - 30 or (page.number == 0 and y0 < 110):
                        continue            # page number footer / title block on page 1
                    if sp['text'].strip():
                        lines.append((round(y0, 1), x0, sp['text']))
        lines.sort()
        # merge spans on the same baseline (left to right)
        rows = []
        for y, x, t in lines:
            if rows and abs(rows[-1][0] - y) < 3:
                rows[-1][1].append((x, t))
            else:
                rows.append((y, [(x, t)]))
        for _, spans in rows:
            spans.sort()
            txt = ''
            for _, t in spans:
                txt += t if (not txt or txt.endswith(' ') or t.startswith(' ')) else ' ' + t
            txt = re.sub(r'\s+', ' ', txt).strip()
            if not txt:
                continue
            # options printed in a 2x2 grid: "(A) x (B) y" on one row
            if re.match(r'\([AC]\) ', txt):
                out += [p.strip() for p in re.split(r' (?=\([B-D]\) )', txt)]
            else:
                out.append(txt)
    return [t for t in out if not HEADER.match(t) and not re.fullmatch(r'\d{1,2}', t)]


def join(parts, hi):
    s = ''
    for p in parts:
        if not s:
            s = p
        elif s.endswith('-') and not s.endswith(' -') and not hi:
            s = s + p                       # "letter-" + "cluster"
        else:
            s = s + ' ' + p
    s = re.sub(r'\s+', ' ', s).strip()
    return clean_hi(s) if hi else s


def parse(path):
    doc = pymupdf.open(path)
    lines = [ln for p in doc for ln in page_lines(p)]
    hi = sum(bool(DEV.search(ln)) for ln in lines) > len(lines) * 0.3
    recs, cur = [], None
    for ln in lines:
        m = ANS.match(ln)
        if m:
            if cur:
                cur['ans'] = m.group(1); recs.append(cur)
            cur = None
            continue
        if cur is None:
            mq = QSTART.match(ln)
            if not mq:
                continue
            cur = dict(number=int(mq.group(1)), q=[mq.group(2)], o={}, last='q')
            continue
        mo = OPT.match(ln)
        if mo and (mo.group(1) not in cur['o']) and (not cur['o'] or chr(ord(max(cur['o'])) + 1) == mo.group(1)) \
                and (cur['o'] or mo.group(1) == 'A'):
            cur['o'][mo.group(1)] = [mo.group(2)] if mo.group(2) else []
            cur['last'] = mo.group(1)
        elif cur['last'] == 'q':
            cur['q'].append(ln)
        else:
            cur['o'][cur['last']].append(ln)
    out = []
    lang = 'hi' if hi else 'en'
    for r in recs:
        q = join(r['q'], hi)
        opts = [join(r['o'].get(k, []), hi) for k in 'ABCD']
        issues = []
        if len(r['o']) != 4 or any(not o for o in opts):
            issues.append('options')
        if len({o.lower() for o in opts}) < 4:
            issues.append('dup-options')
        if len(q) < 12:
            issues.append('short-question')
        # broken formulas: lone fragments such as "1", "√7", "6" glued in, or math italic letters
        if re.search(r'[\U0001D400-\U0001D7FF]', q + ''.join(opts)):
            issues.append('math-glyphs')
        out.append(dict(file=os.path.basename(path), number=r['number'], lang=lang, q=q, o=opts,
                        a='ABCD'.index(r['ans']), ok=not issues, issues=issues))
    return out


def main():
    src, dst = sys.argv[1], sys.argv[2]
    allq = []
    for f in sorted(os.listdir(src)):
        if f.endswith('.pdf'):
            qs = parse(os.path.join(src, f))
            allq += qs
            print(f, len(qs), 'ok', sum(q['ok'] for q in qs))
    with open(dst, 'w', encoding='utf-8') as fh:
        json.dump(allq, fh, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
