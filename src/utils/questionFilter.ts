import type { ExamCategory, TestConfig } from '../types/exam';
import type { AttemptLog } from './attempts';
import {
  CURRENT_PATTERN_FROM,
  isOutdated,
  ordered,
  PYQ_CATEGORIES,
  recentYears,
  shuffle,
  smSectionOfMeta,
  startMinutes,
  type PyqIndex,
  type PyqMeta,
} from './pyq';
import { pickSm2026, pyqSmCandidates, SM2026_DURATION_SECONDS } from './sm2026Mock';
import { SM2026_CATEGORIES, SM2026_SECTIONS } from '../data/sm2026Syllabus';

/**
 * One filter model for the whole PYQ bank, used by the All Questions page and the Custom Test
 * builder. Exam-shift filters (year, shift, stage, level, recruitment) are checked together on each
 * shift a question was asked in, so "2026 + CBT-1" means "asked in a 2026 CBT-1 shift".
 */

export const UNTAGGED = '__untagged';

export type YearMatch = 'any' | 'every' | 'first';
export type CurrentAffairs = 'any' | 'only' | 'hideOutdated' | 'hideAll';
export type ImageFilter = 'any' | 'with' | 'without';
export type MyStatus = 'any' | 'unseen' | 'seen' | 'wrong' | 'everWrong' | 'correct' | 'skipped' | 'recent';

/** Which exam's questions: the NTPC previous-year bank, or the Station Master CEN 08/2026 syllabus pool. */
export type ExamScope = 'ntpc' | 'sm';

export interface QFilter {
  /** 'sm' = Station Master 2026: sections/topics below are the SM ones (see src/data/sm2026Syllabus.ts) */
  exam: ExamScope;
  years: number[]; // empty = all years
  yearMatch: YearMatch;
  sittings: number[]; // specific exam shifts (index into PyqIndex.sittings); empty = all
  stage: 'any' | 'CBT-1' | 'CBT-2';
  level: 'any' | 'Graduate' | 'Undergraduate';
  cens: string[]; // recruitment notices; empty = all
  categories: ExamCategory[];
  topics: string[]; // 2026 syllabus sub-topics (UNTAGGED = no topic matched)
  /** Language the question was printed in (the display language is a separate setting). */
  paperLang: 'any' | 'en' | 'hi';
  /** 0 = all, -1 = asked only once, n >= 2 = asked in n or more shifts */
  repeat: number;
  currentAffairs: CurrentAffairs;
  images: ImageFilter;
  cleanText: boolean; // skip questions read by OCR
  withExplanation: boolean;
  status: MyStatus;
  bookmarkedOnly: boolean;
  /** Hide questions attempted in the last 6 days. */
  hideRecent: boolean;
}

export const DEFAULT_QFILTER: QFilter = {
  exam: 'ntpc',
  years: [],
  yearMatch: 'any',
  sittings: [],
  stage: 'any',
  level: 'any',
  cens: [],
  categories: [],
  topics: [],
  paperLang: 'any',
  repeat: 0,
  currentAffairs: 'any',
  images: 'any',
  cleanText: false,
  withExplanation: false,
  status: 'any',
  bookmarkedOnly: false,
  hideRecent: false,
};

/** What the filter needs to know about the user (all from localStorage). */
export interface UserCtx {
  seen: Set<string>;
  bookmarks: Set<string>;
  log: AttemptLog;
  /** attempted in the last 6 days → time it becomes available again */
  recent: Map<string, number>;
}

export const SHORT_CAT: Record<string, string> = {
  'General Awareness': 'GA',
  Mathematics: 'Maths',
  'General Intelligence & Reasoning': 'Reasoning',
  // Station Master CEN 08/2026 sections
  'Basic Science & Mathematics': 'Science & Maths',
  'Data Analysis & Interpretation': 'Data Analysis',
  'Logical Capability': 'Logical',
  'Mental Reasoning': 'Mental Reasoning',
};

// ------------------------------------------------------------------ sanitising stored filters
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

const numList = (v: unknown): number[] =>
  Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : [];

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/** Rebuild a filter from untrusted JSON (localStorage), keeping only valid values. */
export function sanitizeFilter(raw: unknown): QFilter {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_QFILTER };
  const r = raw as Record<string, unknown>;
  const exam = oneOf(r.exam, ['ntpc', 'sm'] as const, 'ntpc');
  return {
    exam,
    years: numList(r.years),
    yearMatch: oneOf(r.yearMatch, ['any', 'every', 'first'] as const, 'any'),
    sittings: numList(r.sittings),
    stage: oneOf(r.stage, ['any', 'CBT-1', 'CBT-2'] as const, 'any'),
    level: oneOf(r.level, ['any', 'Graduate', 'Undergraduate'] as const, 'any'),
    cens: strList(r.cens),
    categories: strList(r.categories).filter((c): c is ExamCategory =>
      ((exam === 'sm' ? SM2026_CATEGORIES : PYQ_CATEGORIES) as string[]).includes(c),
    ),
    topics: strList(r.topics),
    // (the old `lang` key is ignored on purpose: it used to follow the display language and hid half the bank)
    paperLang: oneOf(r.paperLang, ['any', 'en', 'hi'] as const, 'any'),
    repeat: typeof r.repeat === 'number' && [0, -1, 2, 3, 4].includes(r.repeat) ? r.repeat : 0,
    currentAffairs: oneOf(r.currentAffairs, ['any', 'only', 'hideOutdated', 'hideAll'] as const, 'any'),
    images: oneOf(r.images, ['any', 'with', 'without'] as const, 'any'),
    cleanText: r.cleanText === true,
    withExplanation: r.withExplanation === true,
    status: oneOf(
      r.status,
      ['any', 'unseen', 'seen', 'wrong', 'everWrong', 'correct', 'skipped', 'recent'] as const,
      'any',
    ),
    bookmarkedOnly: r.bookmarkedOnly === true,
    hideRecent: r.hideRecent === true,
  };
}

