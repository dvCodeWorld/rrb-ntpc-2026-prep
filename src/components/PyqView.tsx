import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  LoaderCircle,
  PlayCircle,
  Repeat,
  ShieldCheck,
  Sparkles,
  Timer,
  TriangleAlert,
} from 'lucide-react';
import type { ExamCategory, ExamLanguage, Question, TestConfig } from '../types/exam';
import { attemptSummary, REPEAT_BLOCK_DAYS } from '../utils/attempts';
import {
  buildPyqTestConfig,
  CURRENT_PATTERN_FROM,
  filterPyq,
  formatExamDate,
  isOutdated,
  levelShort,
  loadPyqQuestions,
  pickPyqIds,
  pickSm2026Ids,
  PYQ_CATEGORIES,
  recentYears,
  SM2026_DURATION_SECONDS,
  SM2026_SECTIONS,
  type PyqFilter,
  type PyqIndex,
  type PyqMeta,
  sittingVersions,
  startFilter,
  startMinutes,
} from '../utils/pyq';
import { SHORT_CAT, type UserCtx } from '../utils/questionFilter';
import { usePyqQuestions } from '../utils/pyqHooks';
import { Chip, FieldLabel, Pager, PyqIndexGate, QuestionList } from './pyqUi';

interface PyqViewProps {
  ctx: UserCtx;
  now: number;
  /** jump to the Custom Test builder or the All Questions page */
  onNavigate: (tab: 'custom' | 'questions') => void;
  seenIds: string[];
  bookmarkedIds: string[];
  language: ExamLanguage;
  prioritizeUnseen: boolean;
  syllabus2026Mode: boolean;
  onToggleSyllabus2026Mode: (on: boolean) => void;
  onStartTest: (config: TestConfig, questions: Question[]) => void;
  onToggleBookmark: (id: string) => void;
}

type SubTab = 'mock' | 'papers' | 'repeated';

const PAGE_SIZE = 15;

/** Questions attempted in the last 6 days are left out of generated mocks. */
function fresh(pool: PyqMeta[], ctx: UserCtx): PyqMeta[] {
  return ctx.recent.size ? pool.filter((m) => !ctx.recent.has(m.id)) : pool;
}

// ------------------------------------------------------------------ main view
export const PyqView: React.FC<PyqViewProps> = (props) => (
  <PyqIndexGate>{(index) => <PyqLoaded {...props} index={index} />}</PyqIndexGate>
);

