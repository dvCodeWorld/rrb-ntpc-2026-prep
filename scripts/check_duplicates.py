"""Project-wide duplicate check: the PYQ bank (public/pyq) and the curated bank (src/data/questions.json).

Uses the same rules as build_pyq.py: a duplicate is the same normalised question text + the same set of
options, or >= 80% character 5-gram overlap with the same answer, (nearly) the same options and the same
numbers in the question (so template questions with different numbers are not reported).
English and Hindi versions of a question are separate entries by design and are not compared.
Same text with a different marked answer is reported apart (kept on purpose, see docs/PYQ_BANK.md).

Usage : python scripts/check_duplicates.py          exits 1 when duplicates are found
"""
import collections
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pyq import jaccard, norm_key, shingles  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PYQ = os.path.join(ROOT, 'public', 'pyq')


def load():
    items = []
    index = json.load(open(os.path.join(PYQ, 'index.json'), encoding='utf-8'))
    for name in index['chunks']:
        for b in json.load(open(os.path.join(PYQ, 'c', name + '.json'), encoding='utf-8')):
            items.append(dict(id=b['id'], src='pyq', lang=b['l'], q=b['q'], o=b['o'], ans=b['o'][b['a']]))
    for q in json.load(open(os.path.join(ROOT, 'src', 'data', 'questions.json'), encoding='utf-8')):
        if q.get('type') == 'mcq' and q.get('options'):
            items.append(dict(id=q['id'], src='curated', lang='en', q=q['question'], o=q['options'], ans=q['correctAnswer']))
            if q.get('questionHi') and q.get('optionsHi'):
                hi_ans = q['optionsHi'][q['options'].index(q['correctAnswer'])] if q['correctAnswer'] in q['options'] else ''
                items.append(dict(id=q['id'] + ':hi', src='curated', lang='hi', q=q['questionHi'], o=q['optionsHi'], ans=hi_ans))
        else:
            items.append(dict(id=q['id'], src='curated', lang='en', q=q['question'], o=[], ans=q.get('correctAnswer', '')))
    return items


def main():
    items = load()
    ids = collections.Counter(i['id'] for i in items)
    dup_ids = [k for k, v in ids.items() if v > 1]

    def okey(it):
        return '|'.join(sorted(norm_key(o) for o in it['o']))

    exact = collections.defaultdict(list)
    by_opts, by_head = collections.defaultdict(list), collections.defaultdict(list)
    for n, it in enumerate(items):
        k = it['lang'] + '#' + norm_key(it['q'])[:400] + '#' + okey(it)
        exact[k].append(n)
        if len(norm_key(it['q'])) >= 25:
            by_opts[it['lang'] + okey(it)].append(n)
            by_head[it['lang'] + norm_key(it['q'])[:40]].append(n)

    dups, diff_answer = [], []
    seen_pairs = set()
    for group in exact.values():
        for j in group[1:]:
            a, b = items[group[0]], items[j]
            pair = tuple(sorted((a['id'], b['id'])))
            seen_pairs.add(pair)
            (dups if norm_key(a['ans']) == norm_key(b['ans']) else diff_answer).append(pair)
    sh = {}

    def shs(n):
        if n not in sh:
            sh[n] = shingles(items[n]['q'])
        return sh[n]
    for bucket in list(by_opts.values()) + list(by_head.values()):
        if len(bucket) < 2 or len(bucket) > 60:
            continue
        for x in range(len(bucket)):
            for y in range(x + 1, len(bucket)):
                a, b = items[bucket[x]], items[bucket[y]]
                pair = tuple(sorted((a['id'], b['id'])))
                if pair in seen_pairs or norm_key(a['ans']) != norm_key(b['ans']):
                    continue
                # template questions ("digits in the number 9123547 ...") differ only in their numbers
                if sorted(re.findall(r'\d+', a['q'])) != sorted(re.findall(r'\d+', b['q'])):
                    continue
                if jaccard(shs(bucket[x]), shs(bucket[y])) >= 0.8:
                    oa = sorted(norm_key(o) for o in a['o']); ob = sorted(norm_key(o) for o in b['o'])
                    if sum(p == q for p, q in zip(oa, ob)) >= 3 or jaccard(set(oa), set(ob)) >= 0.6:
                        seen_pairs.add(pair); dups.append(pair)

    print(json.dumps(dict(entries=len(items), pyq=sum(i['src'] == 'pyq' for i in items),
                          curated=sum(i['src'] == 'curated' for i in items), duplicateIds=dup_ids,
                          duplicates=len(dups), sameTextDifferentAnswer=len(diff_answer)), indent=1))
    for p in dups[:50]:
        print('  duplicate:', *p)
    sys.exit(1 if dups or dup_ids else 0)


if __name__ == '__main__':
    main()
