// Independent verification of src/data/sm2026/di_part_b.json
const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '../../src/data/sm2026/di_part_b.json');
const qs = JSON.parse(fs.readFileSync(FILE, 'utf8'));
let errors = 0;
const fail = (id, msg) => { errors++; console.log('FAIL', id, msg); };
const ok = (id, msg) => console.log('ok  ', id, msg);
const byId = Object.fromEntries(qs.map((q) => [q.id, q]));

/* ---------- structural checks ---------- */
const SUBS = ['Scatter Plots', 'Statistical Curve Distribution', 'Venn Diagrams', 'Data Sufficiency', 'Data Arrangement', 'Drawing Inferences', 'Textual Data'];
const VENN_KEYS = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC', 'none'];
const isLabel = (l) => (typeof l === 'string' && l.length > 0) || (l && typeof l.en === 'string' && l.en && typeof l.hi === 'string' && l.hi);
const ids = new Set();
if (qs.length !== 30) fail('-', 'expected 30 questions, got ' + qs.length);
qs.forEach((q, i) => {
  const want = 'SM_DI_' + (101 + i);
  if (q.id !== want) fail(q.id, 'id order, expected ' + want);
  if (ids.has(q.id)) fail(q.id, 'duplicate id');
  ids.add(q.id);
  for (const f of ['id', 'type', 'category', 'subCategory', 'question', 'questionHi', 'correctAnswer', 'correctAnswerHi', 'explanation', 'explanationHi'])
    if (typeof q[f] !== 'string' || !q[f].trim()) fail(q.id, 'empty field ' + f);
  if (q.type !== 'mcq') fail(q.id, 'type');
  if (q.category !== 'Data Analysis & Interpretation') fail(q.id, 'category');
  if (!SUBS.includes(q.subCategory)) fail(q.id, 'subCategory ' + q.subCategory);
  if (JSON.stringify(q.examTag) !== '["Station Master"]') fail(q.id, 'examTag');
  if (!Array.isArray(q.options) || q.options.length !== 4) fail(q.id, 'options length');
  if (!Array.isArray(q.optionsHi) || q.optionsHi.length !== 4) fail(q.id, 'optionsHi length');
  if (new Set(q.options).size !== 4) fail(q.id, 'options not distinct');
  if (new Set(q.optionsHi).size !== 4) fail(q.id, 'optionsHi not distinct');
  q.options.concat(q.optionsHi).forEach((o) => { if (typeof o !== 'string' || !o.trim()) fail(q.id, 'empty option'); });
  const idx = q.options.indexOf(q.correctAnswer);
  if (idx < 0) fail(q.id, 'correctAnswer not in options');
  else if (q.optionsHi[idx] !== q.correctAnswerHi) fail(q.id, 'correctAnswerHi mismatch');
  if (/[\u0966-\u096F]/.test(JSON.stringify(q))) fail(q.id, 'Devanagari digits used');
  if (q.passage && !q.passageHi) fail(q.id, 'passage without passageHi');
  if (q.group && !q.passage) fail(q.id, 'set without direction passage');
  for (const fig of q.figures || []) {
    if (fig.title && !isLabel(fig.title)) fail(q.id, 'bad title');
    if (fig.kind === 'line' || fig.kind === 'bar') {
      if (!fig.categories.every(isLabel)) fail(q.id, 'bad category label');
      fig.series.forEach((s) => {
        if (!isLabel(s.name)) fail(q.id, 'bad series name');
        if (s.values.length !== fig.categories.length) fail(q.id, 'series length != categories length');
        if (!s.values.every((v) => typeof v === 'number' && isFinite(v))) fail(q.id, 'non-numeric series value');
      });
    } else if (fig.kind === 'venn') {
      if (![2, 3].includes(fig.sets.length) || !fig.sets.every(isLabel)) fail(q.id, 'venn sets');
      for (const [k, v] of Object.entries(fig.regions)) {
        if (!VENN_KEYS.includes(k)) fail(q.id, 'bad venn key ' + k);
        if (!(typeof v === 'number' || typeof v === 'string')) fail(q.id, 'bad venn value');
      }
    } else if (fig.kind === 'scatter') {
      if (!isLabel(fig.xLabel) || !isLabel(fig.yLabel)) fail(q.id, 'scatter axis labels');
      if (!fig.points.length || !fig.points.every((p) => typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y))) fail(q.id, 'scatter points');
    } else if (fig.kind === 'normal') {
      if (!(typeof fig.mean === 'number' && typeof fig.sd === 'number' && fig.sd > 0)) fail(q.id, 'normal params');
    } else if (fig.kind === 'table') {
      if (!fig.columns.every(isLabel)) fail(q.id, 'table columns');
      fig.rows.forEach((r) => { if (r.length !== fig.columns.length || !r.every(isLabel)) fail(q.id, 'table row width/label'); });
    } else if (fig.kind === 'pie') {
      if (!fig.slices.every((s) => isLabel(s.label) && typeof s.value === 'number')) fail(q.id, 'pie');
    } else fail(q.id, 'unknown figure kind ' + fig.kind);
  }
});
// sets: identical figures/passage, consecutive
const groups = {};
qs.forEach((q, i) => { if (q.group) (groups[q.group] = groups[q.group] || []).push(i); });
for (const [g, idxs] of Object.entries(groups)) {
  if (idxs.length < 2) fail(g, 'set with <2 members');
  if (idxs[idxs.length - 1] - idxs[0] !== idxs.length - 1) fail(g, 'set members not consecutive');
  const ref = qs[idxs[0]];
  for (const i of idxs) {
    const q = qs[i];
    for (const f of ['figures', 'passage', 'passageHi', 'subCategory'])
      if (JSON.stringify(q[f]) !== JSON.stringify(ref[f])) fail(q.id, 'set ' + g + ' differs in ' + f);
  }
}