const PyqLoaded: React.FC<PyqViewProps & { index: PyqIndex }> = ({
  index,
  ctx,
  now,
  onNavigate,
  seenIds,
  bookmarkedIds,
  language,
  prioritizeUnseen,
  syllabus2026Mode,
  onToggleSyllabus2026Mode,
  onStartTest,
  onToggleBookmark,
}) => {
  const [tab, setTab] = useState<SubTab>('mock');
  const [busy, setBusy] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const seen = new Set(seenIds);
    return {
      total: index.metas.length,
      sittings: index.sittings.length,
      rep2: index.metas.filter((m) => m.repeat >= 2).length,
      rep3: index.metas.filter((m) => m.repeat >= 3).length,
      seen: index.metas.filter((m) => seen.has(m.id)).length,
      outdated: index.metas.filter(isOutdated).length,
    };
  }, [index, seenIds]);
  const recent = recentYears(index);

  const start = (
    title: string,
    ids: string[],
    opts: StartOpts,
  ) => {
    if (ids.length === 0) {
      setStartError('No questions match these filters.');
      return;
    }
    setStartError(null);
    setBusy('Loading questions…');
    loadPyqQuestions(index, ids, (done, total) => setBusy(`Loading questions… ${done}/${total}`))
      .then((questions) => {
        setBusy(null);
        if (questions.length === 0) {
          setStartError('Could not load these questions.');
          return;
        }
        onStartTest(
          buildPyqTestConfig({ title, questionIds: questions.map((q) => q.id), ...opts }),
          questions,
        );
      })
      .catch((err: unknown) => {
        setBusy(null);
        setStartError(err instanceof Error ? err.message : 'Could not load questions.');
      });
  };

  const tabs: Array<{ id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'mock', label: 'Mock Tests', icon: Timer },
    { id: 'papers', label: 'Original Papers', icon: FileText },
    { id: 'repeated', label: 'Most Repeated', icon: Repeat },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-md sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-200 ring-1 ring-white/15">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Real RRB NTPC questions {index.years[0]}–{index.years[index.years.length - 1]}
        </div>
        <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">Previous Year Papers (PYQ)</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
          Every question appears once, tagged with each exam (date &amp; shift) it was asked in.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'Unique questions', value: stats.total.toLocaleString('en-IN') },
            { label: 'Exam shifts', value: String(stats.sittings) },
            { label: 'Asked 2+ times', value: stats.rep2.toLocaleString('en-IN') },
            { label: 'You have seen', value: stats.seen.toLocaleString('en-IN') },
          ].map((k) => (
            <div key={k.label} className="rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
              <div className="text-lg font-extrabold">{k.value}</div>
              <div className="text-[11px] text-slate-300">{k.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section
        className={`rounded-2xl border p-4 shadow-xs ${
          syllabus2026Mode ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white'
        }`}
      >
        <label className="flex cursor-pointer items-start justify-between gap-3">
          <span className="flex items-start gap-2.5">
            <GraduationCap
              className={`mt-0.5 h-5 w-5 shrink-0 ${syllabus2026Mode ? 'text-emerald-600' : 'text-slate-400'}`}
            />
            <span>
              <span className="block text-sm font-bold text-slate-900">2026 syllabus mode</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">
                {syllabus2026Mode ? (
                  <>
                    Mocks start from the latest papers ({recent.join(' & ') || 'n/a'}) and{' '}
                    {stats.outdated.toLocaleString('en-IN')} current-affairs questions from before{' '}
                    {CURRENT_PATTERN_FROM} are hidden because their answers may have changed. Every year is still
                    available in Custom Test and All Questions.
                  </>
                ) : (
                  <>All years {index.years[0]}–{index.years[index.years.length - 1]} are used, including old current affairs.</>
                )}
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={syllabus2026Mode}
            onChange={(e) => onToggleSyllabus2026Mode(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
            aria-label="2026 syllabus mode"
          />
        </label>
      </section>

      <nav className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition sm:justify-start ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate('questions')}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 sm:justify-start"
        >
          <ListChecks className="h-4 w-4" />
          Browse &amp; Search
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
        </button>
      </nav>

      {(busy || startError) && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
            busy ? 'bg-indigo-50 text-indigo-800' : 'bg-rose-50 text-rose-700'
          }`}
        >
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {busy ?? startError}
        </div>
      )}

      {tab === 'mock' && (
        <MockPanel
          key={String(syllabus2026Mode)}
          syllabus2026Mode={syllabus2026Mode}
          index={index}
          ctx={ctx}
          onNavigate={onNavigate}
          seenIds={seenIds}
          prioritizeUnseen={prioritizeUnseen}
          language={language}
          busy={Boolean(busy)}
          onStart={start}
        />
      )}
      {tab === 'papers' && <PapersPanel index={index} busy={Boolean(busy)} onStart={start} />}
      {tab === 'repeated' && (
        <RepeatedPanel
          key={String(syllabus2026Mode)}
          syllabus2026Mode={syllabus2026Mode}
          index={index}
          ctx={ctx}
          now={now}
          bookmarkedIds={bookmarkedIds}
          busy={Boolean(busy)}
          onToggleBookmark={onToggleBookmark}
          onStart={start}
        />
      )}
    </div>
  );
};

interface StartOpts {
  stage: string;
  timed: boolean;
  negative: boolean;
  practice: boolean;
  paper?: boolean;
  durationSeconds?: number;
}

type StartFn = (title: string, ids: string[], opts: StartOpts) => void;

/** 2026 sub-topics grouped by section, limited to topics that have tagged questions. */
// ------------------------------------------------------------------ Mock tests
function langFilter(language: ExamLanguage): PyqFilter['lang'] {
  return language === 'hi' ? 'hi' : language === 'en' ? 'en' : 'any';
}

const MockPanel: React.FC<{
  index: PyqIndex;
  ctx: UserCtx;
  seenIds: string[];
  prioritizeUnseen: boolean;
  language: ExamLanguage;
  syllabus2026Mode: boolean;
  busy: boolean;
  onStart: StartFn;
  onNavigate: (tab: 'custom' | 'questions') => void;
}> = ({ index, ctx, seenIds, prioritizeUnseen, language, syllabus2026Mode, busy, onStart, onNavigate }) => {
  const [smNote, setSmNote] = useState<string | null>(null);
  const latest = index.years[index.years.length - 1];
  const recent = recentYears(index);
  // Quick-start pool: in 2026 mode the latest papers with outdated current affairs hidden.
  const quick: PyqFilter = startFilter(index, syllabus2026Mode, langFilter(language));
  const quickYears = syllabus2026Mode && recent.length ? ` · ${recent.join('–')} papers` : '';

  const runSm2026 = () => {
    // Station Master 2026 is topic based, so it draws from all years (minus outdated current affairs in 2026 mode).
    const pool = fresh(filterPyq(index, { ...quick, years: [] }), ctx);
    const { ids, sections } = pickSm2026Ids(pool, seenIds, prioritizeUnseen);
    const short = sections.filter((s) => s.got < s.want);
    setSmNote(
      'English Reading Comprehension is not in the PYQ bank yet, so Logical Capability uses reasoning questions only.' +
        (short.length
          ? ` Not enough questions for: ${short.map((s) => `${s.name} (${s.got}/${s.want})`).join(', ')}.`
          : ''),
    );
    onStart(`Station Master 2026 (CEN 08) Mock (${ids.length} Qs)`, ids, {
      stage: 'any',
      timed: true,
      negative: true,
      practice: false,
      durationSeconds: SM2026_DURATION_SECONDS,
    });
  };

  const run = (f: PyqFilter, n: number, title: string) => {
    const p = fresh(filterPyq(index, f), ctx);
    const pattern = f.stage === 'CBT-2' ? 'cbt2' : 'cbt1';
    const ids = pickPyqIds(p, n, pattern, seenIds, prioritizeUnseen);
    onStart(`${title} (${ids.length} Qs)`, ids, { stage: f.stage, timed: true, negative: true, practice: false });
  };

  const presets = [
    {
      label: 'Full CBT-1 mock',
      sub: `100 Qs · 90 min · 40:30:30${quickYears}`,
      f: { ...quick, stage: 'CBT-1' as const },
      n: 100,
      title: 'PYQ CBT-1 Full Mock',
    },
    {
      label: 'Full CBT-2 mock',
      sub: `120 Qs · 90 min · 50:35:35${quickYears}`,
      f: { ...quick, stage: 'CBT-2' as const },
      n: 120,
      title: 'PYQ CBT-2 Full Mock',
    },
    {
      label: `${latest} papers mock`,
      sub: `100 Qs from ${latest} exams`,
      f: { ...quick, years: [latest] },
      n: 100,
      title: `PYQ ${latest} Mock`,
    },
    {
      label: 'Repeated questions',
      sub: 'Asked in 2+ exams',
      f: { ...quick, years: [], minRepeat: 2 },
      n: 100,
      title: 'PYQ Repeated Questions Mock',
    },
  ];

  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 ring-1 ring-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        Mocks skip questions you attempted in the last {REPEAT_BLOCK_DAYS} days (
        {ctx.recent.size.toLocaleString('en-IN')} resting now), so you never see the same question twice in a week.
      </p>
      <section>
        <h2 className="mb-2 text-sm font-bold text-slate-900">Quick start</h2>
        <button
          type="button"
          disabled={busy}
          onClick={runSm2026}
          className="mb-2 flex w-full items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 text-left shadow-xs transition hover:border-emerald-400 disabled:opacity-50"
        >
          <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span className="min-w-0">
            <span className="block text-sm font-bold text-slate-900">
              Station Master 2026 (CEN 08/2026) mock
            </span>
            <span className="block text-[11px] leading-snug text-slate-600">
              100 Qs · 120 min · −1/3 ·{' '}
              {SM2026_SECTIONS.map((s) => `${s.name} ${s.count}`).join(' · ')} · no GA section
            </span>
          </span>
        </button>
        {smNote && (
          <p className="mb-2 flex items-start gap-1.5 text-[11px] leading-snug text-amber-700">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {smNote}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={busy}
              onClick={() => run(p.f, p.n, p.title)}
              className="flex min-h-20 flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50"
            >
              <PlayCircle className="h-5 w-5 text-indigo-600" />
              <span className="mt-1 text-sm font-bold text-slate-900">{p.label}</span>
              <span className="text-[11px] text-slate-500">{p.sub}</span>
            </button>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('custom')}
        className="flex w-full flex-col gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-sky-50 p-4 text-left shadow-xs transition hover:border-indigo-400 sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex items-start gap-3">
          <Layers className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <span>
            <span className="block text-sm font-bold text-slate-900">Build your own mock</span>
            <span className="block text-xs leading-relaxed text-slate-600">
              Pick years (e.g. {latest} only or {recent.join('–') || latest}), exact exam shifts, sections, topics,
              number of questions per section, timer and marking — or start from {latest}-focused patterns.
            </span>
          </span>
        </span>
        <span className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white">
          Open Custom Test <ArrowRight className="h-4 w-4" />
        </span>
      </button>
    </div>
  );
};

// ------------------------------------------------------------------ Original papers (exact replay)
const PapersPanel: React.FC<{ index: PyqIndex; busy: boolean; onStart: StartFn }> = ({
  index,
  busy,
  onStart,
}) => {
  const years = useMemo(
    () =>
      Array.from(new Set(index.sittings.map((s) => s.y).filter((y): y is number => Boolean(y)))).sort(
        (a, b) => b - a,
      ),
    [index],
  );
  const [year, setYear] = useState<number>(years[0]);
  const [stage, setStage] = useState<'any' | 'CBT-1' | 'CBT-2'>('any');
  const [practice, setPractice] = useState(false);

  const sittings = useMemo(
    () =>
      index.sittings
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.y === year && (stage === 'any' || s.s === stage))
        .sort((a, b) => a.s.d.localeCompare(b.s.d) || startMinutes(a.s.t) - startMinutes(b.s.t) || (a.s.sh ?? 9) - (b.s.sh ?? 9)),
    [index, year, stage],
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <p className="mb-3 text-xs leading-relaxed text-slate-600">
          Attempt an exam shift exactly as it was set — same questions, same order. Unreadable
          questions were skipped during extraction, so a paper may have fewer than 100/120. Hindi
          versions of 2020–2022 shifts were printed as images and only include the questions whose
          Hindi text could be read reliably.
        </p>
        <FieldLabel>Year</FieldLabel>
        <div className="flex flex-wrap gap-1.5">
          {years.map((y) => (
            <Chip key={y} active={year === y} onClick={() => setYear(y)}>
              {y}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {(['any', 'CBT-1', 'CBT-2'] as const).map((s) => (
            <Chip key={s} active={stage === s} onClick={() => setStage(s)}>
              {s === 'any' ? 'All stages' : s}
            </Chip>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:inline-block" />
          <Chip active={!practice} onClick={() => setPractice(false)}>
            Timed exam
          </Chip>
          <Chip active={practice} onClick={() => setPractice(true)}>
            Practice
          </Chip>
        </div>
      </section>

      <p className="text-xs font-semibold text-slate-500">{sittings.length} exam shifts</p>
      <div className="grid gap-3 md:grid-cols-2">
        {sittings.map(({ s, i }) => {
          const versions = sittingVersions(index, i);
          return (
            <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    <CalendarDays className="h-4 w-4 text-indigo-600" />
                    {formatExamDate(s.d)}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[s.sh ? `Shift ${s.sh}` : '', s.t].filter(Boolean).join(' · ') || 'Shift n/a'}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {s.s && (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                      {s.s}
                    </span>
                  )}
                  {s.lv && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {levelShort(s.lv)}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {versions.map((v) => (
                  <button
                    key={v.paper}
                    type="button"
                    disabled={busy || v.count === 0}
                    onClick={() =>
                      onStart(
                        `${s.s || 'RRB NTPC'} ${formatExamDate(s.d)}${s.sh ? ` Shift ${s.sh}` : ''} (${v.lang})`,
                        index.papers[v.paper].q,
                        { stage: s.s, timed: !practice, negative: !practice, practice, paper: !practice },
                      )
                    }
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <PlayCircle className="h-4 w-4" />
                    {v.lang === 'Hindi' ? 'हिंदी' : v.lang} · {v.count} Qs
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ Most repeated
const RepeatedPanel: React.FC<{
  index: PyqIndex;
  ctx: UserCtx;
  now: number;
  bookmarkedIds: string[];
  syllabus2026Mode: boolean;
  busy: boolean;
  onToggleBookmark: (id: string) => void;
  onStart: StartFn;
}> = ({ index, ctx, now, bookmarkedIds, syllabus2026Mode, busy, onToggleBookmark, onStart }) => {
  const [minRepeat, setMinRepeat] = useState(2);
  const [category, setCategory] = useState<ExamCategory | 'all'>('all');
  const [page, setPage] = useState(0);
  const pool = useMemo(
    () =>
      index.metas
        .filter(
          (m) =>
            m.repeat >= minRepeat &&
            (category === 'all' || m.category === category) &&
            !(syllabus2026Mode && isOutdated(m)),
        )
        .sort((a, b) => b.repeat - a.repeat || b.years[b.years.length - 1] - a.years[a.years.length - 1]),
    [index, minRepeat, category, syllabus2026Mode],
  );
  const pages = Math.ceil(pool.length / PAGE_SIZE);
  const safePage = Math.min(page, Math.max(0, pages - 1));
  const pageIds = pool.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE).map((m) => m.id);
  const { questions, loading, error } = usePyqQuestions(index, pageIds);
  const bookmarks = new Set(bookmarkedIds);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <p className="mb-3 text-xs leading-relaxed text-slate-600">
          Questions RRB has set again in different exam shifts — the highest-value revision list.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[2, 3, 4].map((n) => (
            <Chip
              key={n}
              active={minRepeat === n}
              onClick={() => {
                setMinRepeat(n);
                setPage(0);
              }}
            >
              Asked {n}+ times
            </Chip>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip
            active={category === 'all'}
            onClick={() => {
              setCategory('all');
              setPage(0);
            }}
          >
            All sections
          </Chip>
          {PYQ_CATEGORIES.map((c) => (
            <Chip
              key={c}
              active={category === c}
              onClick={() => {
                setCategory(c);
                setPage(0);
              }}
            >
              {SHORT_CAT[c]}
            </Chip>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={() =>
              onStart(`Repeated PYQs (${minRepeat}+ times) Practice`, pool.slice(0, 100).map((m) => m.id), {
                stage: 'any',
                timed: false,
                negative: false,
                practice: true,
              })
            }
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-bold text-indigo-700 disabled:opacity-50"
          >
            Practice these ({Math.min(100, pool.length)})
          </button>
          <button
            type="button"
            disabled={busy || pool.length === 0}
            onClick={() =>
              onStart(
                `Repeated PYQs (${minRepeat}+ times) Mock`,
                pickPyqIds(fresh(pool, ctx), 100, 'random', [], false),
                { stage: 'any', timed: true, negative: true, practice: false },
              )
            }
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            <Timer className="h-4 w-4" /> Timed mock ({Math.min(100, fresh(pool, ctx).length)} Qs)
          </button>
        </div>
      </section>

      <p className="text-xs font-semibold text-slate-500">
        {pool.length.toLocaleString('en-IN')} questions
      </p>
      <QuestionList
        questions={questions}
        loading={loading}
        error={error}
        offset={safePage * PAGE_SIZE}
        bookmarks={bookmarks}
        onToggleBookmark={onToggleBookmark}
        attemptOf={(id) => ({ summary: attemptSummary(ctx.log[id]), now, blockedUntil: ctx.recent.get(id) })}
      />
      <Pager page={safePage} pages={pages} onPage={setPage} />
    </div>
  );
};