/** Drop values the loaded bank does not have (e.g. after a data rebuild). */
export function fitFilterToIndex(f: QFilter, index: PyqIndex): QFilter {
  const years = new Set(index.years);
  const topics = new Set(f.exam === 'sm' ? index.smTopics : [...index.topics, UNTAGGED]);
  const cens = new Set(index.sittings.map((s) => s.cen).filter(Boolean));
  return {
    ...f,
    years: f.years.filter((y) => years.has(y)),
    sittings: f.sittings.filter((s) => s >= 0 && s < index.sittings.length),
    topics: f.topics.filter((t) => topics.has(t)),
    cens: f.cens.filter((c) => cens.has(c)),
  };
}

// ------------------------------------------------------------------ the filter engine
// Question-level checks (one bit each)
const B_CAT = 1;
const B_LANG = 2;
const B_TOPIC = 4;
const B_REPEAT = 8;
const B_CA = 16;
const B_IMG = 32;
const B_CONTENT = 64;
const B_STATUS = 128;
const B_SAVED = 256;
const B_RECENT = 512;
// Exam-shift checks
const S_YEAR = 1;
const S_SHIFT = 2;
const S_STAGE = 4;
const S_LEVEL = 8;
const S_CEN = 16;

export type FacetKey =
  | 'years'
  | 'stage'
  | 'level'
  | 'cens'
  | 'categories'
  | 'topics'
  | 'lang'
  | 'repeat'
  | 'currentAffairs'
  | 'images'
  | 'content'
  | 'status'
  | 'saved';

/** How many questions each option would give, with every other filter kept as it is. */
export interface Facets {
  years: Map<number, number>;
  stage: Map<string, number>;
  level: Map<string, number>;
  cens: Map<string, number>;
  categories: Map<string, number>;
  topics: Map<string, number>;
  lang: Map<string, number>;
  /** -1 = once, n >= 2 = n or more times */
  repeat: Map<number, number>;
  currentAffairs: Map<CurrentAffairs, number>;
  images: Map<ImageFilter, number>;
  content: { clean: number; explained: number };
  status: Map<MyStatus, number>;
  saved: number;
  /** result size with that facet set to "all" */
  base: Record<FacetKey, number>;
}

export interface FilterResult {
  pool: PyqMeta[];
  /** questions that match but are hidden because they were attempted in the last 6 days */
  hiddenRecent: number;
  facets: Facets | null;
}

function bump<K>(map: Map<K, number>, key: K) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function statusOf(m: PyqMeta, ctx: UserCtx): MyStatus[] {
  const entry = ctx.log[m.id];
  const out: MyStatus[] = [];
  if (!entry && !ctx.seen.has(m.id)) out.push('unseen');
  else out.push('seen');
  if (entry) out.push(entry[1] === 0 ? 'wrong' : entry[1] === 1 ? 'correct' : 'skipped');
  if (entry && entry[3] > 0) out.push('everWrong');
  if (ctx.recent.has(m.id)) out.push('recent');
  return out;
}

function caOk(m: PyqMeta, ca: CurrentAffairs): boolean {
  if (ca === 'only') return m.timeSensitive;
  if (ca === 'hideOutdated') return !isOutdated(m);
  if (ca === 'hideAll') return !m.timeSensitive;
  return true;
}

function repeatOk(n: number, want: number): boolean {
  if (want === 0) return true;
  if (want === -1) return n === 1;
  return n >= want;
}

