const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '../../src/data/sm2026/logical_mental.json');
let errs = 0;
const fail = (m) => { errs++; console.log('FAIL:', m); };
const ok = (c, m) => { if (!c) fail(m); };

const raw = fs.readFileSync(FILE, 'utf8');
let Q;
try { Q = JSON.parse(raw); } catch (e) { console.log('FAIL: invalid JSON', e.message); process.exit(1); }
ok(Array.isArray(Q) && Q.length === 40, `expected 40 items, got ${Q.length}`);
ok(raw === JSON.stringify(Q, null, 2) + '\n', '2-space indent formatting');
const byId = Object.fromEntries(Q.map((q) => [q.id, q]));
ok(new Set(Q.map((q) => q.id)).size === Q.length, 'ids unique');

// ---------- structural checks ----------
const SUBS = {
  'Logical Capability': { 'Binary Logic': 7, 'Clocks & Calendars': 6, Assumptions: 5, 'Blood Relations & Family Tree': 4, 'Logic Puzzles': 3, 'English Reading Comprehension': 10 },
  'Mental Reasoning': { 'Ranking & Arrangements': 5 },
};
const counts = {}; const pos = [0, 0, 0, 0];
let lcN = 0, mrN = 0;
for (const q of Q) {
  const t = `${q.id}`;
  for (const f of ['id', 'type', 'category', 'subCategory', 'question', 'questionHi', 'correctAnswer', 'correctAnswerHi', 'explanation', 'explanationHi'])
    ok(typeof q[f] === 'string' && q[f].trim().length > 0, `${t} field ${f} non-empty`);
  ok(q.type === 'mcq', `${t} type mcq`);
  ok(JSON.stringify(q.examTag) === '["Station Master"]', `${t} examTag`);
  ok(SUBS[q.category] && SUBS[q.category][q.subCategory] !== undefined, `${t} category/subCategory ${q.category}/${q.subCategory}`);
  const exp = q.category === 'Logical Capability' ? `SM_LC_${String(++lcN).padStart(3, '0')}` : `SM_MR_${String(++mrN).padStart(3, '0')}`;
  ok(q.id === exp, `${t} id sequence expected ${exp}`);
  ok(Array.isArray(q.options) && q.options.length === 4, `${t} 4 options`);
  ok(Array.isArray(q.optionsHi) && q.optionsHi.length === 4, `${t} 4 optionsHi`);
  ok(new Set(q.options).size === 4, `${t} options distinct`);
  ok(new Set(q.optionsHi).size === 4, `${t} optionsHi distinct`);
  q.options.concat(q.optionsHi).forEach((o, i) => ok(typeof o === 'string' && o.trim(), `${t} option ${i} non-empty`));
  const idx = q.options.indexOf(q.correctAnswer);
  ok(idx >= 0, `${t} correctAnswer in options`);
  ok(q.correctAnswerHi === q.optionsHi[idx], `${t} correctAnswerHi matches optionsHi[idx]`);
  pos[idx]++;
  const k = `${q.category} / ${q.subCategory}`; counts[k] = (counts[k] || 0) + 1;
  if (q.group) ok(q.passage && q.passage.trim(), `${t} grouped item has passage`);
  if (q.passage && q.subCategory !== 'English Reading Comprehension') ok(q.passageHi && q.passageHi.trim(), `${t} passageHi present`);
  if (q.subCategory === 'English Reading Comprehension') {
    ok(q.passageHi === undefined, `${t} RC passageHi omitted`);
    ok(q.questionHi === q.question, `${t} RC questionHi = question`);
    ok(JSON.stringify(q.optionsHi) === JSON.stringify(q.options), `${t} RC optionsHi = options`);
    ok(q.correctAnswerHi === q.correctAnswer, `${t} RC correctAnswerHi = correctAnswer`);
    ok(/[\u0900-\u097F]/.test(q.explanationHi), `${t} RC explanationHi in Hindi`);
    ok(q.note === 'Reading Comprehension is in English only as per CEN 08/2026.', `${t} RC note`);
    ok(q.noteHi === 'CEN 08/2026 के अनुसार रीडिंग कॉम्प्रिहेंशन केवल अंग्रेज़ी में है।', `${t} RC noteHi`);
  } else {
    ok(/[\u0900-\u097F]/.test(q.questionHi), `${t} questionHi has Devanagari`);
    ok(/[\u0900-\u097F]/.test(q.explanationHi), `${t} explanationHi has Devanagari`);
  }
}
for (const [c, subs] of Object.entries(SUBS)) for (const [s, n] of Object.entries(subs))
  ok(counts[`${c} / ${s}`] === n, `count ${c}/${s} = ${counts[`${c} / ${s}`]} expected ${n}`);