/* ---------- answer recomputation ---------- */
const num = (s) => parseFloat(String(s).replace(/,/g, ''));
function checkNum(id, value, tol = 0.006) {
  const q = byId[id];
  const matches = q.options.filter((o) => Math.abs(num(o) - value) <= tol);
  if (matches.length !== 1) return fail(id, `computed ${value}, matching options ${JSON.stringify(matches)}`);
  if (matches[0] !== q.correctAnswer) return fail(id, `computed ${value} -> "${matches[0]}" but key "${q.correctAnswer}"`);
  ok(id, `computed ${+value.toFixed(4)} = key "${q.correctAnswer}"`);
}
function checkStr(id, value) {
  const q = byId[id];
  if (!q.options.includes(value)) return fail(id, `computed "${value}" not among options`);
  if (q.correctAnswer !== value) return fail(id, `computed "${value}" but key "${q.correctAnswer}"`);
  ok(id, `computed "${value}" = key`);
}

// Scatter set
{
  const pts = byId.SM_DI_101.figures[0].points;
  checkNum('SM_DI_101', pts.filter((p) => p.y > p.x).length, 0);
  checkNum('SM_DI_102', pts.filter((p) => p.y >= 1.2 * p.x - 1e-9).length, 0);
  const dec = pts.filter((p) => p.y < p.x).map((p) => ({ l: p.label, pct: (p.x - p.y) / p.x, abs: p.x - p.y }));
  const maxPct = dec.reduce((a, b) => (b.pct > a.pct ? b : a));
  const ties = dec.filter((d) => Math.abs(d.pct - maxPct.pct) < 1e-9);
  if (ties.length !== 1) fail('SM_DI_103', 'tie in largest % decline');
  checkStr('SM_DI_103', maxPct.l);
  const maxAbs = dec.reduce((a, b) => (b.abs > a.abs ? b : a));
  console.log('     (largest absolute decline = ' + maxAbs.l + ', trap present: ' + byId.SM_DI_103.options.includes(maxAbs.l) + ')');
  const sx = pts.reduce((s, p) => s + p.x, 0), sy = pts.reduce((s, p) => s + p.y, 0);
  checkNum('SM_DI_104', ((sy - sx) / sx) * 100, 0.01);
  const avgPct = pts.reduce((s, p) => s + ((p.y - p.x) / p.x) * 100, 0) / pts.length;
  console.log(`     (totals ${sx} -> ${sy}; simple avg of % changes = ${avgPct.toFixed(2)}%; wrong base = ${((sy - sx) / sy * 100).toFixed(2)}%)`);
}
// correlation
{
  const p = byId.SM_DI_105.figures[0].points;
  const n = p.length, mx = p.reduce((s, q) => s + q.x, 0) / n, my = p.reduce((s, q) => s + q.y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  p.forEach((q) => { sxy += (q.x - mx) * (q.y - my); sxx += (q.x - mx) ** 2; syy += (q.y - my) ** 2; });
  const r = sxy / Math.sqrt(sxx * syy);
  const label = r <= -0.999 ? 'Perfect negative correlation' : r < -0.7 ? 'Strong negative correlation' : r >= 0.999 ? 'Perfect positive correlation' : r > 0.7 ? 'Strong positive correlation' : 'No correlation';
  console.log('     r =', r.toFixed(4));
  checkStr('SM_DI_105', label);
}
// Normal set (empirical rule CDF at integer z)
{
  const F = { '-3': 0.0015, '-2': 0.025, '-1': 0.16, 0: 0.5, 1: 0.84, 2: 0.975, 3: 0.9985 };
  const fig = byId.SM_DI_106.figures[0];
  if (fig.shadeFrom !== undefined || fig.shadeTo !== undefined) fail('SM_DI_106', 'normal figure is shaded');
  const N = 800;
  const z = (x) => { const v = (x - fig.mean) / fig.sd; if (!Number.isInteger(v)) throw new Error('non-integer z'); return F[v]; };
  const between = (a, b) => N * (z(b) - z(a));
  checkNum('SM_DI_106', between(1100, 1300), 0.01);
  checkNum('SM_DI_107', N * (1 - z(1400)), 0.01);
  checkNum('SM_DI_108', between(1000, 1300), 0.01);
}
// Ogive
{
  const fig = byId.SM_DI_109.figures[0];
  const up = fig.categories.map(Number), cf = fig.series[0].values;
  if (cf.some((v, i) => i && v < cf[i - 1])) fail('SM_DI_109', 'ogive not non-decreasing');
  const N = cf[cf.length - 1];
  checkNum('SM_DI_109', cf[up.indexOf(40)] - cf[up.indexOf(30)], 0);
  const k = cf.findIndex((v) => v >= N / 2);
  const Lb = up[k - 1], h = up[k] - up[k - 1], f = cf[k] - cf[k - 1], c = cf[k - 1];
  checkNum('SM_DI_110', Lb + ((N / 2 - c) / f) * h, 0.01);
}
// Skewness
{
  const mean = 52, median = 48, mode = 3 * median - 2 * mean;
  const nature = mean > median && median > mode ? 'positively skewed' : mean < median && median < mode ? 'negatively skewed' : 'symmetric';
  if (!byId.SM_DI_111.question.includes('mean is 52') || !byId.SM_DI_111.question.includes('median is 48')) fail('SM_DI_111', 'question data changed');
  checkStr('SM_DI_111', `${mode}; ${nature}`);
}
// Venn set: solve unknowns from regions + note totals
{
  const r = byId.SM_DI_112.figures[0].regions;
  const TOTAL = 200, FIRST_AID = 73;
  if (!/Total staff = 200/.test(byId.SM_DI_112.figures[0].note.en) || !/= 73/.test(byId.SM_DI_112.figures[0].note.en)) fail('SM_DI_112', 'note totals changed');
  // brute force A-only and none
  const sols = [];
  for (let a = 0; a <= TOTAL; a++) for (let none = 0; none <= TOTAL; none++) {
    const R = { ...r, A: a, none };
    const sum = VENN_KEYS.reduce((s, k) => s + R[k], 0);
    if (sum === TOTAL && R.A + R.AB + R.AC + R.ABC === FIRST_AID) sols.push(R);
  }
  if (sols.length !== 1) fail('SM_DI_112', 'venn solution not unique: ' + sols.length);
  const R = sols[0];
  console.log('     venn solution: A-only =', R.A, ', none =', R.none);
  checkNum('SM_DI_112', R.A + R.B + R.C, 0);
  checkNum('SM_DI_113', R.AB + R.AC + R.BC, 0);
  checkNum('SM_DI_114', R.none, 0);
}
// 2-set
{
  const total = 250, m = 140, u = 95, both = 30;
  checkNum('SM_DI_115', total - (m + u - both), 0);
}
// 3-set with "none" given: brute force ABC
{
  const T = 300, a = 120, b = 100, c = 90, ab = 40, bc = 30, ac = 35, none = 80;
  const sols = [];
  for (let x = 0; x <= 90; x++) {
    const reg = [a - ab - ac + x, b - ab - bc + x, c - ac - bc + x, ab - x, bc - x, ac - x, x];
    if (reg.some((v) => v < 0)) continue;
    if (reg.reduce((s, v) => s + v, 0) + none === T) sols.push(x);
  }
  if (sols.length !== 1) fail('SM_DI_116', 'not unique: ' + sols);
  checkNum('SM_DI_116', sols[0], 0);
}
// Data sufficiency: enumerate domains
{
  const DSO = ['Statement I alone is sufficient', 'Statement II alone is sufficient', 'Either statement alone is sufficient', 'Both statements together are needed'];
  qs.filter((q) => q.subCategory === 'Data Sufficiency').forEach((q) => {
    if (JSON.stringify(q.options) !== JSON.stringify(DSO)) fail(q.id, 'DS options differ');
    if (!/\nI\. /.test(q.question) || !/\nII\. /.test(q.question)) fail(q.id, 'statements not on separate lines');
  });
  const eq = (a, b) => Math.abs(a - b) < 1e-9;
  const verdict = (id, domain, I, II, target) => {
    const vals = (pred) => [...new Set(domain.filter(pred).map((d) => +target(d).toFixed(6)))];
    const vI = vals(I), vII = vals(II), vB = vals((d) => I(d) && II(d));
    const sI = vI.length === 1, sII = vII.length === 1, sB = vB.length === 1;
    const v = sI && sII ? DSO[2] : sI ? DSO[0] : sII ? DSO[1] : sB ? DSO[3] : 'NOT SUFFICIENT';
    console.log(`     ${id}: I->${vI.length > 5 ? vI.length + ' values' : JSON.stringify(vI)}, II->${vII.length > 5 ? vII.length + ' values' : JSON.stringify(vII)}, both->${JSON.stringify(vB)}`);
    checkStr(id, v);
  };
  const range = (a, b, step = 1) => { const r = []; for (let x = a; x <= b + 1e-9; x += step) r.push(+x.toFixed(6)); return r; };
  // 117 speed in km/h
  verdict('SM_DI_117', range(1, 300, 0.5), (s) => eq(360 / s, 4), (s) => eq(250 / ((s * 5) / 18), 10), (s) => s);
  // 118 revenue pairs
  const d118 = []; for (let a = 1; a <= 1000; a++) for (let b = 1; b <= 1000; b += 1) d118.push([a, b]);
  verdict('SM_DI_118', d118, ([a, b]) => 5 * a === 4 * b, ([, b]) => b === 500, ([a, b]) => ((b - a) / a) * 100);
  // 119 week: monday m (highest) and total T
  const d119 = []; for (let m = 0; m <= 1000; m += 5) for (let T = m; T <= 7 * m; T += 5) d119.push([m, T]);
  verdict('SM_DI_119', d119, ([m]) => m === 420, ([, T]) => T === 2520, ([, T]) => T / 7);
  // 120 length L (m), speed v (m/s)
  const d120 = []; for (let L = 50; L <= 1500; L += 5) for (let v = 5; v <= 60; v += 0.5) d120.push([L, v]);
  verdict('SM_DI_120', d120, ([L, v]) => eq(L / v, 15), ([L, v]) => eq((L + 300) / v, 25), ([L]) => L);
  // 121 coaches
  verdict('SM_DI_121', range(1, 30), (n) => (n - 20) ** 2 === 16, (n) => n > 20, (n) => n);
}
// Data arrangement caselet: brute force all 9 cells
{
  const sols = [];
  // cells: P=[p1,p2,p3], Q=[q1,q2,q3], R=[r1,r2,r3] (WAP-7, WAG-9, WDG-4)
  for (let p1 = 0; p1 <= 210; p1++) for (let q1 = 0; q1 <= 210; q1++) {
    if (p1 !== 24 || p1 !== q1 + 6) continue; // P has 24 WAP-7, 6 more than Q's
    for (let r1 = 0; r1 <= 210; r1++) {
      if (p1 + q1 + r1 !== 70) continue;
      for (let q2 = 0; q2 <= 210; q2++) {
        if (q2 !== 2 * q1) continue;
        for (let q3 = 0; q3 <= 210; q3++) for (let r3 = 0; r3 <= 210; r3++) {
          if (r3 !== 12) continue;
          for (let r2 = 0; r2 <= 210; r2++) for (let p2 = 0; p2 <= 210; p2++) {
            if (p2 !== r2 + 14) continue;
            for (let p3 = 0; p3 <= 210; p3++) {
              const P = p1 + p2 + p3, Q = q1 + q2 + q3, R = r1 + r2 + r3;
              if (P + Q + R === 210 && Q === 80 && Q === P + 10) sols.push({ p: [p1, p2, p3], q: [q1, q2, q3], r: [r1, r2, r3] });
            }
          }
        }
      }
    }
  }
  if (sols.length !== 1) fail('SM_DI_122', 'arrangement not unique: ' + sols.length);
  const S = sols[0];
  console.log('     arrangement unique solution:', JSON.stringify(S));
  checkNum('SM_DI_122', S.p[2] + S.q[2] + S.r[2], 0);
  const shares = { P: S.p[1] / S.p.reduce((a, b) => a + b), Q: S.q[1] / S.q.reduce((a, b) => a + b), R: S.r[1] / S.r.reduce((a, b) => a + b) };
  const best = Object.entries(shares).sort((a, b) => b[1] - a[1]);
  if (Math.abs(best[0][1] - best[1][1]) < 1e-9) fail('SM_DI_123', 'tie');
  checkStr('SM_DI_123', best[0][0]);
  const g = (a, b) => (b ? g(b, a % b) : a);
  const a = S.r[0], b = S.q[2], d = g(a, b);
  checkStr('SM_DI_124', `${a / d} : ${b / d}`);
}
// Missing-value table: brute force 4 unknowns
{
  const rows = byId.SM_DI_125.figures[0].rows;
  const grid = rows.map((r) => r.slice(1).map((c) => (typeof c === 'string' ? c : c.en)));
  const unknown = [];
  grid.forEach((r, i) => r.forEach((c, j) => { if (c === '?') unknown.push([i, j]); }));
  const sols = [];
  // unknowns: C1 night, C2 morning, C3 afternoon, C3 night; brute force 0..400 each,
  // pruning a branch as soon as a row/column with no remaining unknown fails its total.
  const G = grid.map((r) => r.map((c) => (c === '?' ? NaN : Number(c))));
  const rowOk = (i) => G[i][0] + G[i][1] + G[i][2] === G[i][3];
  const colOk = (j) => G[0][j] + G[1][j] + G[2][j] === G[3][j];
  for (let a = 0; a <= 400; a++) { G[0][2] = a; if (!rowOk(0)) continue;
    for (let b = 0; b <= 400; b++) { G[1][0] = b; if (!rowOk(1) || !colOk(0)) continue;
      for (let c = 0; c <= 400; c++) { G[2][1] = c; if (!colOk(1)) continue;
        for (let d = 0; d <= 400; d++) { G[2][2] = d;
          if ([0, 1, 2, 3].every(rowOk) && [0, 1, 2, 3].every(colOk)) sols.push(G.map((r) => r.slice()));
        } } } }
  if (sols.length !== 1) fail('SM_DI_125', 'table solution not unique: ' + sols.length);
  console.log('     table unique solution:', JSON.stringify(sols[0]));
  checkNum('SM_DI_125', sols[0][2][2], 0);
}
// Drawing inferences
{
  const rows = byId.SM_DI_126.figures[0].rows.map((r) => ({ z: r[0], n: +r[1], p24: +r[2], p25: +r[3] }));
  const IO = ['Only I', 'Only II', 'Both I and II', 'Neither I nor II'];
  const pick = (I, II) => (I && II ? IO[2] : I ? IO[0] : II ? IO[1] : IO[3]);
  const imp = rows.map((r) => ({ z: r.z, d: r.p25 - r.p24 }));
  const maxImp = imp.reduce((a, b) => (b.d > a.d ? b : a));
  const s126I = maxImp.z === 'M' && imp.filter((x) => x.d === maxImp.d).length === 1;
  const s126II = false; // causal claim; no 2024 train count in data -> cannot be inferred
  checkStr('SM_DI_126', pick(s126I, s126II));
  const ont = rows.map((r) => ({ z: r.z, v: (r.n * r.p25) / 100 }));
  const tot = ont.reduce((s, r) => s + r.v, 0);
  const maxOn = ont.reduce((a, b) => (b.v > a.v ? b : a));
  console.log('     on-time 2025:', JSON.stringify(ont), 'total', tot);
  checkStr('SM_DI_127', pick(maxOn.z === 'N', tot > 2400));
  const overall = (tot / rows.reduce((s, r) => s + r.n, 0)) * 100;
  const simple = rows.reduce((s, r) => s + r.p25, 0) / 4;
  console.log(`     weighted ${overall.toFixed(3)}% vs simple ${simple}%`);
  const N = ont.find((r) => r.z === 'N').v, M = ont.find((r) => r.z === 'M').v;
  checkStr('SM_DI_128', pick(Math.abs(overall - 86.25) < 0.005, N > 2 * M));
}
// Textual
{
  const total = 80, coal = 0.4 * total, rem = total - coal, iron = rem / 4, cement = 16, food = rem - iron - cement;
  checkNum('SM_DI_129', (food / total) * 100, 0.01);
  const coal26 = coal * 1.5;
  checkNum('SM_DI_130', (coal26 / (coal26 + rem)) * 100, 0.01);
}

/* ---------- summary ---------- */
const cnt = {}, grp = {}, pos = [0, 0, 0, 0];
qs.forEach((q) => {
  cnt[q.subCategory] = (cnt[q.subCategory] || 0) + 1;
  if (q.group) grp[q.group] = (grp[q.group] || 0) + 1;
  pos[q.options.indexOf(q.correctAnswer)]++;
});
console.log('\nper subCategory:', JSON.stringify(cnt));
console.log('per group:', JSON.stringify(grp));
console.log('correct-position spread (A,B,C,D):', pos.join(', '));
console.log(errors ? `\n${errors} ERROR(S)` : '\nALL CHECKS PASSED');
process.exit(errors ? 1 : 0);