export function runFilter(index: PyqIndex, f: QFilter, ctx: UserCtx, withFacets = false): FilterResult {
  const years = new Set(f.years);
  const shifts = new Set(f.sittings);
  const cens = new Set(f.cens);
  const cats = new Set<string>(f.categories);
  const topics = new Set(f.topics);
  const sm = f.exam === 'sm';
  // Station Master scope reads its own pool (SM-tagged PYQs + hand-checked questions)
  const source = sm ? index.smPool : index.metas;
  // hand-checked questions were never asked in an exam shift, so they fail every active shift filter
  const localFail =
    (years.size ? S_YEAR : 0) |
    (shifts.size ? S_SHIFT : 0) |
    (f.stage !== 'any' ? S_STAGE : 0) |
    (f.level !== 'any' ? S_LEVEL : 0) |
    (cens.size ? S_CEN : 0);

  // which exam-shift checks each sitting fails
  const sFail = index.sittings.map((s) => {
    let fl = 0;
    if (years.size && !(s.y !== null && years.has(s.y))) fl |= S_YEAR;
    if (f.stage !== 'any' && s.s !== f.stage) fl |= S_STAGE;
    if (f.level !== 'any' && s.lv !== f.level) fl |= S_LEVEL;
    if (cens.size && !cens.has(s.cen)) fl |= S_CEN;
    return fl;
  });
  if (shifts.size) {
    for (let i = 0; i < sFail.length; i++) if (!shifts.has(i)) sFail[i] |= S_SHIFT;
  }

  const facets: Facets | null = withFacets
    ? {
        years: new Map(),
        stage: new Map(),
        level: new Map(),
        cens: new Map(),
        categories: new Map(),
        topics: new Map(),
        lang: new Map(),
        repeat: new Map(),
        currentAffairs: new Map(),
        images: new Map(),
        content: { clean: 0, explained: 0 },
        status: new Map(),
        saved: 0,
        base: {
          years: 0, stage: 0, level: 0, cens: 0, categories: 0, topics: 0, lang: 0, repeat: 0,
          currentAffairs: 0, images: 0, content: 0, status: 0, saved: 0,
        },
      }
    : null;

  const pool: PyqMeta[] = [];
  let hiddenRecent = 0;

  for (const m of source) {
    let q = 0;
    const category: string = sm ? (smSectionOfMeta(m) ?? m.category) : m.category;
    const topic = sm ? (m.smTopic ?? UNTAGGED) : (m.topic ?? UNTAGGED);
    if (cats.size && !cats.has(category)) q |= B_CAT;
    if (f.paperLang !== 'any' && m.lang !== f.paperLang) q |= B_LANG;
    if (topics.size && !topics.has(topic)) q |= B_TOPIC;
    if (!repeatOk(m.repeat, f.repeat)) q |= B_REPEAT;
    if (!caOk(m, f.currentAffairs)) q |= B_CA;
    if ((f.images === 'with' && !m.hasImage) || (f.images === 'without' && m.hasImage)) q |= B_IMG;
    if ((f.cleanText && m.ocr) || (f.withExplanation && !m.hasExplanation)) q |= B_CONTENT;
    const status = f.status !== 'any' || facets ? statusOf(m, ctx) : null;
    if (f.status !== 'any' && !status?.includes(f.status)) q |= B_STATUS;
    if (f.bookmarkedOnly && !ctx.bookmarks.has(m.id)) q |= B_SAVED;
    if (f.hideRecent && ctx.recent.has(m.id)) q |= B_RECENT;

    // exam-shift checks: is there one shift that passes them all (or all but one facet)?
    let okAll = false;
    let okNoYear = false;
    let okNoStage = false;
    let okNoLevel = false;
    let okNoCen = false;
    for (const fl of m.sittings.length ? m.sittings.map((s) => sFail[s]) : [localFail]) {
      if (fl === 0) okAll = true;
      if ((fl & ~S_YEAR) === 0) okNoYear = true;
      if ((fl & ~S_STAGE) === 0) okNoStage = true;
      if ((fl & ~S_LEVEL) === 0) okNoLevel = true;
      if ((fl & ~S_CEN) === 0) okNoCen = true;
    }
    // year match mode
    let yearOk = okAll;
    if (years.size && f.yearMatch === 'first') yearOk = okAll && years.has(m.years[0]);
    if (years.size && f.yearMatch === 'every') {
      const got = new Set<number>();
      for (const s of m.sittings) {
        const y = index.sittings[s].y;
        if ((sFail[s] & ~S_YEAR) === 0 && y !== null) got.add(y);
      }
      yearOk = okNoYear && f.years.every((y) => got.has(y));
    }
    const firstOk = !(years.size && f.yearMatch === 'first') || years.has(m.years[0]);

    if (q === 0 && yearOk) pool.push(m);
    else if (q === B_RECENT && yearOk) hiddenRecent += 1;

    if (!facets) continue;

    // exam-shift facets
    if (q === 0) {
      if (okNoYear) {
        facets.base.years += 1;
        const got = new Set<number>();
        for (const s of m.sittings) {
          const y = index.sittings[s].y;
          if ((sFail[s] & ~S_YEAR) === 0 && y !== null) got.add(y);
        }
        got.forEach((y) => bump(facets.years, y));
      }
      // stage / level / recruitment: values of the shifts that pass every other shift check
      const tally = (ok: boolean, bit: number, map: Map<string, number>, pick: (i: number) => string) => {
        if (!ok || !firstOk) return false;
        const got = new Set<string>();
        for (const s of m.sittings) if ((sFail[s] & ~bit) === 0) got.add(pick(s));
        got.forEach((v) => {
          if (v) bump(map, v);
        });
        return true;
      };
      if (tally(okNoStage, S_STAGE, facets.stage, (s) => index.sittings[s].s)) facets.base.stage += 1;
      if (tally(okNoLevel, S_LEVEL, facets.level, (s) => index.sittings[s].lv)) facets.base.level += 1;
      if (tally(okNoCen, S_CEN, facets.cens, (s) => index.sittings[s].cen)) facets.base.cens += 1;
    }
    if (!yearOk) continue;
    // question facets: passes everything except this one check
    const without = (bit: number) => (q & ~bit) === 0;
    if (without(B_CAT)) {
      facets.base.categories += 1;
      bump(facets.categories, category);
    }
    if (without(B_LANG)) {
      facets.base.lang += 1;
      bump(facets.lang, m.lang);
    }
    if (without(B_TOPIC)) {
      facets.base.topics += 1;
      bump(facets.topics, topic);
    }
    if (without(B_REPEAT)) {
      facets.base.repeat += 1;
      if (m.repeat === 1) bump(facets.repeat, -1);
      for (const n of [2, 3, 4]) if (m.repeat >= n) bump(facets.repeat, n);
    }
    if (without(B_CA)) {
      facets.base.currentAffairs += 1;
      if (m.timeSensitive) bump(facets.currentAffairs, 'only');
      else bump(facets.currentAffairs, 'hideAll');
      if (!isOutdated(m)) bump(facets.currentAffairs, 'hideOutdated');
    }
    if (without(B_IMG)) {
      facets.base.images += 1;
      bump(facets.images, m.hasImage ? 'with' : 'without');
    }
    if (without(B_CONTENT)) {
      facets.base.content += 1;
      if (!m.ocr) facets.content.clean += 1;
      if (m.hasExplanation) facets.content.explained += 1;
    }
    if (without(B_STATUS)) {
      facets.base.status += 1;
      status?.forEach((s) => bump(facets.status, s));
    }
    if (without(B_SAVED)) {
      facets.base.saved += 1;
      if (ctx.bookmarks.has(m.id)) facets.saved += 1;
    }
  }
  return { pool, hiddenRecent, facets };
}