// groups: identical passage/passageHi, consecutive
const groups = {};
Q.forEach((q, i) => { if (q.group) (groups[q.group] = groups[q.group] || []).push(i); });
for (const [g, idxs] of Object.entries(groups)) {
  const f = Q[idxs[0]];
  idxs.forEach((i) => {
    ok(Q[i].passage === f.passage, `${g} passage identical (${Q[i].id})`);
    ok(Q[i].passageHi === f.passageHi, `${g} passageHi identical (${Q[i].id})`);
  });
  ok(idxs[idxs.length - 1] - idxs[0] === idxs.length - 1, `${g} consecutive`);
}
ok(JSON.stringify(Object.fromEntries(Object.entries(groups).map(([g, v]) => [g, v.length]))) === JSON.stringify({ SM_FT_1: 3, SM_LP_1: 3, SM_RC_1: 5, SM_RC_2: 5 }), 'group sizes');
Q.filter((q) => !q.group).forEach((q) => ok(!q.passage, `${q.id} ungrouped has no passage`));
// RC word counts
for (const g of ['SM_RC_1', 'SM_RC_2']) {
  const body = Q[groups[g][0]].passage.split('\n').slice(1).join(' ');
  const w = body.split(/\s+/).filter((x) => /[A-Za-z0-9]/.test(x)).length;
  console.log(`${g} passage word count: ${w}`);
  ok(w >= 220 && w <= 280, `${g} word count 220-280`);
}

