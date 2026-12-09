import {
  SM2026_DURATION_MINUTES,
  SM2026_RC_IN_SECTION,
  SM2026_SCIENCE_IN_SECTION,
  SM2026_SECTIONS,
  isSmCategory,
  smSectionOfTopic,
  type SmSectionName,
} from '../data/sm2026Syllabus';
import type { Question, TestConfig } from '../types/exam';
import { loadPyqQuestions, type PyqIndex, type PyqMeta } from './pyq';

/**
 * Station Master CEN 08/2026 mock: 100 Qs in the four official sections, 120 min, −1/3.
 *
 * Only syllabus questions go in: the hand-checked Station Master questions (src/data/sm2026/) and
 * previous-year questions that carry a strict CEN 08/2026 topic tag (scripts/tag_pyq_2026.mjs).
 * Each section is filled topic by topic (round robin) so the whole syllabus is covered, and
 * question sets that share a chart or passage stay together.
 */
export const SM2026_DURATION_SECONDS = SM2026_DURATION_MINUTES * 60;

export interface SmCandidate {
  id: string;
  section: SmSectionName;
  topic: string;
  /** shared chart / passage: picked as one unit */
  group?: string;
  local: boolean;
}

export interface SmSectionReport {
  name: string;
  want: number;
  got: number;
}

const SCIENCE_TOPICS = new Set(
  SM2026_SECTIONS[0].groups.find((g) => g.label.startsWith('Basic Science'))?.topics ?? [],
);
const RC_TOPIC = 'English Reading Comprehension';

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Local Station Master questions as candidates. */
export function localSmCandidates(questions: Question[]): SmCandidate[] {
  return questions
    .filter((q) => isSmCategory(q.category))
    .map((q) => ({
      id: q.id,
      section: q.category as SmSectionName,
      topic: q.subCategory,
      ...(q.group ? { group: q.group } : {}),
      local: true,
    }));
}

/** Previous-year questions with a CEN 08/2026 topic as candidates. */
export function pyqSmCandidates(pool: PyqMeta[]): SmCandidate[] {
  const out: SmCandidate[] = [];
  for (const m of pool) {
    const section = smSectionOfTopic(m.smTopic);
    if (section && m.smTopic) out.push({ id: m.id, section, topic: m.smTopic, local: false });
  }
  return out;
}

type Unit = SmCandidate[];

