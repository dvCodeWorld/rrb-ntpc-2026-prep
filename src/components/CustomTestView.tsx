import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Layers,
  LoaderCircle,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wand2,
} from 'lucide-react';
import type { Question, TestConfig } from '../types/exam';
import { REPEAT_BLOCK_DAYS } from '../utils/attempts';
import { loadPyqQuestions, PYQ_CATEGORIES, type PyqIndex, type PyqMeta } from '../utils/pyq';
import { SM2026_SECTIONS } from '../data/sm2026Syllabus';
import { loadPref, savePref } from '../utils/prefs';
import {
  activeFilters,
  composeTest,
  DEFAULT_PLAN,
  filterTitle,
  fitFilterToIndex,
  MAX_TEST_QUESTIONS,
  planDurationSeconds,
  planSectionTargets,
  planTestConfig,
  planTotal,
  presetGroups,
  runFilter,
  sanitizePlan,
  SHORT_CAT,
  type Mix,
  type QFilter,
  type QOrder,
  type TestPlan,
  type UserCtx,
} from '../utils/questionFilter';
import { ActiveFilterBar, QuestionFilters } from './QuestionFilters';
import { Chip, FieldLabel, PyqIndexGate } from './pyqUi';

const PLAN_KEY = 'rrb_custom_test_plan_v1';
const PATTERNS_KEY = 'rrb_custom_test_patterns_v1';

interface SavedPattern {
  id: string;
  name: string;
  plan: TestPlan;
}

function sanitizePatterns(raw: unknown): SavedPattern[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === 'object')
    .map((p) => ({
      id: typeof p.id === 'string' ? p.id : `pat_${Math.random().toString(36).slice(2)}`,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 80) : 'My pattern',
      plan: sanitizePlan(p.plan),
    }))
    .slice(0, 30);
}

interface CustomTestViewProps {
  ctx: UserCtx;
  /** filter handed over from the All Questions page */
  seedFilter: QFilter | null;
  onStartTest: (config: TestConfig, questions: Question[]) => void;
  /** Station Master mix: the app builds the mock from this PYQ pool + hand-checked SM questions */
  onStartSm2026: (pool: PyqMeta[], title: string, practice: boolean) => void;
}

export const CustomTestView: React.FC<CustomTestViewProps> = (props) => (
  <PyqIndexGate>{(index) => <CustomTestLoaded {...props} index={index} />}</PyqIndexGate>
);

const MIX_OPTIONS: Array<{ id: Mix; label: string; hint: string }> = [
  { id: 'cbt1', label: 'CBT-1 ratio 40:30:30', hint: 'GA 40% · Maths 30% · Reasoning 30%' },
  { id: 'cbt2', label: 'CBT-2 ratio 50:35:35', hint: 'GA 42% · Maths 29% · Reasoning 29%' },
  { id: 'equal', label: 'Equal sections', hint: 'Same number from each section' },
  { id: 'custom', label: 'My own count per section', hint: 'Type how many from each section' },
  { id: 'random', label: 'Any mix', hint: 'Whatever matches, no section split' },
  {
    id: 'sm2026',
    label: 'Station Master 2026 (CEN 08/2026)',
    hint: `${SM2026_SECTIONS.map((s) => `${s.category} ${s.questions}`).join(' · ')} · syllabus topics only`,
  },
];

const ORDER_OPTIONS: Array<{ id: QOrder; label: string }> = [
  { id: 'section', label: 'Section by section (like the real exam)' },
  { id: 'shuffle', label: 'Fully shuffled' },
  { id: 'repeat', label: 'Most repeated first' },
  { id: 'newest', label: 'Latest exam first' },
];