// ---------- content checks ----------
const B = [false, true];
const ans = (id) => byId[id].correctAnswer;
const truthSolutions = (n, consistent) => {
  const sols = [];
  for (let m = 0; m < 1 << n; m++) { const v = [...Array(n)].map((_, i) => !!(m >> i & 1)); if (consistent(v)) sols.push(v); }
  return sols;
};
const tellers = (v, names) => names.filter((_, i) => v[i]);
// SM_LC_001 P,Q,R
{
  const s = truthSolutions(3, ([p, q, r]) => p === !q && q === (!p && !r) && r === q);
  ok(s.length === 1, 'LC001 unique solution');
  const t = tellers(s[0], ['P', 'Q', 'R']);
  const map = { 'Only P': ['P'], 'Only Q': ['Q'], 'Only R': ['R'], 'P and R': ['P', 'R'] };
  const correct = Object.keys(map).filter((k) => JSON.stringify(map[k]) === JSON.stringify(t));
  ok(correct.length === 1 && correct[0] === ans('SM_LC_001'), `LC001 key ${t}`);
}
// SM_LC_002 contrapositive
{
  const st = (s, t) => !s || t; // red -> stops
  const opts = [(s, t) => !t || s, (s, t) => s || !t, (s, t) => !t || s, (s, t) => t || !s];
  // opt0: stops->red ; opt1: !red -> !stop == red || !stop ; opt2: stops only when red == stop->red ; opt3: !stop -> !red == stop || !red
  const equiv = opts.map((f) => B.every((s) => B.every((t) => f(s, t) === st(s, t))));
  const must = opts.map((f) => B.every((s) => B.every((t) => !st(s, t) || f(s, t))));
  ok(JSON.stringify(must) === '[false,false,false,true]' && equiv[3], 'LC002 only option 4 follows');
  ok(ans('SM_LC_002') === byId.SM_LC_002.options[3], 'LC002 key');
}
// SM_LC_003 boolean expressions
{
  const A = true, Bv = false, C = true;
  const ev = (e) => Function('A', 'B', 'C', 'return ' + e.replace(/AND/g, '&&').replace(/OR/g, '||').replace(/NOT/g, '!'))(A, Bv, C);
  const vals = byId.SM_LC_003.options.map(ev);
  ok(vals.filter((v) => !v).length === 1 && byId.SM_LC_003.options[vals.indexOf(false)] === ans('SM_LC_003'), `LC003 values ${vals}`);
}
// SM_LC_004 lamps -> decimal
{
  const n = parseInt('ON OFF ON ON OFF'.split(' ').map((x) => (x === 'ON' ? 1 : 0)).join(''), 2);
  ok(String(n) === ans('SM_LC_004'), `LC004 ${n}`);
}
// SM_LC_005 decimal -> lamps
{
  const vals = byId.SM_LC_005.options.map((o) => parseInt(o.split(' ').map((x) => (x === 'ON' ? 1 : 0)).join(''), 2));
  console.log('LC005 option values:', vals.join(', '));
  ok(vals.filter((v) => v === 19).length === 1 && byId.SM_LC_005.options[vals.indexOf(19)] === ans('SM_LC_005'), 'LC005 key');
}
// SM_LC_006 disjunctive syllogism
{
  const worlds = []; for (const E of B) for (const H of B) if ((E || H) && !H) worlds.push({ E, H });
  ok(worlds.every((w) => w.E) && ans('SM_LC_006') === 'The express arrived on time.', 'LC006');
}
// SM_LC_007 A,B,C
{
  const s = truthSolutions(3, ([a, b, c]) => a === ([a, b, c].filter(Boolean).length === 1) && b === !a && c === (b === c));
  ok(s.length === 1, 'LC007 unique');
  const t = tellers(s[0], ['A', 'B', 'C']).join(' and ');
  ok(t === 'B and C' && ans('SM_LC_007') === 'B and C', `LC007 ${t}`);
}
// Clocks
const angle = (h, m) => { const a = Math.abs(30 * h - 5.5 * m) % 360; return Math.min(a, 360 - a); };
const mixed = (s) => { const m = s.match(/(\d+)(?: (\d+)\/(\d+))?/); return +m[1] + (m[2] ? m[2] / m[3] : 0); };
ok(`${angle(7, 20)}°` === ans('SM_LC_008'), `LC008 angle ${angle(7, 20)}`);
{
  const opts = byId.SM_LC_009.options.map((o) => angle(4, mixed(o)));
  ok(opts.filter((a) => Math.abs(a) < 1e-9).length === 1 && Math.abs(angle(4, mixed(ans('SM_LC_009')))) < 1e-9, `LC009 ${opts}`);
}
{
  const opts = byId.SM_LC_010.options.map((o) => angle(2, mixed(o)));
  ok(opts.filter((a) => Math.abs(a - 180) < 1e-9).length === 1 && Math.abs(angle(2, mixed(ans('SM_LC_010'))) - 180) < 1e-9, `LC010 ${opts}`);
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dow = (y, m, d) => DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
ok(dow(1950, 1, 26) === ans('SM_LC_011'), `LC011 ${dow(1950, 1, 26)}`);
ok(dow(2025, 3, 1) === 'Saturday' && dow(2028, 3, 1) === ans('SM_LC_012'), `LC012 premise ${dow(2025, 3, 1)} answer ${dow(2028, 3, 1)}`);
{
  const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const same = (y) => dow(y, 1, 1) === dow(2026, 1, 1) && leap(y) === leap(2026);
  let y = 2027; while (!same(y)) y++;
  ok(String(y) === ans('SM_LC_013'), `LC013 first repeat ${y}`);
  ok(byId.SM_LC_013.options.filter((o) => same(+o)).length === 1, 'LC013 only one option repeats');
  console.log(`LC013: 1 Jan 2026 = ${dow(2026, 1, 1)}, first repeat ${y}`);
}
// Assumption answers (positions as designed)
const AO = ['Only assumption I is implicit', 'Only assumption II is implicit', 'Both I and II are implicit', 'Neither I nor II is implicit'];
['SM_LC_014', 'SM_LC_015', 'SM_LC_016', 'SM_LC_017', 'SM_LC_018'].forEach((id) => ok(JSON.stringify(byId[id].options) === JSON.stringify(AO), `${id} assumption options`));
// Family tree: brute-force genders & relations from the clues
{
  // Encode: parents map and spouse; derive from clues by hand-coded deduction, then check consistency.
  const people = { A: 'M', B: 'F', C: 'M', D: 'F', E: 'F', F: 'M', G: 'F' };
  const parents = { C: ['A', 'B'], E: ['A', 'B'], F: ['C', 'D'], G: ['C', 'D'] };
  const spouse = { A: 'B', B: 'A', C: 'D', D: 'C' };
  // clue checks
  ok(spouse.A === 'B' && people.A === 'M', 'FT clue A husband of B');
  ok(Object.keys(parents).filter((k) => parents[k].includes('A') && people[k] === 'M').join() === 'C', 'FT clue C only son of A');
  ok(people.E === 'F' && parents.E.join() === parents.C.join() && !spouse.E, 'FT clue E unmarried sister of C');
  ok(people.D === 'F' && parents[spouse.D].includes('B'), 'FT clue D daughter-in-law of B');
  ok(parents.F.includes('D') && parents.G.includes('D') && people.G === 'F' && people.F === 'M', 'FT clue F, G');
  ok(Object.keys(spouse).length / 2 === 2, 'FT two couples');
  const father = (x) => parents[x] && parents[x].find((p) => people[p] === 'M');
  ok(parents[father('F')] && parents[father('F')].join() === parents.E.join() && people.E === 'F' && ans('SM_LC_019').startsWith('Aunt'), 'FT Q1 aunt');
  ok(father(father('G')) === 'A' && ans('SM_LC_020') === 'Grandfather', 'FT Q2 grandfather');
  ok(String(Object.values(people).filter((g) => g === 'F').length) === ans('SM_LC_021'), 'FT Q3 females');
  ok(ans('SM_LC_022') === 'Brother', 'BR standalone brother');
}
// Logic puzzle brute force
{
  const T = ['Rajdhani', 'Shatabdi', 'Duronto', 'Garib Rath', 'Humsafar'];
  const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  const sols = perms([1, 2, 3, 4, 5]).filter(([R, S, D, G, H]) => R % 2 === 0 && S === H - 1 && D > R && Math.abs(G - D) === 2 && H !== 5);
  ok(sols.length === 1, `LP unique solution (found ${sols.length})`);
  const p = Object.fromEntries(T.map((t, i) => [t, sols[0][i]]));
  console.log('LP solution:', JSON.stringify(p));
  const at = (n) => T.find((t) => p[t] === n);
  ok(at(3) === ans('SM_LC_023'), 'LP Q1');
  const adj = byId.SM_LC_024.options.map((o) => { const [x, y] = o.split(' and '); return Math.abs(p[x] - p[y]) === 1; });
  ok(adj.filter(Boolean).length === 1 && byId.SM_LC_024.options[adj.indexOf(true)] === ans('SM_LC_024'), `LP Q2 ${adj}`);
  const between = Math.abs(p.Shatabdi - p.Rajdhani) - 1;
  ok(['None', 'One', 'Two', 'Three'][between] === ans('SM_LC_025'), `LP Q3 ${between}`);
}
// Ranking
ok(String(14 + 19 - 1) === ans('SM_MR_001'), 'MR001');
ok(String(21 + 16 - 1) === ans('SM_MR_002'), 'MR002');
ok(String(40 - 15 + 1 - 12 - 1) === ans('SM_MR_003'), 'MR003');
{
  const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  const sols = perms(['P', 'Q', 'R', 'S', 'T', 'U']).filter((row) => {
    const i = (x) => row.indexOf(x);
    return i('R') === 2 && i('Q') === 3 && i('P') === 1 && (i('T') === 0 || i('T') === 5) && Math.abs(i('S') - i('Q')) === 2;
  });
  ok(sols.length === 1, `MR004 unique (found ${sols.length})`);
  console.log('MR004 row:', sols[0].join(' '));
  ok(sols[0][4] === ans('SM_MR_004'), 'MR004 key');
}
ok(String(7 + 28 - 1 + 5 + 3) === ans('SM_MR_005'), 'MR005');

console.log('Counts per subCategory:'); for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);
console.log('Correct-option position distribution (A,B,C,D):', pos.join(', '));
console.log(errs ? `${errs} FAILURE(S)` : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