/** Units of one topic in pick order: fresh before seen, hand-checked before PYQ, resting last. */
function orderUnits(units: Unit[], seen: Set<string>, recent: ReadonlySet<string>, unseenFirst: boolean): Unit[] {
  const rank = (u: Unit) => {
    const resting = u.some((c) => recent.has(c.id));
    const wasSeen = unseenFirst && u.some((c) => seen.has(c.id));
    return (resting ? 4 : 0) + (wasSeen ? 2 : 0) + (u[0].local ? 0 : 1);
  };
  return shuffle(units)
    .map((u) => ({ u, r: rank(u) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.u);
}

function toUnits(cands: SmCandidate[]): Unit[] {
  const groups = new Map<string, Unit>();
  const units: Unit[] = [];
  for (const c of cands) {
    if (!c.group) {
      units.push([c]);
      continue;
    }
    let g = groups.get(c.group);
    if (!g) {
      g = [];
      groups.set(c.group, g);
      units.push(g);
    }
    g.push(c);
  }
  return units;
}

/** Fill `want` questions from the given topics, one unit per topic per round. */
function fillQuota(
  cands: SmCandidate[],
  topics: string[],
  want: number,
  used: Set<string>,
  seen: Set<string>,
  recent: ReadonlySet<string>,
  unseenFirst: boolean,
): Unit[] {
  const queues = new Map<string, Unit[]>();
  for (const t of topics) {
    const units = toUnits(cands.filter((c) => c.topic === t && !used.has(c.id)));
    if (units.length) queues.set(t, orderUnits(units, seen, recent, unseenFirst));
  }
  const picked: Unit[] = [];
  let got = 0;
  let progress = true;
  while (got < want && progress) {
    progress = false;
    for (const t of shuffle(Array.from(queues.keys()))) {
      const q = queues.get(t)!;
      const i = q.findIndex((u) => u.length <= want - got);
      if (i < 0) continue;
      const [unit] = q.splice(i, 1);
      unit.forEach((c) => used.add(c.id));
      picked.push(unit);
      got += unit.length;
      progress = true;
      if (got >= want) break;
    }
  }
  return picked;
}

export function pickSm2026(
  cands: SmCandidate[],
  seenIds: Iterable<string>,
  unseenFirst: boolean,
  recent: ReadonlySet<string> = new Set(),
): { ids: string[]; sections: SmSectionReport[] } {
  const seen = new Set(seenIds);
  const used = new Set<string>();
  const ids: string[] = [];
  const sections = SM2026_SECTIONS.map((sec) => {
    const inSec = cands.filter((c) => c.section === sec.category);
    const topics = sec.groups.flatMap((g) => g.topics);
    let quotas: Array<{ topics: string[]; want: number }>;
    if (sec.category === 'Basic Science & Mathematics') {
      const science = topics.filter((t) => SCIENCE_TOPICS.has(t));
      quotas = [
        { topics: science, want: SM2026_SCIENCE_IN_SECTION },
        { topics: topics.filter((t) => !SCIENCE_TOPICS.has(t)), want: sec.questions - SM2026_SCIENCE_IN_SECTION },
      ];
    } else if (sec.category === 'Logical Capability') {
      quotas = [
        { topics: [RC_TOPIC], want: SM2026_RC_IN_SECTION },
        { topics: topics.filter((t) => t !== RC_TOPIC), want: sec.questions - SM2026_RC_IN_SECTION },
      ];
    } else {
      quotas = [{ topics, want: sec.questions }];
    }
    const units = quotas.flatMap((q) => fillQuota(inSec, q.topics, q.want, used, seen, recent, unseenFirst));
    // top up from any topic of the section if a quota ran short (e.g. no fresh RC passage left)
    let got = units.reduce((s, u) => s + u.length, 0);
    if (got < sec.questions) {
      const more = fillQuota(inSec, topics, sec.questions - got, used, seen, recent, unseenFirst);
      units.push(...more);
      got += more.reduce((s, u) => s + u.length, 0);
    }
    // paper order: syllabus topic order, sets kept together
    const order = new Map(topics.map((t, i) => [t, i]));
    units.sort((a, b) => (order.get(a[0].topic) ?? 99) - (order.get(b[0].topic) ?? 99));
    units.forEach((u) => ids.push(...u.map((c) => c.id)));
    return { name: sec.category, want: sec.questions, got };
  });
  return { ids, sections };
}

/**
 * A previous-year question shown the Station Master way: under its CEN 08/2026 section and topic instead
 * of the NTPC section it was asked in. Hand-checked questions already are in that form. Null when the
 * question carries no Station Master topic.
 */
export function asSmQuestion(q: Question): Question | null {
  if (isSmCategory(q.category)) return q;
  const topic = q.source?.smTopic2026;
  const section = smSectionOfTopic(topic);
  return section && topic ? { ...q, category: section, subCategory: topic, examTag: ['Station Master'] } : null;
}

/**
 * Question objects for a Station Master mock, in `ids` order. PYQs are shown under their CEN 08/2026
 * section and topic instead of the NTPC section they were asked in.
 */
export async function loadSm2026Questions(
  index: PyqIndex | null,
  ids: string[],
  local: Map<string, Question>,
  onProgress?: (loaded: number, total: number) => void,
): Promise<Question[]> {
  const pyqIds = ids.filter((id) => !local.has(id));
  const pyq = index && pyqIds.length ? await loadPyqQuestions(index, pyqIds, onProgress) : [];
  const byId = new Map<string, Question>();
  for (const q of pyq) {
    const sm = asSmQuestion(q);
    if (sm) byId.set(q.id, sm);
  }
  return ids
    .map((id) => local.get(id) ?? byId.get(id))
    .filter((q): q is Question => Boolean(q));
}

export function sm2026TestConfig(title: string, questionIds: string[], practice = false): TestConfig {
  return {
    id: `test_${Date.now()}`,
    title,
    mode: practice ? 'practice' : 'sm2026_mock',
    durationSeconds: practice ? 0 : SM2026_DURATION_SECONDS,
    negativeMarking: practice ? 0 : 1 / 3,
    marksPerQuestion: 1,
    instantFeedback: practice,
    questionIds,
  };
}
