// Integrity check for the Station Master CEN 08/2026 bank (src/data/sm2026/*.json):
// ids unique (also vs questions.json), every topic in src/data/sm2026Syllabus.ts, bilingual fields,
// 4 options with the key among them, sets kept consecutive, chart data well-formed.
//   node scripts/check_sm2026.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = process.argv[2] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const syl = fs.readFileSync(`${root}/src/data/sm2026Syllabus.ts`, 'utf8');
const sections = {};
for (const m of syl.matchAll(/category: '([^']+)',[\s\S]*?groups: \[([\s\S]*?)\n    \],/g)) {
  sections[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]).filter((t) => !/[ऀ-ॿ]/.test(t));
}
const base = JSON.parse(fs.readFileSync(`${root}/src/data/questions.json`, 'utf8'));
const ids = new Set(base.map((q) => q.id));
const problems = [];
const count = {};
let total = 0;
for (const f of fs.readdirSync(`${root}/src/data/sm2026`).filter((f) => f.endsWith('.json'))) {
  const qs = JSON.parse(fs.readFileSync(`${root}/src/data/sm2026/${f}`, 'utf8'));
  let lastGroup = null;
  const closed = new Set();
  for (const q of qs) {
    total++;
    const p = (m) => problems.push(`${f} ${q.id}: ${m}`);
    if (ids.has(q.id)) p('duplicate id');
    ids.add(q.id);
    const topics = sections[q.category];
    if (!topics) p(`category not an SM section: ${q.category}`);
    else if (!topics.includes(q.subCategory)) p(`subCategory not in syllabus: ${q.subCategory}`);
    if (JSON.stringify(q.examTag) !== '["Station Master"]') p('examTag');
    if (q.type !== 'mcq' || q.options.length !== 4 || new Set(q.options).size !== 4) p('options');
    if (!q.options.includes(q.correctAnswer)) p('correctAnswer not in options');
    if (!q.questionHi || !q.explanationHi || !Array.isArray(q.optionsHi) || q.optionsHi.length !== 4) p('Hindi fields');
    else if (q.optionsHi[q.options.indexOf(q.correctAnswer)] !== q.correctAnswerHi) p('correctAnswerHi mismatch');
    if (!q.explanation) p('explanation');
    if (q.group) {
      if (closed.has(q.group)) p('group not consecutive');
      if (lastGroup && lastGroup !== q.group) closed.add(lastGroup);
      lastGroup = q.group;
    } else if (lastGroup) {
      closed.add(lastGroup);
      lastGroup = null;
    }
    for (const fg of q.figures ?? []) {
      if (fg.kind === 'bar' || fg.kind === 'line') for (const s of fg.series) if (s.values.length !== fg.categories.length) p('series length');
      if (fg.kind === 'table') for (const r of fg.rows) if (r.length !== fg.columns.length) p('row length');
      if (fg.kind === 'venn') for (const k of Object.keys(fg.regions)) if (!['A','B','C','AB','AC','BC','ABC','none'].includes(k)) p('venn key ' + k);
      if (!['table','bar','line','pie','scatter','normal','venn'].includes(fg.kind)) p('figure kind ' + fg.kind);
    }
    count[q.category] ??= {};
    count[q.category][q.subCategory] = (count[q.category][q.subCategory] ?? 0) + 1;
  }
}
console.log(JSON.stringify(count, null, 1));
console.log({ total, problems: problems.length });
for (const p of problems) console.log('  ' + p);
if (problems.length) process.exit(1);