// ------------------------------------------------------------------ labels for active filters
export interface ActiveFilter {
  key: string;
  label: string;
  clear: (f: QFilter) => QFilter;
}

const STATUS_LABEL: Record<MyStatus, string> = {
  any: 'Any',
  unseen: 'Never attempted',
  seen: 'Attempted before',
  wrong: 'Wrong last time',
  everWrong: 'Wrong at least once',
  correct: 'Correct last time',
  skipped: 'Left unanswered last time',
  recent: 'Attempted in last 6 days',
};

const CA_LABEL: Record<CurrentAffairs, string> = {
  any: 'Any',
  only: 'Current affairs only',
  hideOutdated: `Hide current affairs before ${CURRENT_PATTERN_FROM}`,
  hideAll: 'No current affairs',
};

export function statusLabel(s: MyStatus): string {
  return STATUS_LABEL[s];
}
export function currentAffairsLabel(c: CurrentAffairs): string {
  return CA_LABEL[c];
}

export function repeatLabel(n: number): string {
  if (n === -1) return 'Asked once';
  if (n >= 2) return `Asked ${n}+ times`;
  return 'Any';
}

export function topicLabel(t: string): string {
  return t === UNTAGGED ? 'No topic matched' : t;
}

export function shortSitting(index: PyqIndex, i: number): string {
  const s = index.sittings[i];
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.d);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const date = d ? `${Number(d[3])} ${months[Number(d[2]) - 1]} ${d[1]}` : s.d || 'Date n/a';
  return [date, s.sh ? `S${s.sh}` : '', s.s, s.lv === 'Undergraduate' ? 'UG' : s.lv === 'Graduate' ? 'Grad' : '']
    .filter(Boolean)
    .join(' · ');
}

export function activeFilters(f: QFilter, index: PyqIndex): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  if (f.exam === 'sm')
    out.push({
      key: 'exam',
      label: 'Station Master 2026',
      clear: (x) => ({ ...x, exam: 'ntpc', categories: [], topics: [] }),
    });
  if (f.years.length) {
    const ys = f.years.slice().sort();
    const mode = f.yearMatch === 'every' ? ' (all of them)' : f.yearMatch === 'first' ? ' (new that year)' : '';
    out.push({ key: 'years', label: `Year: ${ys.join(', ')}${mode}`, clear: (x) => ({ ...x, years: [], yearMatch: 'any' }) });
  }
  if (f.sittings.length) {
    out.push({
      key: 'sittings',
      label: f.sittings.length === 1 ? `Shift: ${shortSitting(index, f.sittings[0])}` : `${f.sittings.length} exam shifts`,
      clear: (x) => ({ ...x, sittings: [] }),
    });
  }
  if (f.stage !== 'any') out.push({ key: 'stage', label: f.stage, clear: (x) => ({ ...x, stage: 'any' }) });
  if (f.level !== 'any')
    out.push({ key: 'level', label: f.level === 'Undergraduate' ? 'Under Graduate' : 'Graduate', clear: (x) => ({ ...x, level: 'any' }) });
  if (f.cens.length) out.push({ key: 'cens', label: f.cens.join(', '), clear: (x) => ({ ...x, cens: [] }) });
  if (f.categories.length)
    out.push({ key: 'categories', label: f.categories.map((c) => SHORT_CAT[c]).join(' + '), clear: (x) => ({ ...x, categories: [], topics: [] }) });
  if (f.topics.length)
    out.push({
      key: 'topics',
      label: f.topics.length === 1 ? topicLabel(f.topics[0]) : `${f.topics.length} topics`,
      clear: (x) => ({ ...x, topics: [] }),
    });
  if (f.paperLang !== 'any')
    out.push({
      key: 'lang',
      label: f.paperLang === 'hi' ? 'Asked in हिंदी' : 'Asked in English',
      clear: (x) => ({ ...x, paperLang: 'any' }),
    });
  if (f.repeat !== 0) out.push({ key: 'repeat', label: repeatLabel(f.repeat), clear: (x) => ({ ...x, repeat: 0 }) });
  if (f.currentAffairs !== 'any')
    out.push({ key: 'ca', label: CA_LABEL[f.currentAffairs], clear: (x) => ({ ...x, currentAffairs: 'any' }) });
  if (f.images !== 'any')
    out.push({ key: 'images', label: f.images === 'with' ? 'With figures' : 'Text only', clear: (x) => ({ ...x, images: 'any' }) });
  if (f.cleanText) out.push({ key: 'clean', label: 'Clean text (no OCR)', clear: (x) => ({ ...x, cleanText: false }) });
  if (f.withExplanation)
    out.push({ key: 'expl', label: 'With explanation', clear: (x) => ({ ...x, withExplanation: false }) });
  if (f.status !== 'any') out.push({ key: 'status', label: STATUS_LABEL[f.status], clear: (x) => ({ ...x, status: 'any' }) });
  if (f.bookmarkedOnly) out.push({ key: 'saved', label: 'Saved only', clear: (x) => ({ ...x, bookmarkedOnly: false }) });
  if (f.hideRecent) out.push({ key: 'recent', label: 'Hiding last 6 days', clear: (x) => ({ ...x, hideRecent: false }) });
  return out;
}