const CustomTestLoaded: React.FC<CustomTestViewProps & { index: PyqIndex }> = ({
  index,
  ctx,
  seedFilter,
  onStartTest,
  onStartSm2026,
}) => {
  const [plan, setPlan] = useState<TestPlan>(() => {
    const stored = loadPref(PLAN_KEY, (raw) => (raw === null ? null : sanitizePlan(raw)));
    const base = stored ?? { ...DEFAULT_PLAN, filter: { ...DEFAULT_PLAN.filter } };
    const filter = seedFilter ? { ...seedFilter, hideRecent: true } : base.filter;
    return { ...base, name: seedFilter ? '' : base.name, filter: fitFilterToIndex(filter, index) };
  });
  const [patterns, setPatterns] = useState<SavedPattern[]>(() => loadPref(PATTERNS_KEY, sanitizePatterns));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);
  const builderRef = useRef<HTMLDivElement>(null);

  useEffect(() => savePref(PLAN_KEY, plan), [plan]);
  // arriving from All Questions: go straight to the builder that now holds those filters
  useEffect(() => {
    if (seedFilter) builderRef.current?.scrollIntoView({ block: 'start' });
  }, [seedFilter]);
  useEffect(() => savePref(PATTERNS_KEY, patterns), [patterns]);

  const deferredFilter = useDeferredValue(plan.filter);
  const result = useMemo(() => runFilter(index, deferredFilter, ctx, true), [index, deferredFilter, ctx]);
  const stale = deferredFilter !== plan.filter;
  const groups = useMemo(() => presetGroups(index), [index]);
  const presetCounts = useMemo(() => {
    const out = new Map<string, number>();
    for (const g of groups) for (const p of g.presets) out.set(p.id, runFilter(index, p.plan.filter, ctx).pool.length);
    return out;
  }, [groups, index, ctx]);
  const totals = useMemo(
    () => ({ blocked: ctx.recent.size, attempted: Object.keys(ctx.log).length }),
    [ctx],
  );

  const setFilter = (filter: QFilter) => setPlan((p) => ({ ...p, filter }));
  const patch = (x: Partial<TestPlan>) => setPlan((p) => ({ ...p, ...x }));

  const start = (p: TestPlan) => {
    const composed = composeTest(index, p, ctx);
    if (p.mix === 'sm2026' && composed.pool) {
      // the app adds the hand-checked Station Master questions and reports any shortfall itself
      setMessage(null);
      onStartSm2026(composed.pool, p.name.trim() || 'Station Master 2026 (CEN 08/2026) Mock', p.practice);
      return;
    }
    if (composed.ids.length === 0) {
      setMessage({
        tone: 'error',
        text:
          composed.hiddenRecent > 0
            ? `No fresh questions left for these filters — ${composed.hiddenRecent.toLocaleString('en-IN')} matching questions were attempted in the last ${REPEAT_BLOCK_DAYS} days. Widen the filters or allow repeats.`
            : 'No questions match these filters. Remove a filter and try again.',
      });
      return;
    }
    const short = composed.sections.filter((s) => s.got < s.want);
    const total = planTotal(p);
    setMessage(
      short.length || composed.ids.length < total
        ? {
            tone: 'warn',
            text: `Only ${composed.ids.length} of ${total} questions available${
              short.length ? ` (${short.map((s) => `${SHORT_CAT[s.name] ?? s.name} ${s.got}/${s.want}`).join(', ')})` : ''
            }. The test starts with what there is.`,
          }
        : null,
    );
    setBusy('Loading questions…');
    loadPyqQuestions(index, composed.ids, (done, all) => setBusy(`Loading questions… ${done}/${all}`))
      .then((questions) => {
        setBusy(null);
        if (questions.length === 0) {
          setMessage({ tone: 'error', text: 'Could not load these questions.' });
          return;
        }
        const name = p.name.trim() || filterTitle(p.filter);
        onStartTest(planTestConfig(p, `${name} (${questions.length} Qs)`, questions.map((q) => q.id)), questions);
      })
      .catch((err: unknown) => {
        setBusy(null);
        setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Could not load questions.' });
      });
  };

  const customise = (p: TestPlan) => {
    setPlan({ ...p, filter: fitFilterToIndex(p.filter, index) });
    setMessage(null);
    builderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const savePattern = () => {
    const name = plan.name.trim() || filterTitle(plan.filter);
    setPatterns((prev) => [{ id: `pat_${Date.now()}`, name, plan: { ...plan, name } }, ...prev].slice(0, 30));
  };

  const targets = planSectionTargets(plan);
  const total = planTotal(plan);
  const available = result.pool.length;
  const willHave = Math.min(total, available);
  const seconds = willHave > 0 ? planDurationSeconds(plan, willHave) : 0;
  const timeLabel = willHave === 0 ? '—' : seconds ? `${Math.round(seconds / 60)} min` : 'no timer';
  const active = activeFilters(plan.filter, index).filter((a) => a.key !== 'recent');

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-md sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-200 ring-1 ring-white/15">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Focus on the 2026 exam
        </div>
        <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">Custom Test Builder</h1>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
          Make any test from {index.metas.length.toLocaleString('en-IN')} real RRB questions: pick the years, exam
          shifts, sections, topics and number of questions — or start from a ready-made pattern.
        </p>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100 ring-1 ring-emerald-300/30">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>
            No repeats: a question you attempted is kept out of new tests for {REPEAT_BLOCK_DAYS} days.{' '}
            <strong>{totals.blocked.toLocaleString('en-IN')}</strong> questions are resting right now ·{' '}
            {totals.attempted.toLocaleString('en-IN')} attempted in total. Saved on this device only.
          </span>
        </div>
      </section>

      {(busy || message) && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
            busy
              ? 'bg-indigo-50 text-indigo-800'
              : message?.tone === 'warn'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-rose-50 text-rose-700'
          }`}
        >
          {busy ? (
            <LoaderCircle className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          {busy ?? message?.text}
        </div>
      )}

      {/* Ready-made patterns */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Wand2 className="h-5 w-5 text-indigo-600" /> Ready-made patterns
        </h2>
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{g.title}</h3>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {g.presets.map((p) => {
                const n = presetCounts.get(p.id) ?? 0;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{p.label}</div>
                      <div className="text-[11px] leading-snug text-slate-500">{p.sub}</div>
                      <div className={`mt-1 text-[11px] font-semibold ${n > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {n.toLocaleString('en-IN')} fresh questions available
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={Boolean(busy) || n === 0}
                        onClick={() => start(p.plan)}
                        className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <PlayCircle className="h-4 w-4" /> Start
                      </button>
                      <button
                        type="button"
                        onClick={() => customise(p.plan)}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <SlidersHorizontal className="h-4 w-4" /> Customise
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {patterns.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
            <BookmarkPlus className="h-5 w-5 text-indigo-600" /> My saved patterns
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {patterns.map((p) => (
              <div key={p.id} className="flex flex-col gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">{p.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {planTotal(p.plan)} Qs · {p.plan.practice ? 'practice' : 'timed exam'} ·{' '}
                    {activeFilters(p.plan.filter, index)
                      .map((a) => a.label)
                      .join(' · ') || 'all questions'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => start(p.plan)}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <PlayCircle className="h-4 w-4" /> Start
                  </button>
                  <button
                    type="button"
                    onClick={() => customise(p.plan)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                  >
                    <SlidersHorizontal className="h-4 w-4" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatterns((prev) => prev.filter((x) => x.id !== p.id))}
                    className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-500 hover:text-rose-600"
                    aria-label={`Delete pattern ${p.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Builder */}
      <div ref={builderRef} className="scroll-mt-32">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Layers className="h-5 w-5 text-indigo-600" /> Build your own test
        </h2>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-2xl border border-slate-200 bg-white px-4 py-1 shadow-xs sm:px-5">
            <div className="border-b border-slate-100 py-3">
              <p className="text-xs text-slate-600">
                Step 1 — choose <strong>which questions</strong>. Numbers on each option show how many questions it
                would give with your other choices.
              </p>
              {seedFilter && (
                <p className="mt-2 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-800">
                  Loaded the filters you picked on All Questions.
                </p>
              )}
              {active.length > 0 && (
                <div className="mt-2">
                  <ActiveFilterBar
                    items={active.map((a) => ({ key: a.key, label: a.label, onClear: () => setFilter(a.clear(plan.filter)) }))}
                    onClearAll={() => setFilter({ ...DEFAULT_PLAN.filter, paperLang: plan.filter.paperLang, hideRecent: plan.filter.hideRecent })}
                  />
                </div>
              )}
            </div>
            <QuestionFilters
              index={index}
              filter={plan.filter}
              onChange={setFilter}
              facets={result.facets}
              showHideRecent={false}
            />
          </section>

          <aside className="space-y-3 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:self-start lg:overflow-y-auto lg:pb-1">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="mb-3 text-xs text-slate-600">
                Step 2 — choose <strong>how the test runs</strong>.
              </p>
              <label className="block">
                <FieldLabel>Test name (optional)</FieldLabel>
                <input
                  type="text"
                  value={plan.name}
                  maxLength={80}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder={filterTitle(plan.filter)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-2 text-sm"
                />
              </label>

              <div className="mt-3">
                <FieldLabel>Section mix</FieldLabel>
                <select
                  value={plan.mix}
                  onChange={(e) => patch({ mix: e.target.value as Mix })}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
                  aria-label="Section mix"
                >
                  {MIX_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">{MIX_OPTIONS.find((m) => m.id === plan.mix)?.hint}</p>
              </div>

              {plan.mix === 'custom' ? (
                <div className="mt-3 space-y-2">
                  <FieldLabel>Questions per section</FieldLabel>
                  {(targets ?? []).map(({ category }) => {
                    const have = result.facets?.categories.get(category) ?? 0;
                    return (
                      <label key={category} className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-slate-700">
                          {SHORT_CAT[category]}{' '}
                          <span className="text-[11px] text-slate-400">({have.toLocaleString('en-IN')} available)</span>
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={MAX_TEST_QUESTIONS}
                          value={plan.sectionCounts[category] ?? 0}
                          onChange={(e) =>
                            patch({
                              sectionCounts: {
                                ...plan.sectionCounts,
                                [category]: Math.max(0, Math.min(MAX_TEST_QUESTIONS, Number(e.target.value) || 0)),
                              },
                            })
                          }
                          className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-sm"
                          aria-label={`${SHORT_CAT[category]} questions`}
                        />
                      </label>
                    );
                  })}
                  {plan.filter.categories.length > 0 && plan.filter.categories.length < PYQ_CATEGORIES.length && (
                    <p className="text-[11px] text-slate-500">Only the sections picked in the filter are used.</p>
                  )}
                </div>
              ) : plan.mix !== 'sm2026' ? (
                <div className="mt-3">
                  <FieldLabel>Number of questions</FieldLabel>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[10, 25, 50, 100, 120].map((n) => (
                      <Chip key={n} active={plan.count === n} onClick={() => patch({ count: n })}>
                        {n}
                      </Chip>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={MAX_TEST_QUESTIONS}
                      value={plan.count}
                      onChange={(e) =>
                        patch({ count: Math.max(1, Math.min(MAX_TEST_QUESTIONS, Number(e.target.value) || 1)) })
                      }
                      className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-sm"
                      aria-label="Custom number of questions"
                    />
                  </div>
                  {targets && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {targets.map((t) => `${SHORT_CAT[t.category]} ${t.want}`).join(' · ')}
                    </p>
                  )}
                </div>
              ) : null}

              <div className="mt-3">
                <FieldLabel>Question order</FieldLabel>
                <select
                  value={plan.order}
                  onChange={(e) => patch({ order: e.target.value as QOrder })}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
                  aria-label="Question order"
                >
                  {ORDER_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3">
                <FieldLabel>Mode</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  <Chip active={!plan.practice} onClick={() => patch({ practice: false })}>
                    Timed exam
                  </Chip>
                  <Chip active={plan.practice} onClick={() => patch({ practice: true })}>
                    Practice (answers as you go)
                  </Chip>
                </div>
              </div>

              {!plan.practice && (
                <>
                  <div className="mt-3">
                    <FieldLabel>Time</FieldLabel>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Chip active={plan.timing === 'official'} onClick={() => patch({ timing: 'official' })}>
                        Official pace
                      </Chip>
                      <Chip active={plan.timing === 'custom'} onClick={() => patch({ timing: 'custom' })}>
                        My minutes
                      </Chip>
                      <Chip active={plan.timing === 'untimed'} onClick={() => patch({ timing: 'untimed' })}>
                        No timer
                      </Chip>
                      {plan.timing === 'custom' && (
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={plan.minutes}
                          onChange={(e) => patch({ minutes: Math.max(1, Math.min(300, Number(e.target.value) || 1)) })}
                          className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-sm"
                          aria-label="Minutes"
                        />
                      )}
                    </div>
                  </div>
                  <div className="mt-3">
                    <FieldLabel>Negative marking</FieldLabel>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          [3, '−1/3 (RRB)'],
                          [4, '−1/4'],
                          [0, 'None'],
                        ] as const
                      ).map(([v, label]) => (
                        <Chip key={v} active={plan.negative === v} onClick={() => patch({ negative: v })}>
                          {label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">
                <label className="flex min-h-9 items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={plan.filter.hideRecent}
                    onChange={(e) => setFilter({ ...plan.filter, hideRecent: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
                  />
                  No repeats from the last {REPEAT_BLOCK_DAYS} days
                </label>
                <label className="flex min-h-9 items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={plan.unseenFirst}
                    onChange={(e) => patch({ unseenFirst: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Prefer questions I have never seen
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-xs">
              <p className={`text-sm text-slate-700 ${stale ? 'opacity-60' : ''}`}>
                <strong className="text-slate-900">{available.toLocaleString('en-IN')}</strong> questions match
                {result.hiddenRecent > 0 && (
                  <>
                    {' '}
                    · <strong className="text-slate-900">{result.hiddenRecent.toLocaleString('en-IN')}</strong> resting
                    (attempted in last {REPEAT_BLOCK_DAYS} days)
                  </>
                )}
              </p>
              <p className="mt-1 text-sm text-slate-700">
                Test: <strong className="text-slate-900">{willHave}</strong>
                {willHave < total && <span className="text-amber-700"> of {total} wanted</span>} questions ·{' '}
                {timeLabel}
                {!plan.practice && plan.negative ? ` · −1/${plan.negative}` : ''}
              </p>
              {targets && plan.mix !== 'random' && (
                <ul className="mt-2 space-y-0.5 text-[11px] text-slate-600">
                  {targets.map((t) => {
                    const have = result.facets?.categories.get(t.category) ?? 0;
                    return (
                      <li key={t.category} className={have < t.want ? 'font-semibold text-amber-700' : ''}>
                        {SHORT_CAT[t.category]}: {t.want} wanted · {have.toLocaleString('en-IN')} available
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={Boolean(busy) || available === 0 || total === 0}
                  onClick={() => start(plan)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  <PlayCircle className="h-5 w-5" />
                  Start {plan.practice ? 'practice' : 'test'}
                </button>
                <button
                  type="button"
                  onClick={savePattern}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  <BookmarkPlus className="h-4 w-4" /> Save as my pattern
                </button>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* phones: keep Start in reach while scrolling the filters */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        <p className="text-xs text-slate-700">
          <strong className="text-slate-900">{willHave}</strong> Qs · {timeLabel} ·{' '}
          {available.toLocaleString('en-IN')} match
        </p>
        <button
          type="button"
          disabled={Boolean(busy) || available === 0 || total === 0}
          onClick={() => start(plan)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          <PlayCircle className="h-4 w-4" /> Start
        </button>
      </div>
      <div className="h-14 lg:hidden" aria-hidden="true" />
    </div>
  );
};
