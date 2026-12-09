// Independent verifier for src/data/sm2026/di_part_a.json
const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '../../src/data/sm2026/di_part_a.json');
const qs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const errs = [];
const err = (id, m) => errs.push(`${id}: ${m}`);
const en = (l) => (typeof l === 'string' ? l : l.en);
const SUBS = ['Tabular Data', 'Charts & Graphs', 'Pie Charts', 'Multi-source Data Analysis'];
const isLabel = (l) => (typeof l === 'string' && l.trim() !== '') || (l && typeof l === 'object' && l.en && l.hi);

/* ---------- structural checks ---------- */
const ids = new Set();
qs.forEach((q, i) => {
  const id = q.id || `#${i}`;
  if (ids.has(q.id)) err(id, 'duplicate id');
  ids.add(q.id);
  if (q.id !== 'SM_DI_' + String(i + 1).padStart(3, '0')) err(id, 'id out of sequence');
  for (const f of ['id', 'type', 'category', 'subCategory', 'question', 'questionHi', 'correctAnswer', 'correctAnswerHi', 'explanation', 'explanationHi', 'passage', 'passageHi', 'group'])
    if (typeof q[f] !== 'string' || !q[f].trim()) err(id, `missing/empty ${f}`);
  if (q.type !== 'mcq') err(id, 'type not mcq');
  if (q.category !== 'Data Analysis & Interpretation') err(id, 'bad category');
  if (!SUBS.includes(q.subCategory)) err(id, 'bad subCategory');
  if (JSON.stringify(q.examTag) !== '["Station Master"]') err(id, 'bad examTag');
  if (!Array.isArray(q.options) || q.options.length !== 4) err(id, 'options != 4');
  if (!Array.isArray(q.optionsHi) || q.optionsHi.length !== 4) err(id, 'optionsHi != 4');
  if (new Set(q.options).size !== 4) err(id, 'options not distinct');
  if (new Set(q.optionsHi).size !== 4) err(id, 'optionsHi not distinct');
  q.options.concat(q.optionsHi).forEach((o) => { if (typeof o !== 'string' || !o.trim()) err(id, 'empty option'); });
  const idx = q.options.indexOf(q.correctAnswer);
  if (idx < 0) err(id, 'correctAnswer not in options');
  else if (q.optionsHi[idx] !== q.correctAnswerHi) err(id, 'correctAnswerHi mismatch');
  if (/[०-९]/.test(JSON.stringify(q))) err(id, 'Devanagari digits found');
  if (!Array.isArray(q.figures) || !q.figures.length) err(id, 'no figures');
  (q.figures || []).forEach((f, k) => {
    const t = `${id} fig${k}`;
    if (f.title !== undefined && !isLabel(f.title)) err(t, 'bad title');
    if (f.kind === 'table') {
      if (!f.columns.every(isLabel)) err(t, 'bad column label');
      f.rows.forEach((r, ri) => {
        if (r.length !== f.columns.length) err(t, `row ${ri} length ${r.length} != ${f.columns.length}`);
        if (!r.every(isLabel)) err(t, `row ${ri} bad cell`);
      });
    } else if (f.kind === 'bar' || f.kind === 'line') {
      if (!f.categories.length || !f.categories.every(isLabel)) err(t, 'bad categories');
      f.series.forEach((s, si) => {
        if (!isLabel(s.name)) err(t, `series ${si} bad name`);
        if (s.values.length !== f.categories.length) err(t, `series ${si} length mismatch`);
        if (!s.values.every((v) => typeof v === 'number' && isFinite(v))) err(t, `series ${si} non-number`);
      });
    } else if (f.kind === 'pie') {
      if (!f.slices.every((s) => isLabel(s.label) && typeof s.value === 'number' && s.value > 0)) err(t, 'bad slice');
      const sum = f.slices.reduce((a, s) => a + s.value, 0);
      if (f.unit === '%' && Math.abs(sum - 100) > 1e-9) err(t, `pie % sum ${sum}`);
      if (f.unit === '°' && Math.abs(sum - 360) > 1e-9) err(t, `pie ° sum ${sum}`);
    } else err(t, 'unexpected kind ' + f.kind);
  });
});

