"""Find official English/Hindi twins in the PYQ bank and store each as the other's translation.

Most PYQs exist in only one language (different candidates' response sheets), but some questions were
printed in both an English and a Hindi paper. When the twin is certain, its official text is a better
translation than a machine one, so it is written to `public/pyq/t/<chunk>.json` with source "paper".

A pair is accepted only when it is unmistakable:
  * one English and one Hindi question, same section and same answer index,
  * the numbers in the question text are the same (as a multiset) and there are at least 4 numbers overall,
  * every option has the same numbers in the same position (so the option order is the same),
  * nothing else in the bank has the same signature,
  * neither text was read by OCR (OCR twins are often garbled).
Everything else is left to `scripts/translate_pyq.mjs`.

Usage:  python3 scripts/pair_pyq_twins.py [--write]
"""

import collections
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'pyq')
NUM = re.compile(r'\d+(?:\.\d+)?')


def load_bodies():
    index = json.load(open(os.path.join(ROOT, 'index.json'), encoding='utf-8'))
    bodies = {}
    for name in index['chunks']:
        for b in json.load(open(os.path.join(ROOT, 'c', name + '.json'), encoding='utf-8')):
            b['_chunk'] = name
            bodies[b['id']] = b
    return index, bodies


def signature(b):
    qn = tuple(sorted(NUM.findall(b['q'])))
    on = tuple(tuple(NUM.findall(o)) for o in b['o'])
    total = len(qn) + sum(len(x) for x in on)
    if total < 4 or not any(on):
        return None
    return (b['c'], b['a'], qn, on)


def main():
    write = '--write' in sys.argv
    _, bodies = load_bodies()
    groups = collections.defaultdict(lambda: {'en': [], 'hi': []})
    for b in bodies.values():
        sig = signature(b)
        if sig:
            groups[sig][b['l']].append(b)

    pairs = [(g['en'][0], g['hi'][0]) for g in groups.values() if len(g['en']) == 1 and len(g['hi']) == 1]
    # OCR-read twins are often garbled; a clean machine translation is better than a noisy official text.
    pairs = [(en, hi) for en, hi in pairs if 'ocr' not in en.get('f', []) and 'ocr' not in hi.get('f', [])]
    print(f'official twins found: {len(pairs)}')

    if not write:
        for en, hi in pairs[:5]:
            print('EN:', en['q'][:120], en['o'])
            print('HI:', hi['q'][:120], hi['o'])
            print()
        print('dry run - pass --write to store them')
        return

    tdir = os.path.join(ROOT, 't')
    os.makedirs(tdir, exist_ok=True)
    files = {}

    def tfile(chunk):
        if chunk not in files:
            path = os.path.join(tdir, chunk + '.json')
            files[chunk] = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
        return files[chunk]

    def entry(src):
        e = {'q': src['q'], 'o': src['o'], 's': 'paper'}
        if src.get('p'):
            e['p'] = src['p']
        if src.get('e'):
            e['e'] = src['e']
        return e

    for en, hi in pairs:
        tfile(en['_chunk'])[en['id']] = entry(hi)
        tfile(hi['_chunk'])[hi['id']] = entry(en)

    for chunk, data in files.items():
        with open(os.path.join(tdir, chunk + '.json'), 'w', encoding='utf-8') as f:
            json.dump(dict(sorted(data.items())), f, ensure_ascii=False, separators=(',', ':'))
    print(f'wrote {len(pairs) * 2} translations into {len(files)} files')


if __name__ == '__main__':
    main()