/** Short test title from the filter, e.g. "PYQ · 2026 · CBT-1 · GA" */
export function filterTitle(f: QFilter): string {
  const parts = [f.exam === 'sm' ? 'Station Master 2026' : 'PYQ'];
  if (f.years.length) parts.push(f.years.slice().sort().join(', '));
  if (f.stage !== 'any') parts.push(f.stage);
  if (f.level !== 'any') parts.push(f.level === 'Undergraduate' ? 'UG' : 'Graduate');
  if (f.categories.length) parts.push(f.categories.map((c) => SHORT_CAT[c]).join(' + '));
  if (f.topics.length === 1) parts.push(topicLabel(f.topics[0]));
  else if (f.topics.length > 1) parts.push(`${f.topics.length} topics`);
  if (f.repeat >= 2) parts.push(`asked ${f.repeat}+ times`);
  if (f.status !== 'any') parts.push(STATUS_LABEL[f.status]);
  return parts.join(' · ');
}

// ------------------------------------------------------------------ sorting (All Questions page)
export type SortKey = 'newest' | 'oldest' | 'repeat' | 'paper' | 'topic';

export const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Latest exam first',
  oldest: 'Oldest exam first',
  repeat: 'Most repeated first',
  paper: 'Exam shift & paper order',
  topic: 'Section & topic',
};

interface SortKeys {
  first: Map<string, string>;
  last: Map<string, string>;
  paperPos: Map<string, number>;
}
const sortCache = new WeakMap<PyqIndex, SortKeys>();

function sortKeys(index: PyqIndex): SortKeys {
  let k = sortCache.get(index);
  if (k) return k;
  const stamp = (i: number) => {
    const s = index.sittings[i];
    return `${s.d}|${String(startMinutes(s.t)).padStart(4, '0')}|${s.sh ?? 9}|${String(i).padStart(4, '0')}`;
  };
  const first = new Map<string, string>();
  const last = new Map<string, string>();
  for (const m of index.metas) {
    const st = m.sittings.map(stamp).sort();
    first.set(m.id, st[0] ?? '');
    last.set(m.id, st[st.length - 1] ?? '');
  }
  const paperPos = new Map<string, number>();
  for (const p of index.papers) p.q.forEach((id, i) => { if (!paperPos.has(id)) paperPos.set(id, i); });
  k = { first, last, paperPos };
  sortCache.set(index, k);
  return k;
}

const TOPIC_ORDER = new Map<string, number>();

const SM_TOPIC_ORDER = new Map<string, number>();

export function sortPool(index: PyqIndex, pool: PyqMeta[], sort: SortKey, exam: ExamScope = 'ntpc'): PyqMeta[] {
  const k = sortKeys(index);
  const arr = [...pool];
  const newest = (a: PyqMeta, b: PyqMeta) => (k.last.get(b.id) ?? '').localeCompare(k.last.get(a.id) ?? '');
  if (sort === 'newest') return arr.sort((a, b) => newest(a, b) || b.repeat - a.repeat);
  if (sort === 'oldest')
    return arr.sort((a, b) => (k.first.get(a.id) ?? '').localeCompare(k.first.get(b.id) ?? ''));
  if (sort === 'repeat') return arr.sort((a, b) => b.repeat - a.repeat || newest(a, b));
  if (sort === 'paper')
    return arr.sort(
      (a, b) => newest(a, b) || (k.paperPos.get(a.id) ?? 0) - (k.paperPos.get(b.id) ?? 0),
    );
  if (exam === 'sm') {
    // official section order, then syllabus topic order; hand-checked questions before previous-year ones
    if (SM_TOPIC_ORDER.size === 0)
      SM2026_SECTIONS.flatMap((sec) => sec.groups.flatMap((g) => g.topics)).forEach((t, i) => SM_TOPIC_ORDER.set(t, i));
    const secOf = (m: PyqMeta) => SM2026_CATEGORIES.indexOf((smSectionOfMeta(m) ?? SM2026_CATEGORIES[0]));
    return arr.sort(
      (a, b) =>
        secOf(a) - secOf(b) ||
        (SM_TOPIC_ORDER.get(a.smTopic ?? '') ?? 999) - (SM_TOPIC_ORDER.get(b.smTopic ?? '') ?? 999) ||
        Number(Boolean(b.local)) - Number(Boolean(a.local)) ||
        newest(a, b),
    );
  }
  if (TOPIC_ORDER.size === 0) index.topics.forEach((t, i) => TOPIC_ORDER.set(t, i));
  return arr.sort(
    (a, b) =>
      PYQ_CATEGORIES.indexOf(a.category) - PYQ_CATEGORIES.indexOf(b.category) ||
      (TOPIC_ORDER.get(a.topic ?? '') ?? 999) - (TOPIC_ORDER.get(b.topic ?? '') ?? 999) ||
      newest(a, b),
  );
}

