// Verifies src/data/sm2026/basic_science_maths.json (structure + recomputed answers).
const fs = require('fs');
const file = process.argv[2] || require('path').join(__dirname, '../../src/data/sm2026/basic_science_maths.json');
const errors = [];
const err = (id, m) => errors.push(`${id}: ${m}`);

let data;
try {
  data = JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log('valid JSON: yes');
} catch (e) {
  console.log('valid JSON: NO -', e.message);
  process.exit(1);
}
if (!Array.isArray(data)) { console.log('root is not an array'); process.exit(1); }

const ALLOWED = [
  'Units & Measurements', 'Mass, Weight & Density', 'Work, Power & Energy', 'Kinetic Energy',
  'Friction', 'Speed, Velocity & Relative Velocity', 'Heat & Temperature', 'Basic Electricity',
  'Levers & Simple Machines', 'Arithmetic Progression', 'Probability & Statistics', 'Profit, Loss & Discounts',
];
const STR_FIELDS = ['id', 'type', 'category', 'subCategory', 'question', 'questionHi', 'correctAnswer',
  'correctAnswerHi', 'explanation', 'explanationHi'];

const ids = new Set();
const perSub = {};
const posCount = [0, 0, 0, 0];
data.forEach((q, i) => {
  const id = q.id || `#${i}`;
  for (const f of STR_FIELDS) if (typeof q[f] !== 'string' || !q[f].trim()) err(id, `missing/empty ${f}`);
  if (q.id !== 'SM_BSM_' + String(i + 1).padStart(3, '0')) err(id, 'id not sequential');
  if (ids.has(q.id)) err(id, 'duplicate id'); ids.add(q.id);
  if (q.type !== 'mcq') err(id, 'type != mcq');
  if (q.category !== 'Basic Science & Mathematics') err(id, 'bad category');
  if (!ALLOWED.includes(q.subCategory)) err(id, 'subCategory not allowed: ' + q.subCategory);
  if (!Array.isArray(q.examTag) || q.examTag.length !== 1 || q.examTag[0] !== 'Station Master') err(id, 'bad examTag');
  if (!Array.isArray(q.options) || q.options.length !== 4) err(id, 'options != 4');
  if (!Array.isArray(q.optionsHi) || q.optionsHi.length !== 4) err(id, 'optionsHi != 4');
  if (new Set(q.options).size !== 4) err(id, 'options not distinct');
  if (new Set(q.optionsHi).size !== 4) err(id, 'optionsHi not distinct');
  [...(q.options || []), ...(q.optionsHi || [])].forEach((o) => { if (typeof o !== 'string' || !o.trim()) err(id, 'empty option'); });
  const k = q.options.indexOf(q.correctAnswer);
  if (k < 0) err(id, 'correctAnswer not in options');
  else {
    posCount[k]++;
    if (q.correctAnswerHi !== q.optionsHi[k]) err(id, 'correctAnswerHi does not match optionsHi[idx]');
  }
  if (!/[ऀ-ॿ]/.test(q.questionHi) || !/[ऀ-ॿ]/.test(q.explanationHi)) err(id, 'Hindi text lacks Devanagari');
  perSub[q.subCategory] = (perSub[q.subCategory] || 0) + 1;
});

// ---------- recompute numerical answers ----------
const num = (s) => parseFloat(String(s).replace(/[₹,]/g, '').replace(/^[^0-9.-]+/, ''));
const nums = (s) => (String(s).replace(/,(?=\d{3})/g, '').match(/-?\d+(\.\d+)?/g) || []).map(Number);
const close = (a, b, tol = 0.006) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const frac = (s) => { const [a, b] = s.split('/').map(Number); return a / b; };
const kmh = (v) => (v * 5) / 18;