/* group consistency + consecutiveness */
const groups = {};
qs.forEach((q, i) => (groups[q.group] = groups[q.group] || []).push(i));
for (const [g, idxs] of Object.entries(groups)) {
  if (idxs[idxs.length - 1] - idxs[0] + 1 !== idxs.length) err(g, 'members not consecutive');
  if (idxs.length < 3 || idxs.length > 5) err(g, `set size ${idxs.length}`);
  const a = qs[idxs[0]];
  for (const i of idxs) {
    const b = qs[i];
    if (JSON.stringify(b.figures) !== JSON.stringify(a.figures)) err(b.id, 'figures differ within group');
    if (b.passage !== a.passage || b.passageHi !== a.passageHi) err(b.id, 'passage differs within group');
    if (b.subCategory !== a.subCategory) err(b.id, 'subCategory differs within group');
  }
}

/* ---------- data accessors ---------- */
const byId = Object.fromEntries(qs.map((q) => [q.id, q]));
const tableMap = (f) => Object.fromEntries(f.rows.map((r) => [en(r[0]), r.slice(1).map(Number)]));
const pieMap = (f) => Object.fromEntries(f.slices.map((s) => [en(s.label), s.value]));
const series = (f, name) => f.series.find((s) => en(s.name) === name).values;
const cats = (f) => f.categories.map(en);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const r1 = (x) => Math.round(x * 10) / 10;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const ratio = (a, b) => { const g = gcd(a, b); return `${a / g}:${b / g}`; };
const argmaxUnique = (obj) => { const s = Object.entries(obj).sort((a, b) => b[1] - a[1]); if (Math.abs(s[0][1] - s[1][1]) < 1e-9) throw new Error('tie for max'); return s[0][0]; };
const num = (o) => { const m = o.replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
const normRatio = (o) => o.replace(/\s/g, '');

// expected: {num: x} -> option number equals r1(x); {ratio: 'a:b'}; {str: exact English option}
const F = (id, k = 0) => byId[id].figures[k];
const expect = {
  // A1
  SM_DI_001: () => { const t = tableMap(F('SM_DI_001')); return { num: ((t.Itarsi[3] - t.Itarsi[0]) / t.Itarsi[0]) * 100 }; },
  SM_DI_002: () => { const t = tableMap(F('SM_DI_002')); const g = {}; for (const k in t) g[k] = (t[k][3] - t[k][0]) / t[k][0]; return { str: argmaxUnique(g) }; },
  SM_DI_003: () => { const t = tableMap(F('SM_DI_003')); return { ratio: ratio(t.Jhansi[0] + t.Jhansi[1], t.Bina[2] + t.Bina[3]) }; },
  SM_DI_004: () => { const t = tableMap(F('SM_DI_004')); const v = Object.values(t).map((r) => r[2]); const avg = sum(v) / v.length; return { num: v.filter((x) => x > avg).length }; },
  // A2
  SM_DI_005: () => { const t = tableMap(F('SM_DI_005')); const p = {}; for (const k in t) p[k] = t[k][1] / t[k][0]; return { str: argmaxUnique(p) }; },
  SM_DI_006: () => { const t = Object.values(tableMap(F('SM_DI_006'))); return { num: (sum(t.map((r) => r[1])) / sum(t.map((r) => r[0]))) * 100 }; },
  SM_DI_007: () => { const t = tableMap(F('SM_DI_007')); return { num: ((t.Chennai[0] - t.Chennai[1]) / (t.Delhi[0] - t.Delhi[1])) * 100 }; },
  SM_DI_008: () => { const t = tableMap(F('SM_DI_008')); return { num: 0.8 * t.Kolkata[0] - t.Kolkata[1] }; },
  // B1
  SM_DI_009: () => { const f = F('SM_DI_009'); const o = series(f, 'Online'); const c = cats(f); const g = {}; for (let i = 1; i < o.length; i++) g[c[i]] = (o[i] - o[i - 1]) / o[i - 1]; return { str: argmaxUnique(g) }; },
  SM_DI_010: () => { const f = F('SM_DI_010'); return { ratio: ratio(sum(series(f, 'Counter (PRS)')), sum(series(f, 'Online'))) }; },
  SM_DI_011: () => { const f = F('SM_DI_011'); const i = cats(f).indexOf('2024'); const o = series(f, 'Online')[i], c = series(f, 'Counter (PRS)')[i]; return { num: ((o - c) / c) * 100 }; },
  SM_DI_012: () => { const f = F('SM_DI_012'); const sh = (y) => { const i = cats(f).indexOf(y); const o = series(f, 'Online')[i], c = series(f, 'Counter (PRS)')[i]; return (o / (o + c)) * 100; }; return { num: sh('2023') - sh('2021') }; },
  // B2
  SM_DI_013: () => { const f = F('SM_DI_013'); const R = series(f, 'Revenue'), E = series(f, 'Expenditure'); const p = {}; cats(f).forEach((y, i) => (p[y] = R[i] - E[i])); return { str: argmaxUnique(p) }; },
  SM_DI_014: () => { const f = F('SM_DI_014'); const i = cats(f).indexOf('2022'); const R = series(f, 'Revenue')[i], E = series(f, 'Expenditure')[i]; return { num: ((R - E) / E) * 100 }; },
  SM_DI_015: () => { const f = F('SM_DI_015'); const R = series(f, 'Revenue'), E = series(f, 'Expenditure'); return { num: R.filter((r, i) => E[i] * 100 > 80 * r).length }; },
  SM_DI_016: () => { const f = F('SM_DI_016'); const R = series(f, 'Revenue'), E = series(f, 'Expenditure'); return { num: sum(R.map((r, i) => r - E[i])) / R.length }; },
  // C1 (total 1500)
  SM_DI_017: () => { const p = pieMap(F('SM_DI_017')); return { num: (p['Track maintenance'] + p.Signalling) * 3.6 }; },
  SM_DI_018: () => { const p = pieMap(F('SM_DI_018')); return { num: ((p['Fuel & Energy'] - p.Signalling) / 100) * 1500 }; },
  SM_DI_019: () => { const p = pieMap(F('SM_DI_019')); const T = 1500, s = (p.Staff / 100) * T; return { num: ((s * 1.5) / (T + s * 0.5)) * 100 }; },
  SM_DI_020: () => { const p = pieMap(F('SM_DI_020')); return { num: ((p['Fuel & Energy'] - p['Rolling stock maintenance']) / p['Fuel & Energy']) * 100 }; },
  // C2 (totals 400 / 500)
  SM_DI_021: () => { const a = pieMap(F('SM_DI_021', 0)), b = pieMap(F('SM_DI_021', 1)); const c = (((b.Coal * 5) - (a.Coal * 4)) / (a.Coal * 4)) * 100; return { signed: c }; },
  SM_DI_022: () => { const a = pieMap(F('SM_DI_022', 0)), b = pieMap(F('SM_DI_022', 1)); return { ratio: ratio(a.Cement * 4, b.Cement * 5) }; },
  SM_DI_023: () => { const a = pieMap(F('SM_DI_023', 0)), b = pieMap(F('SM_DI_023', 1)); const c = ((b.Foodgrains * 5 - a.Foodgrains * 4) / (a.Foodgrains * 4)) * 100; if (c === 0) return { str: 'It remained the same' }; return { signed: c }; },
  SM_DI_024: () => { const a = pieMap(F('SM_DI_024', 0)), b = pieMap(F('SM_DI_024', 1)); return { num: ((a.Container + a.Others) * 400 + (b.Container + b.Others) * 500) / 100 }; },
  // D1 (total 50,000)
  SM_DI_025: () => { const p = pieMap(F('SM_DI_025', 0)), t = tableMap(F('SM_DI_025', 1)); const r = {}; for (const k in p) r[k] = p[k] * 500 * t[k][0]; return { str: argmaxUnique(r) }; },
  SM_DI_026: () => { const p = pieMap(F('SM_DI_026', 0)), t = tableMap(F('SM_DI_026', 1)); return { num: ((p['AC 2-tier'] * t['AC 2-tier'][0]) / (p.Sleeper * t.Sleeper[0])) * 100 }; },
  SM_DI_027: () => { const p = pieMap(F('SM_DI_027', 0)), t = tableMap(F('SM_DI_027', 1)); let rev = 0; for (const k in p) rev += (p[k] / 100) * 50000 * t[k][0]; return { num: rev / 50000 }; },
  // D2 (seats per trip from passage: (18-2)*80)
  SM_DI_028: () => { const t = tableMap(F('SM_DI_028')); const S = (18 - 2) * 80; const r = t['Kota–Jaipur Special']; return { num: (r[1] / (r[0] * S)) * 100 }; },
  SM_DI_029: () => { const t = tableMap(F('SM_DI_029')); const S = (18 - 2) * 80; const o = {}; for (const k in t) o[k] = t[k][1] / (t[k][0] * S); return { str: argmaxUnique(o) }; },
  SM_DI_030: () => { const t = Object.values(tableMap(F('SM_DI_030'))); const S = (18 - 2) * 80; return { num: (sum(t.map((r) => r[1])) / (sum(t.map((r) => r[0])) * S)) * 100 }; },
};

const report = [];
for (const q of qs) {
  const fn = expect[q.id];
  if (!fn) { err(q.id, 'no formula'); continue; }
  let ex;
  try { ex = fn(); } catch (e) { err(q.id, 'formula error: ' + e.message); continue; }
  let match;
  if ('num' in ex) match = (o) => Math.abs(num(o) - r1(ex.num)) < 1e-9;
  else if ('ratio' in ex) match = (o) => normRatio(o) === ex.ratio;
  else if ('str' in ex) match = (o) => o === ex.str;
  else if ('signed' in ex) match = (o) => { const v = num(o) * (/^Decrease|decreased/i.test(o) ? -1 : 1); return Math.abs(v - r1(ex.signed)) < 1e-9; };
  const hits = q.options.filter(match);
  const shown = 'num' in ex ? r1(ex.num) : 'signed' in ex ? r1(ex.signed) : ex.ratio || ex.str;
  if (hits.length !== 1) err(q.id, `computed ${shown} matches ${hits.length} options`);
  else if (hits[0] !== q.correctAnswer) err(q.id, `computed ${shown} -> "${hits[0]}" but keyed "${q.correctAnswer}"`);
  report.push(`${q.id} [${q.group}] computed=${shown} keyed="${q.correctAnswer}" pos=${q.options.indexOf(q.correctAnswer)}`);
}

console.log(report.join('\n'));
const count = (k) => qs.reduce((m, q) => ((m[q[k]] = (m[q[k]] || 0) + 1), m), {});
console.log('\nTotal:', qs.length);
console.log('By subCategory:', count('subCategory'));
console.log('By group:', count('group'));
console.log('Correct position counts:', qs.reduce((m, q) => { const p = q.options.indexOf(q.correctAnswer); m[p] = (m[p] || 0) + 1; return m; }, {}));
if (errs.length) { console.log('\nERRORS (' + errs.length + '):\n' + errs.join('\n')); process.exit(1); }
console.log('\nALL CHECKS PASSED');
