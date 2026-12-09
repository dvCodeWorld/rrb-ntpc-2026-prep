"""Merge parsed Testbook 2026 papers (scripts/extraction/testbook_parse.py output) into public/pyq.

Each parsed question is matched against the existing bank with the same duplicate rules as build_pyq.py
(exact normalised text + options, or >= 80% 5-gram overlap with the same answer). Matched questions only
gain the new paper; unmatched clean questions are added as new bodies. Papers already in the bank for the
same exam shift + language are not added again; their missing questions are filled in.

Usage : python scripts/merge_testbook_pyq.py <parsed.json> [--write]
Without --write it only prints the report.
"""
import collections
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pyq import CATS, NaiveBayes, jaccard, norm_key, shingles, tokens  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'pyq')
CHUNK_MAX = 1200
SHIFT_TIME = {1: '9:00 AM - 10:30 AM', 2: '12:45 PM - 2:15 PM', 3: '4:30 PM - 6:00 PM'}
REASON = re.compile(r'(series|coded?|code language|letter[- ]?clusters?|letter-number|venn|mirror image|water image|'
                    r'analogy|odd one|statements?|conclusions?|alphabetical|dictionary order|sitting|seated|'
                    r'facing (the )?(centre|center|north|south|east|west)|dice|embedded|syllogism|blood relation|'
                    r'arrangement|related to|course of action|assumptions?)|श्रृंखला|श्रेणी|कूट|कथन|निष्कर्ष|वेन|'
                    r'दर्पण|सादृश्य|विषम|बैठ|अक्षर-समूह|वर्णमाला', re.I)


def opt_key(opts):
    return '|'.join(sorted(norm_key(o) for o in opts))