// ------------------------------------------------------------------ custom test plans
export type Mix = 'cbt1' | 'cbt2' | 'equal' | 'random' | 'custom' | 'sm2026';
export type Timing = 'official' | 'custom' | 'untimed';
export type QOrder = 'section' | 'shuffle' | 'repeat' | 'newest';

export interface TestPlan {
  name: string;
  filter: QFilter;
  count: number;
  mix: Mix;
  /** questions per section when mix = custom */
  sectionCounts: Record<string, number>;
  timing: Timing;
  minutes: number;
  /** 0 = none, 3 = −1/3, 4 = −1/4 */
  negative: 0 | 3 | 4;
  practice: boolean;
  order: QOrder;
  unseenFirst: boolean;
}

export const MAX_TEST_QUESTIONS = 300;

export const DEFAULT_PLAN: TestPlan = {
  name: '',
  filter: { ...DEFAULT_QFILTER, hideRecent: true },
  count: 100,
  mix: 'cbt1',
  sectionCounts: { 'General Awareness': 40, Mathematics: 30, 'General Intelligence & Reasoning': 30 },
  timing: 'official',
  minutes: 90,
  negative: 3,
  practice: false,
  order: 'section',
  unseenFirst: true,
};

export function sanitizePlan(raw: unknown): TestPlan {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PLAN };
  const r = raw as Record<string, unknown>;
  const clampInt = (v: unknown, lo: number, hi: number, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
  const sc: Record<string, number> = {};
  const rawSc = r.sectionCounts && typeof r.sectionCounts === 'object' ? (r.sectionCounts as Record<string, unknown>) : {};
  for (const c of PYQ_CATEGORIES) sc[c] = clampInt(rawSc[c], 0, MAX_TEST_QUESTIONS, DEFAULT_PLAN.sectionCounts[c]);
  return {
    name: typeof r.name === 'string' ? r.name.slice(0, 80) : '',
    filter: { ...sanitizeFilter(r.filter), exam: 'ntpc' },
    count: clampInt(r.count, 1, MAX_TEST_QUESTIONS, 100),
    mix: oneOf(r.mix, ['cbt1', 'cbt2', 'equal', 'random', 'custom', 'sm2026'] as const, 'cbt1'),
    sectionCounts: sc,
    timing: oneOf(r.timing, ['official', 'custom', 'untimed'] as const, 'official'),
    minutes: clampInt(r.minutes, 1, 300, 90),
    negative: r.negative === 0 || r.negative === 4 ? r.negative : 3,
    practice: r.practice === true,
    order: oneOf(r.order, ['section', 'shuffle', 'repeat', 'newest'] as const, 'section'),
    unseenFirst: r.unseenFirst !== false,
  };
}

/** Questions the plan will ask for (custom mix = sum of section counts). */
export function planTotal(plan: TestPlan): number {
  if (plan.mix === 'sm2026') return 100;
  if (plan.mix === 'custom') return (planSectionTargets(plan) ?? []).reduce((n, t) => n + t.want, 0);
  return plan.count;
}

/** Seconds per question at the official pace. */
export function officialPace(plan: TestPlan): number {
  if (plan.mix === 'sm2026') return SM2026_DURATION_SECONDS / 100; // 72 s
  if (plan.mix === 'cbt2' || plan.filter.stage === 'CBT-2') return 45; // 90 min / 120 Qs
  return 54; // 90 min / 100 Qs
}

export function planDurationSeconds(plan: TestPlan, n: number): number {
  if (plan.practice || plan.timing === 'untimed') return 0;
  if (plan.timing === 'custom') return plan.minutes * 60;
  if (plan.mix === 'sm2026' && n >= 100) return SM2026_DURATION_SECONDS;
  return Math.max(300, Math.round(n * officialPace(plan)));
}

export interface SectionReport {
  name: string;
  want: number;
  got: number;
}

export interface ComposedTest {
  /** Station Master mix: the filtered PYQ pool, handed to the app's Station Master mock builder. */
  pool?: PyqMeta[];
  ids: string[];
  sections: SectionReport[];
  poolSize: number;
  hiddenRecent: number;
}