const byId = Object.fromEntries(data.map((q) => [q.id, q]));
const checks = {
  // [expected value, how to read keyed option]
  SM_BSM_002: () => [1000 * 3600, (s) => { const m = s.match(/([\d.]+) × 10([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/); if (!m) return num(s); const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return +m[1] * 10 ** [...m[2]].map((c) => sup.indexOf(c)).join(''); }],
  SM_BSM_003: () => [(540 / 1000) / (200e-6), num],
  SM_BSM_004: () => [[60, 60 * (10 / 6)], (s) => nums(s)],
  SM_BSM_005: () => [500 * 20 * Math.cos((60 * Math.PI) / 180), num],
  SM_BSM_006: () => [(200 * 10 * 15) / 20, (s) => num(s) * (s.includes('kW') ? 1000 : 1)],
  SM_BSM_008: () => [0.5 * 400 * kmh(18) ** 2, num],
  SM_BSM_009: () => [(1.2 ** 2 - 1) * 100, num],
  SM_BSM_011: () => [0.3 * 50 * 10, num],
  SM_BSM_012: () => [(150 + 100) / kmh(54 + 36), num],
  SM_BSM_013: () => [0, num], // displacement 0 for a full round
  SM_BSM_014: () => [300 / kmh(60 - 42), num],
  SM_BSM_015: () => [(2 * 4200 * (70 - 20)) / 1000, num],
  SM_BSM_016: () => [(9 / 5) * 50 + 32, num],
  SM_BSM_018: () => [12 / 0.5, num],
  SM_BSM_019: () => [1 / (1 / 2 + 1 / 3 + 1 / 6), num],
  SM_BSM_020: () => [[1100 / 220, 220 ** 2 / 1100], (s) => nums(s)],
  SM_BSM_021: () => [(1800 * 0.2) / 1.2, num],
  SM_BSM_023: () => [7 + (25 - 1) * 4, num],
  SM_BSM_024: () => [(20 / 2) * (2 * 3 + 19 * 5), num],
  SM_BSM_025: () => { let c = 0; for (let n = 10; n <= 99; n++) if (n % 7 === 0) c++; return [c, num]; },
  SM_BSM_026: () => { let f = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === 8) f++; return [f / 36, frac]; },
  SM_BSM_027: () => { const C2 = (n) => (n * (n - 1)) / 2; return [C2(5) / C2(12), frac]; },
  SM_BSM_028: () => {
    const d = [4, 7, 3, 7, 5, 9, 7]; const s = [...d].sort((a, b) => a - b);
    const mean = d.reduce((a, b) => a + b) / d.length; const median = s[3];
    const freq = {}; d.forEach((x) => (freq[x] = (freq[x] || 0) + 1));
    const mode = +Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0];
    return [[mean, median, mode], (x) => nums(x)];
  },
  SM_BSM_029: () => {
    const d = [62, 75, 58, 90, 81, 70]; const s = [...d].sort((a, b) => a - b);
    return [[s[5] - s[0], (s[2] + s[3]) / 2], (x) => nums(x)];
  },
  SM_BSM_030: () => [100 - 100 * 0.8 * 0.9, num],
  SM_BSM_031: () => [100 * 1.4 * 0.85 - 100, num],
  SM_BSM_032: () => [1530 / (0.9 * 0.85), num],
  // ----- batch 2 -----
  SM_BSM_034: () => [kmh(160), num],
  SM_BSM_037: () => [850 * (5000 / 1000), num],
  SM_BSM_038: () => [(15.6 / 0.002) / 1000, num],
  SM_BSM_039: () => [2 * 10 * 9, num],
  SM_BSM_040: () => [(600e3 / 60), (s) => num(s) * (s.includes('MW') ? 1e6 : s.includes('kW') ? 1e3 : 1)],
  SM_BSM_042: () => [0.5 * 20000 * 10 ** 2, (s) => num(s) * (s.includes('MJ') ? 1e6 : s.includes('kJ') ? 1e3 : 1)],
  SM_BSM_044: () => [Math.min(60, 0.5 * 20 * 10), num], // static friction = applied push while below limiting
  SM_BSM_045: () => [(60 + 60) / (60 / 30 + 60 / 60), num],
  SM_BSM_046: () => [20 + 1.5, num],
  SM_BSM_047: () => [(55 + 273) - (20 + 273), num],
  SM_BSM_049: () => [24 / (4 + 8), num],
  SM_BSM_052: () => [(1200 * 1.5) / 6, num],
};

// science subCategories must each have >= 4 questions
const SCIENCE = ALLOWED.slice(0, 9);
for (const s of SCIENCE) if ((perSub[s] || 0) < 4) err(s, `only ${perSub[s] || 0} questions (need >= 4)`);
const conceptual = data.filter((q) => !checks[q.id]).map((q) => q.id);

const numericLog = [];
for (const [id, fn] of Object.entries(checks)) {
  const q = byId[id];
  if (!q) { err(id, 'numeric check: id missing'); continue; }
  const [exp, read] = fn();
  const evalOpt = (o) => read(o);
  const match = (v) => Array.isArray(exp) ? Array.isArray(v) && v.length === exp.length && v.every((x, i) => close(x, exp[i])) : close(v, exp);
  const keyed = evalOpt(q.correctAnswer);
  const ok = match(keyed);
  const others = q.options.filter((o) => o !== q.correctAnswer && match(evalOpt(o)));
  if (!ok) err(id, `numeric mismatch: expected ${JSON.stringify(exp)}, keyed "${q.correctAnswer}" -> ${JSON.stringify(keyed)}`);
  if (others.length) err(id, `another option also matches: ${others.join(' | ')}`);
  numericLog.push(`${id} expected=${JSON.stringify(Array.isArray(exp) ? exp.map((x) => +x.toFixed(4)) : +exp.toFixed(4))} keyed="${q.correctAnswer}" ${ok && !others.length ? 'OK' : 'FAIL'}`);
}

console.log('questions:', data.length);
console.log('per subCategory:', JSON.stringify(perSub, null, 1));
console.log('correct-option positions 1..4:', posCount.join(', '));
console.log('numeric checks (' + numericLog.length + '):\n  ' + numericLog.join('\n  '));
console.log('conceptual (no numeric recompute, ' + conceptual.length + '): ' + conceptual.join(', '));
if (errors.length) { console.log('ERRORS (' + errors.length + '):\n  ' + errors.join('\n  ')); process.exit(1); }
console.log('ALL CHECKS PASSED');