def main():
    parsed = json.load(open(sys.argv[1], encoding='utf-8'))
    write = '--write' in sys.argv
    index = json.load(open(os.path.join(OUT, 'index.json'), encoding='utf-8'))
    bodies, chunk_of = {}, {}
    for ci, name in enumerate(index['chunks']):
        for b in json.load(open(os.path.join(OUT, 'c', name + '.json'), encoding='utf-8')):
            bodies[b['id']] = b; chunk_of[b['id']] = ci
    row_of = {r[0]: r for r in index['questions']}

    exact, by_opts, by_head = {}, collections.defaultdict(list), collections.defaultdict(list)

    def register(b):
        k = norm_key(b['q'])[:400] + '#' + opt_key(b['o'])
        exact.setdefault(k, b['id'])
        if len(norm_key(b['q'])) >= 25:
            by_opts[opt_key(b['o'])].append(b['id'])
            by_head[norm_key(b['q'])[:40]].append(b['id'])
    for b in bodies.values():
        register(b)
    sh_cache = {}

    def shs(qid, text=None):
        if qid not in sh_cache:
            sh_cache[qid] = shingles(text if text is not None else bodies[qid]['q'])
        return sh_cache[qid]

    def find(p):
        ans = norm_key(p['o'][p['a']])
        k = norm_key(p['q'])[:400] + '#' + opt_key(p['o'])
        hit = exact.get(k)
        if hit and norm_key(bodies[hit]['o'][bodies[hit]['a']]) == ans:
            return hit, 'exact'
        mine = shingles(p['q'])
        best, best_j = None, 0
        for qid in set(by_opts.get(opt_key(p['o']), [])) | set(by_head.get(norm_key(p['q'])[:40], [])):
            b = bodies[qid]
            if norm_key(b['o'][b['a']]) != ans:
                continue
            j = jaccard(mine, shs(qid))
            if j > best_j:
                best, best_j = qid, j
        if best and best_j >= 0.8:
            oi = sorted(norm_key(o) for o in p['o']); oj = sorted(norm_key(o) for o in bodies[best]['o'])
            if sum(x == y for x, y in zip(oi, oj)) >= 3 or jaccard(set(oi), set(oj)) >= 0.6:
                return best, 'near'
        return None, None

    # section classifier trained on the bank's labelled questions
    X, y = [], []
    for b in bodies.values():
        if 'sec-inferred' not in b.get('f', []):
            X.append(tokens(b['q'] + ' ' + ' '.join(b['o']))); y.append(b['c'])
    nb = NaiveBayes(3); nb.fit(X, y)

    def category(p):
        if REASON.search(p['q']):
            return 2
        return nb.predict(tokens(p['q'] + ' ' + ' '.join(p['o'])))[0]

    # existing papers by (date, shift, language)
    existing = {}
    for i, pp in enumerate(index['papers']):
        existing.setdefault((pp['d'], pp['sh'], pp['lg'], pp['lv']), []).append(i)

    by_file = collections.defaultdict(list)
    for p in parsed:
        by_file[p['file']].append(p)
    # questions approved for adding to a paper the bank already has: "<file>#<number>" (after manual review)
    allow = set()
    for a in sys.argv[2:]:
        if a.startswith('--allow='):
            allow |= set(x for x in a[len('--allow='):].split(',') if x)
        if a.startswith('--fixes='):
            # hand-rebuilt questions (garbled fractions); a fix also approves the question
            fixes = json.load(open(a[len('--fixes='):], encoding='utf-8'))
            for k, v in fixes.items():
                if k.startswith('_'):
                    continue
                f_, n_ = k.split('#')
                for p in by_file.get(f_, []):
                    if p['number'] == int(n_):
                        p.update(q=v['q'], o=v['o'], a=v['a'], ok=True, issues=[], c=v.get('c'))
                allow.add(k)
    # section of each Testbook question number from the English copy of the same shift
    # (Hindi paper n == English paper n), so a new Hindi body gets its English twin's section
    en_cat = {}
    for f, qs in by_file.items():
        if f.endswith('_english.pdf'):
            for p in qs:
                qid, _ = find(p)
                if qid:
                    en_cat[(f.replace('_english.pdf', ''), p['number'])] = bodies[qid]['c']

    report = collections.Counter()
    added_bodies = []
    paper_updates = {}                 # paper index -> new ordered q list
    new_papers = []
    unmatched_skipped = []
    review = []
    for f, qs in sorted(by_file.items()):
        m = re.match(r'(\d{4})(\d{2})(\d{2})_shift(\d)_(english|hindi)', f)
        date = f'{m.group(1)}-{m.group(2)}-{m.group(3)}'; shift = int(m.group(4))
        lang = 'Hindi' if m.group(5) == 'hindi' else 'English'
        targets = existing.get((date, shift, lang, 'Graduate'), [])
        if targets and lang == 'Hindi':
            # the bank already has the official Hindi paper of this shift; Testbook's Hindi is its own
            # translation of the same questions, so adding it would only create reworded duplicates
            report['hindi_papers_already_in_bank'] += 1
            continue
        same_shift = [bodies[q] for t in targets for q in index['papers'][t]['q']]
        order = []
        for p in sorted(qs, key=lambda r: r['number']):
            qid, how = find(p)
            if not qid and same_shift:
                # the bank's copy of this very paper: a garbled Testbook formula / wrapped option still
                # overlaps strongly with the clean question it came from
                mine = shingles(p['q'])
                j, b = max(((jaccard(mine, shs(b['id'])), b) for b in same_shift), key=lambda x: x[0])
                same_opts = opt_key(b['o']) == opt_key(p['o'])
                if j >= 0.5 or same_opts:
                    qid, how = b['id'], 'same-paper'
            if qid:
                report['matched_' + how] += 1
            elif targets and f'{f}#{p["number"]}' not in allow:
                review.append(p)
                report['needs_review'] += 1
                continue
            elif p['ok']:
                key = norm_key(p['q'])[:400] + '#' + opt_key(p['o'])
                qid = 'PYQ_' + hashlib.sha1(key.encode('utf-8')).hexdigest()[:10]
                if qid in bodies:
                    qid += '_' + hashlib.sha1(f"{f}#{p['number']}".encode('utf-8')).hexdigest()[:4]
                twin = p.get('c') if p.get('c') is not None else en_cat.get((re.sub(r'_(english|hindi)\.pdf$', '', f), p['number']))
                b = dict(id=qid, c=twin if twin is not None else category(p), l=p['lang'], q=p['q'], o=p['o'],
                         a=p['a'], f=['sec-inferred'])
                bodies[qid] = b; register(b); added_bodies.append(b)
                report['added_new'] += 1
            else:
                unmatched_skipped.append(dict(file=f, number=p['number'], issues=p['issues'], q=p['q'][:120]))
                report['skipped_unreadable'] += 1
                continue
            order.append(qid)
        if targets:
            # fill the questions the existing copy of this paper is missing (kept in its original order)
            for t in targets:
                have = index['papers'][t]['q']
                missing = [q for q in order if q not in set(have)]
                if missing:
                    report['paper_questions_filled'] += len(missing)
                    paper_updates[t] = have + missing
        else:
            new_papers.append(dict(f=f'testbook_{f}', d=date, y=int(m.group(1)), s='CBT-1', lv='Graduate', sh=shift,
                                   t=SHIFT_TIME[shift], lg=lang, dt='Question paper', cen='CEN 06/2025', ry=2025,
                                   q=order))
            report['papers_added'] += 1

    report['bank_questions_before'] = len(index['questions'])
    print(json.dumps(report, ensure_ascii=False, indent=1))
    print('new papers:', [p['f'] for p in new_papers])
    print('skipped (unreadable, not in bank):', len(unmatched_skipped))
    for s in unmatched_skipped[:200]:
        print('  ', s['file'], s['number'], s['issues'], s['q'])
    print('needs review (not in bank, paper already in bank):', len(review))
    for p in review:
        print(f"  {p['file']}#{p['number']} ok={p['ok']} {p['q'][:160]} || {' | '.join(p['o'])} || ans {'ABCD'[p['a']]}")
    with open(os.path.join(os.path.dirname(sys.argv[1]), 'merge_added.json'), 'w', encoding='utf-8') as fh:
        json.dump(added_bodies, fh, ensure_ascii=False, indent=1)
    if not write:
        return

    # ---------------------------------------------------------------- write
    for t, q in paper_updates.items():
        index['papers'][t]['q'] = q
    for np_ in new_papers:
        si = next((i for i, s in enumerate(index['sittings'])
                   if s['d'] == np_['d'] and s['sh'] == np_['sh'] and s['lv'] == 'Graduate'), None)
        if si is None:
            sys.exit(f"no sitting for {np_['f']}")
        np_['si'] = si
        index['papers'].append(np_)
        index['sittings'][si]['p'].append(len(index['papers']) - 1)

    # append new bodies to the 2026 chunks of their section (new chunk when full)
    chunk_bodies = {}
    for b in added_bodies:
        sec = ['ga', 'math', 'reas'][b['c']]
        names = [n for n in index['chunks'] if n.startswith(f'2026_{sec}_')]
        last = names[-1]
        ci = index['chunks'].index(last)
        if ci not in chunk_bodies:
            chunk_bodies[ci] = json.load(open(os.path.join(OUT, 'c', last + '.json'), encoding='utf-8'))
        if len(chunk_bodies[ci]) >= CHUNK_MAX:
            last = f'2026_{sec}_{len(names) + 1}'
            index['chunks'].append(last); ci = len(index['chunks']) - 1; chunk_bodies[ci] = []
        chunk_bodies[ci].append(b); chunk_of[b['id']] = ci
        fl = 4 | (8 if b.get('e') else 0)
        row = [b['id'], ci, b['c'], 0 if b['l'] == 'en' else 1, 0, fl, []]
        index['questions'].append(row); row_of[b['id']] = row
    for ci, bl in chunk_bodies.items():
        with open(os.path.join(OUT, 'c', index['chunks'][ci] + '.json'), 'w', encoding='utf-8') as fh:
            json.dump(bl, fh, ensure_ascii=False, separators=(',', ':'))

    # recompute paper lists and repeat counts (distinct sittings) for every question
    apps = collections.defaultdict(list)
    for i, pp in enumerate(index['papers']):
        for q in pp['q']:
            if i not in apps[q]:
                apps[q].append(i)
    for row in index['questions']:
        ps = apps.get(row[0], row[6])
        row[6] = ps
        row[4] = len({index['papers'][i]['si'] for i in ps}) or 1
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, ensure_ascii=False, separators=(',', ':'))
    print('written:', len(index['questions']), 'questions,', len(index['papers']), 'papers')


if __name__ == '__main__':
    main()