const RATIOS: Record<'cbt1' | 'cbt2' | 'equal', number[]> = {
  cbt1: [40, 30, 30],
  cbt2: [50, 35, 35],
  equal: [1, 1, 1],
};

/** Split n by ratios so the parts add up to n exactly (largest remainder). */
function split(n: number, ratios: number[]): number[] {
  const total = ratios.reduce((a, b) => a + b, 0);
  const raw = ratios.map((r) => (n * r) / total);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** Questions wanted per section; null when sections are not fixed (random mix / Station Master). */
export function planSectionTargets(plan: TestPlan): Array<{ category: ExamCategory; want: number }> | null {
  if (plan.mix === 'random' || plan.mix === 'sm2026') return null;
  const cats = plan.filter.categories.length
    ? PYQ_CATEGORIES.filter((c) => plan.filter.categories.includes(c))
    : PYQ_CATEGORIES;
  const wants =
    plan.mix === 'custom'
      ? cats.map((c) => plan.sectionCounts[c] ?? 0)
      : split(plan.count, cats.map((c) => RATIOS[plan.mix as 'cbt1' | 'cbt2' | 'equal'][PYQ_CATEGORIES.indexOf(c)]));
  return cats.map((category, i) => ({ category, want: wants[i] }));
}

export function composeTest(index: PyqIndex, plan: TestPlan, ctx: UserCtx): ComposedTest {
  const { pool, hiddenRecent } = runFilter(index, plan.filter, ctx);
  const seen = new Set([...ctx.seen, ...Object.keys(ctx.log)]);
  const seenArr = Array.from(seen);

  if (plan.mix === 'sm2026') {
    // PYQ part only; the app adds the hand-checked Station Master questions (onStartSm2026).
    const { ids, sections } = pickSm2026(pyqSmCandidates(pool), seenArr, plan.unseenFirst);
    return { ids, sections, poolSize: pool.length, hiddenRecent, pool };
  }

  let picked: PyqMeta[] = [];
  const sections: SectionReport[] = [];
  const targets = planSectionTargets(plan);

  if (!targets) {
    picked = ordered(pool, seen, plan.unseenFirst).slice(0, plan.count);
    sections.push({ name: 'Any section', want: plan.count, got: picked.length });
  } else {
    const used = new Set<string>();
    for (const { category, want } of targets) {
      const got = ordered(pool.filter((m) => m.category === category), seen, plan.unseenFirst).slice(0, want);
      got.forEach((m) => used.add(m.id));
      picked.push(...got);
      sections.push({ name: category, want, got: got.length });
    }
    // ratio mixes: if a section ran short, fill the gap from the other sections
    if (plan.mix !== 'custom' && picked.length < plan.count) {
      const extra = ordered(pool.filter((m) => !used.has(m.id)), seen, plan.unseenFirst).slice(
        0,
        plan.count - picked.length,
      );
      picked.push(...extra);
    }
  }

  const k = sortKeys(index);
  let out: PyqMeta[];
  if (plan.order === 'shuffle') out = shuffle(picked);
  else if (plan.order === 'repeat') out = [...picked].sort((a, b) => b.repeat - a.repeat);
  else if (plan.order === 'newest')
    out = [...picked].sort((a, b) => (k.last.get(b.id) ?? '').localeCompare(k.last.get(a.id) ?? ''));
  else out = [...picked].sort((a, b) => PYQ_CATEGORIES.indexOf(a.category) - PYQ_CATEGORIES.indexOf(b.category));

  return { ids: out.map((m) => m.id), sections, poolSize: pool.length, hiddenRecent };
}

export function planTestConfig(plan: TestPlan, title: string, ids: string[]): TestConfig {
  return {
    id: `test_${Date.now()}`,
    title,
    mode: plan.practice ? 'practice' : 'custom_mock',
    durationSeconds: planDurationSeconds(plan, ids.length),
    negativeMarking: plan.practice || plan.negative === 0 ? 0 : 1 / plan.negative,
    marksPerQuestion: 1,
    instantFeedback: plan.practice,
    questionIds: ids,
  };
}

// ------------------------------------------------------------------ ready-made patterns
export interface PresetGroup {
  title: string;
  presets: Preset[];
}

export interface Preset {
  id: string;
  label: string;
  sub: string;
  plan: TestPlan;
}

export function presetGroups(index: PyqIndex): PresetGroup[] {
  const latest = index.years[index.years.length - 1] ?? 2026;
  const recent = recentYears(index);
  const recentLabel = recent.length > 1 ? `${recent[0]}–${recent[recent.length - 1]}` : String(latest);
  const base: TestPlan = { ...DEFAULT_PLAN, filter: { ...DEFAULT_PLAN.filter } };
  const f = (patch: Partial<QFilter>): QFilter => ({ ...base.filter, ...patch });
  const plan = (patch: Partial<TestPlan>): TestPlan => ({ ...base, ...patch });
  const GA: ExamCategory = 'General Awareness';
  const MATH: ExamCategory = 'Mathematics';
  const REAS: ExamCategory = 'General Intelligence & Reasoning';

  return [
    {
      title: `${latest} exam patterns`,
      presets: [
        {
          id: 'cbt1-latest',
          label: `${latest} CBT-1 full mock`,
          sub: `100 Qs · 90 min · 40:30:30 · −1/3 · only ${latest} papers`,
          plan: plan({ name: `${latest} CBT-1 Full Mock`, filter: f({ years: [latest], stage: 'CBT-1' }) }),
        },
        {
          id: 'cbt1-latest-grad',
          label: `${latest} CBT-1 Graduate`,
          sub: `100 Qs · 90 min · Graduate-level ${latest} shifts`,
          plan: plan({
            name: `${latest} CBT-1 Graduate Mock`,
            filter: f({ years: [latest], stage: 'CBT-1', level: 'Graduate' }),
          }),
        },
        {
          id: 'cbt1-latest-ug',
          label: `${latest} CBT-1 Under Graduate`,
          sub: `100 Qs · 90 min · UG-level ${latest} shifts`,
          plan: plan({
            name: `${latest} CBT-1 UG Mock`,
            filter: f({ years: [latest], stage: 'CBT-1', level: 'Undergraduate' }),
          }),
        },
        {
          id: 'cbt1-recent',
          label: `${recentLabel} CBT-1 mix`,
          sub: `100 Qs · 90 min · both latest cycles · old current affairs hidden`,
          plan: plan({
            name: `${recentLabel} CBT-1 Mix Mock`,
            filter: f({ years: recent, stage: 'CBT-1', currentAffairs: 'hideOutdated' }),
          }),
        },
        {
          id: 'cbt2-recent',
          label: `${recentLabel} CBT-2 mock`,
          sub: '120 Qs · 90 min · 50:35:35 · −1/3',
          plan: plan({
            name: `${recentLabel} CBT-2 Mock`,
            filter: f({ years: recent, stage: 'CBT-2', currentAffairs: 'hideOutdated' }),
            count: 120,
            mix: 'cbt2',
          }),
        },
        {
          id: 'new-latest',
          label: `New in ${latest}`,
          sub: `100 Qs · questions first asked in ${latest}`,
          plan: plan({ name: `New in ${latest} Mock`, filter: f({ years: [latest], yearMatch: 'first' }) }),
        },
      ],
    },
    {
      title: 'Station Master & sectional',
      presets: [
        {
          id: 'sm2026',
          label: 'Station Master 2026 (CEN 08/2026)',
          sub: '100 Qs · 120 min · Science & Maths 30 · DI 30 · Logical + English RC 20 · Mental 20 · no GA',
          plan: plan({
            name: 'Station Master 2026 (CEN 08) Mock',
            filter: f({ currentAffairs: 'hideOutdated' }),
            mix: 'sm2026',
          }),
        },
        {
          id: 'ga-recent',
          label: `GA sectional (${recentLabel})`,
          sub: '40 Qs · 36 min · General Awareness only',
          plan: plan({
            name: `GA Sectional ${recentLabel}`,
            filter: f({ years: recent, categories: [GA], currentAffairs: 'hideOutdated' }),
            count: 40,
            mix: 'random',
          }),
        },
        {
          id: 'math-recent',
          label: `Maths sectional (${recentLabel})`,
          sub: '30 Qs · 27 min · Mathematics only',
          plan: plan({ name: `Maths Sectional ${recentLabel}`, filter: f({ years: recent, categories: [MATH] }), count: 30, mix: 'random' }),
        },
        {
          id: 'reas-recent',
          label: `Reasoning sectional (${recentLabel})`,
          sub: '30 Qs · 27 min · Reasoning only',
          plan: plan({ name: `Reasoning Sectional ${recentLabel}`, filter: f({ years: recent, categories: [REAS] }), count: 30, mix: 'random' }),
        },
      ],
    },
    {
      title: 'Revision',
      presets: [
        {
          id: 'daily',
          label: 'Daily 25',
          sub: `25 Qs · 23 min · ${recentLabel} papers · 40:30:30`,
          plan: plan({ name: 'Daily 25', filter: f({ years: recent, currentAffairs: 'hideOutdated' }), count: 25 }),
        },
        {
          id: 'repeated',
          label: 'Asked 2+ times',
          sub: '100 Qs · questions RRB has set again and again',
          plan: plan({ name: 'Repeated PYQs Mock', filter: f({ repeat: 2, currentAffairs: 'hideOutdated' }) }),
        },
        {
          id: 'ca-recent',
          label: `Current affairs ${recentLabel}`,
          sub: '50 Qs · practice · answers shown as you go',
          plan: plan({
            name: `Current Affairs ${recentLabel}`,
            filter: f({ years: recent, categories: [GA], currentAffairs: 'only' }),
            count: 50,
            mix: 'random',
            practice: true,
          }),
        },
        {
          id: 'mistakes',
          label: 'My mistakes',
          sub: '50 Qs · practice · questions you got wrong (after the 6-day gap)',
          plan: plan({
            name: 'My Mistakes Revision',
            filter: f({ status: 'wrong' }),
            count: 50,
            mix: 'random',
            practice: true,
          }),
        },
        {
          id: 'unseen',
          label: 'Never attempted',
          sub: `100 Qs · ${recentLabel} questions you have not seen yet`,
          plan: plan({ name: `Fresh ${recentLabel} Mock`, filter: f({ years: recent, status: 'unseen', currentAffairs: 'hideOutdated' }) }),
        },
      ],
    },
  ];
}
