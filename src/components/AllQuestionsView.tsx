import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Database, Filter, Layers, LoaderCircle, PlayCircle, Save, Search, Undo2, X } from 'lucide-react';
import type { Question, TestConfig } from '../types/exam';
import { attemptSummary, REPEAT_BLOCK_DAYS } from '../utils/attempts';
import { buildPyqTestConfig, loadPyqQuestions, type PyqIndex } from '../utils/pyq';
import { loadPref, savePref } from '../utils/prefs';
import {
  activeFilters,
  DEFAULT_QFILTER,
  filterTitle,
  fitFilterToIndex,
  runFilter,
  sanitizeFilter,
  SORT_LABELS,
  sortPool,
  type QFilter,
  type SortKey,
  type UserCtx,
} from '../utils/questionFilter';
import { ActiveFilterBar, QuestionFilters } from './QuestionFilters';
import { usePyqQuestions } from '../utils/pyqHooks';
import { asSmQuestion } from '../utils/sm2026Mock';
import { Pager, PyqIndexGate, QuestionList } from './pyqUi';

const VIEW_KEY = 'rrb_all_questions_view_v1';
/** The Saved tab keeps its own filters, sort, search and page. */
const SAVED_VIEW_KEY = 'rrb_all_questions_saved_view_v1';
const MODE_KEY = 'rrb_all_questions_mode_v1';
type Mode = 'all' | 'saved';
const PAGE_SIZES = [10, 20, 50] as const;
const PRACTICE_LIMIT = 100;
/** Text search reads every matching question; above this many, suggest narrowing first. */
const BIG_SEARCH = 15000;

interface ViewState {
  filter: QFilter;
  sort: SortKey;
  query: string;
  page: number;
  pageSize: number;
}

function sanitizeView(raw: unknown): ViewState {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    filter: r.filter ? sanitizeFilter(r.filter) : { ...DEFAULT_QFILTER },
    sort: typeof r.sort === 'string' && r.sort in SORT_LABELS ? (r.sort as SortKey) : 'newest',
    query: typeof r.query === 'string' ? r.query.slice(0, 120) : '',
    page: typeof r.page === 'number' && r.page >= 0 ? Math.floor(r.page) : 0,
    pageSize:
      typeof r.pageSize === 'number' && (PAGE_SIZES as readonly number[]).includes(r.pageSize) ? r.pageSize : 20,
  };
}

interface AllQuestionsViewProps {
  ctx: UserCtx;
  now: number;
  onToggleBookmark: (id: string) => void;
  onStartTest: (config: TestConfig, questions: Question[]) => void;
  /** open the Custom Test builder with these filters */
  onMakeTest: (filter: QFilter) => void;
  /** start the full Station Master CEN 08/2026 mock */
  onStartSm2026: () => void;
}

export const AllQuestionsView: React.FC<AllQuestionsViewProps> = (props) => (
  <PyqIndexGate>{(index) => <AllQuestionsLoaded {...props} index={index} />}</PyqIndexGate>
);

const AllQuestionsLoaded: React.FC<AllQuestionsViewProps & { index: PyqIndex }> = ({
  index,
  ctx,
  now,
  onToggleBookmark,
  onStartTest,
  onMakeTest,
  onStartSm2026,
}) => {
  // last used tab, filters, sort, search and page come back from localStorage
  const [mode, setMode] = useState<Mode>(() => loadPref(MODE_KEY, (r) => (r === 'saved' ? 'saved' : 'all')));
  const [views, setViews] = useState<Record<Mode, ViewState>>(() => {
    const all = loadPref(VIEW_KEY, sanitizeView);
    const saved = loadPref(SAVED_VIEW_KEY, sanitizeView);
    return {
      all: { ...all, filter: fitFilterToIndex(all.filter, index) },
      saved: { ...saved, filter: { ...fitFilterToIndex(saved.filter, index), bookmarkedOnly: true } },
    };
  });
  const view = views[mode];
  const setView = (fn: (v: ViewState) => ViewState) => setViews((vs) => ({ ...vs, [mode]: fn(vs[mode]) }));
  const [draft, setDraft] = useState(view.query);
  // last question taken off the saved list here, so a mis-tap can be undone
  const [removed, setRemoved] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listTop = useRef<HTMLDivElement>(null);

  useEffect(() => savePref(VIEW_KEY, views.all), [views.all]);
  useEffect(() => savePref(SAVED_VIEW_KEY, views.saved), [views.saved]);
  useEffect(() => savePref(MODE_KEY, mode), [mode]);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setDraft(views[m].query);
    setRemoved(null);
  };
  const toggleBookmark = (id: string) => {
    if (mode === 'saved') setRemoved(ctx.bookmarks.has(id) ? id : null);
    onToggleBookmark(id);
  };

  // what the saved list holds, so its filters offer only options that have saved questions
  const savedCount = ctx.bookmarks.size;
  // saved questions per exam (a Station Master PYQ with a CEN 08/2026 topic counts in both)
  const smIds = useMemo(() => new Set(index.smPool.map((m) => m.id)), [index]);
  const savedSplit = useMemo(() => {
    let ntpc = 0;
    let station = 0;
    for (const id of ctx.bookmarks) {
      if (index.byId.has(id)) ntpc += 1;
      if (smIds.has(id)) station += 1;
    }
    return { ntpc, sm: station };
  }, [ctx.bookmarks, index, smIds]);
  const savedLimit = useMemo(() => {
    if (mode !== 'saved') return null;
    const r = runFilter(index, { ...DEFAULT_QFILTER, exam: views.saved.filter.exam, bookmarkedOnly: true }, ctx, true);
    const shifts = new Set<number>();
    for (const m of r.pool) for (const s of m.sittings) shifts.add(s);
    return r.facets ? { facets: r.facets, shifts } : null;
  }, [mode, index, ctx, views.saved.filter.exam]);

  const deferredFilter = useDeferredValue(view.filter);
  const stale = deferredFilter !== view.filter;
  const result = useMemo(() => runFilter(index, deferredFilter, ctx, true), [index, deferredFilter, ctx]);
  const sm = view.filter.exam === 'sm';
  const sorted = useMemo(
    () => sortPool(index, result.pool, view.sort, deferredFilter.exam),
    [index, result.pool, view.sort, deferredFilter.exam],
  );
  // size of the bank in the chosen exam
  const bankSize = sm ? index.smPool.length : index.metas.length;

  // search: question id prefix, or words in the question / options
  const query = view.query.trim();
  const idSearch = /^pyq_/i.test(query);
  const textSearchIds = useMemo(
    () => (query && !idSearch ? sorted.map((m) => m.id) : []),
    [query, idSearch, sorted],
  );
  const searchState = usePyqQuestions(index, textSearchIds);
  const matches = useMemo(() => {
    if (!query) return null;
    const needle = query.toLowerCase();
    if (idSearch) return sorted.filter((m) => m.id.toLowerCase().startsWith(needle)).map((m) => m.id);
    return searchState.questions
      // both languages, so "संविधान" and "Constitution" find the same questions
      .filter((q) =>
        [q.question, q.questionHi, q.passage, q.passageHi, ...q.options, ...(q.optionsHi ?? [])].some((t) =>
          (t ?? '').toLowerCase().includes(needle),
        ),
      )
      .map((q) => q.id);
  }, [query, idSearch, sorted, searchState.questions]);

  const ids = useMemo(() => matches ?? sorted.map((m) => m.id), [matches, sorted]);
  const total = ids.length;
  const pages = Math.max(1, Math.ceil(total / view.pageSize));
  const page = Math.min(view.page, pages - 1);
  const pageIds = useMemo(
    () => ids.slice(page * view.pageSize, page * view.pageSize + view.pageSize),
    [ids, page, view.pageSize],
  );
  const pageState = usePyqQuestions(index, pageIds);
  const pageQuestions = useMemo(
    () => (sm ? pageState.questions.map((q) => asSmQuestion(q) ?? q) : pageState.questions),
    [sm, pageState.questions],
  );
  const searching = Boolean(query) && !idSearch && searchState.loading;

  const update = (patch: Partial<ViewState>) => setView((v) => ({ ...v, ...patch }));
  // the Saved tab always stays on saved questions
  const setFilter = (filter: QFilter) =>
    update({
      filter: mode === 'saved' ? { ...filter, bookmarkedOnly: true } : filter,
      page: 0,
      // Station Master reads best by section and topic; NTPC by latest exam
      ...(filter.exam !== view.filter.exam ? { sort: filter.exam === 'sm' ? ('topic' as SortKey) : ('newest' as SortKey) } : {}),
    });
  const goPage = (p: number) => {
    update({ page: p });
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const active = activeFilters(view.filter, index).filter((a) => !(mode === 'saved' && a.key === 'saved'));
  const st = result.facets?.status;
  const attemptOf = (id: string) => ({ summary: attemptSummary(ctx.log[id]), now, blockedUntil: ctx.recent.get(id) });

  const practice = () => {
    const chosen = ids.slice(0, PRACTICE_LIMIT);
    if (chosen.length === 0) return;
    setError(null);
    setBusy('Loading questions…');
    loadPyqQuestions(index, chosen, (d, t) => setBusy(`Loading questions… ${d}/${t}`))
      .then((loaded) => {
        setBusy(null);
        const questions = sm ? loaded.map((q) => asSmQuestion(q) ?? q) : loaded;
        onStartTest(
          buildPyqTestConfig({
            title: `${mode === 'saved' ? 'Saved · ' : ''}${query ? `“${query}” · ` : ''}${filterTitle(view.filter)} Practice (${questions.length} Qs)`,
            questionIds: questions.map((q) => q.id),
            stage: view.filter.stage,
            timed: false,
            negative: false,
            practice: true,
          }),
          questions,
        );
      })
      .catch((err: unknown) => {
        setBusy(null);
        setError(err instanceof Error ? err.message : 'Could not load questions.');
      });
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-md sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-200 ring-1 ring-white/15">
          <Database className="h-3.5 w-3.5 text-amber-400" /> Complete question bank
        </div>
        <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">All Questions</h1>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
          {sm ? (
            <>
              The {index.smPool.length.toLocaleString('en-IN')} questions that fit the Station Master CEN 08/2026 syllabus —
              hand-checked practice questions plus matching previous-year ones — with filters for section, topic, year,
              repeats and your own attempts.
            </>
          ) : (
            <>
              Every one of the {index.metas.length.toLocaleString('en-IN')} real RRB NTPC questions, with filters for
              year, exam shift, stage, level, section, 2026 topic, language, repeats and your own attempts. Switch the
              exam to <strong>Station Master 2026</strong> in the filters for its own sections and topics.
            </>
          )}
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-200">
          <Save className="h-3.5 w-3.5" /> Your filters, sort, search and page are saved on this device and come back
          next time.
        </p>
      </section>

      <div role="tablist" aria-label="Which questions" className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-xs sm:inline-grid sm:w-auto">
        {(
          [
            ['all', <Database key="i" className="h-4 w-4" />, sm ? 'All Station Master questions' : 'All questions', bankSize],
            ['saved', <Bookmark key="i" className={`h-4 w-4 ${mode === 'saved' ? 'fill-current' : ''}`} />, 'Saved for revision', savedCount],
          ] as const
        ).map(([m, icon, label, n]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
              mode === m
                ? m === 'saved'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {icon}
            <span>{label}</span>
            <span
              className={`rounded-md px-1.5 text-[11px] tabular-nums ${mode === m ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}
            >
              {n.toLocaleString('en-IN')}
            </span>
          </button>
        ))}
      </div>

      {mode === 'saved' && savedCount === 0 && !removed ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-8 text-center">
          <Bookmark className="h-8 w-8 text-amber-500" />
          <p className="text-sm font-bold text-slate-900">No saved questions yet</p>
          <p className="max-w-md text-xs leading-relaxed text-slate-600">
            Tap <strong>Save</strong> on any question to keep it here for revision. Your saved questions stay on this
            device, and the filters here only show the years, sections and topics you have saved.
          </p>
          <button
            type="button"
            onClick={() => switchMode('all')}
            className="mt-1 inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white"
          >
            <Database className="h-4 w-4" /> Browse all questions
          </button>
        </div>
      ) : (
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            className="mb-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 shadow-xs lg:hidden"
          >
            {showFilters ? <X className="h-4 w-4" /> : <Filter className="h-4 w-4" />}
            {showFilters ? 'Hide filters' : `Filters${active.length ? ` (${active.length} on)` : ''}`}
          </button>
          <aside
            className={`${showFilters ? 'block' : 'hidden'} rounded-2xl border border-slate-200 bg-white px-4 py-1 shadow-xs lg:sticky lg:top-32 lg:block lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto`}
          >
            {mode === 'saved' && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-snug text-amber-900">
                Only filters that match your {savedCount.toLocaleString('en-IN')} saved questions are shown.
              </p>
            )}
            <QuestionFilters
              index={index}
              filter={view.filter}
              onChange={setFilter}
              facets={result.facets}
              limit={savedLimit}
              showExam
            />
          </aside>
        </div>

        <div className="min-w-0 space-y-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              update({ query: draft.trim(), page: 0 });
            }}
          >
            <input
              type="search"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!e.target.value) update({ query: '', page: 0 });
              }}
              placeholder="Search words or a question id, e.g. Kavach, ratio, संविधान"
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-indigo-600 focus:outline-none"
              aria-label="Search questions"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </form>
          {query && !idSearch && result.pool.length > BIG_SEARCH && (
            <p className="text-[11px] text-amber-700">
              Searching reads the text of all {result.pool.length.toLocaleString('en-IN')} matching questions — pick a
              year or section first for a faster search.
            </p>
          )}

          <ActiveFilterBar
            items={[
              ...(query ? [{ key: 'q', label: `Search: “${query}”`, onClear: () => { setDraft(''); update({ query: '', page: 0 }); } }] : []),
              ...active.map((a) => ({ key: a.key, label: a.label, onClear: () => setFilter(a.clear(view.filter)) })),
            ]}
            onClearAll={() => {
              setDraft('');
              update({
                filter: { ...DEFAULT_QFILTER, exam: view.filter.exam, bookmarkedOnly: mode === 'saved' }, // stay in the chosen exam and on the saved list
                query: '',
                page: 0,
              });
            }}
          />

          {mode === 'saved' && (sm ? savedSplit.ntpc : savedSplit.sm) > 0 && (
            <p className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
              You also saved {(sm ? savedSplit.ntpc : savedSplit.sm).toLocaleString('en-IN')}{' '}
              {sm ? 'RRB NTPC' : 'Station Master'} questions.
              <button
                type="button"
                onClick={() => setFilter({ ...view.filter, exam: sm ? 'ntpc' : 'sm', categories: [], topics: [] })}
                className="font-bold underline"
              >
                Show them
              </button>
            </p>
          )}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className={`text-sm text-slate-700 ${stale ? 'opacity-60' : ''}`}>
              {searching ? (
                <span className="inline-flex items-center gap-1.5">
                  <LoaderCircle className="h-4 w-4 animate-spin text-indigo-600" /> Searching…
                </span>
              ) : (
                <>
                  <strong className="text-slate-900">{total.toLocaleString('en-IN')}</strong>
                  {' of '}
                  {mode === 'saved'
                    ? `${(sm ? savedSplit.sm : savedSplit.ntpc).toLocaleString('en-IN')} saved ${sm ? 'Station Master' : 'NTPC'} questions`
                    : `${bankSize.toLocaleString('en-IN')} ${sm ? 'Station Master questions' : 'questions'}`}
                </>
              )}
              {view.filter.status === 'any' && st && !query && (
                <div className="mt-0.5 text-[11px] text-slate-500">
                  You attempted {(st.get('seen') ?? 0).toLocaleString('en-IN')} · correct last time{' '}
                  {(st.get('correct') ?? 0).toLocaleString('en-IN')} · wrong last time{' '}
                  {(st.get('wrong') ?? 0).toLocaleString('en-IN')} · never attempted{' '}
                  {(st.get('unseen') ?? 0).toLocaleString('en-IN')}
                  {result.hiddenRecent > 0 &&
                    ` · ${result.hiddenRecent.toLocaleString('en-IN')} hidden (last ${REPEAT_BLOCK_DAYS} days)`}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={view.sort}
                onChange={(e) => update({ sort: e.target.value as SortKey, page: 0 })}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                aria-label="Sort questions"
              >
                {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                  <option key={k} value={k}>
                    {SORT_LABELS[k]}
                  </option>
                ))}
              </select>
              <select
                value={view.pageSize}
                onChange={(e) => update({ pageSize: Number(e.target.value), page: 0 })}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                aria-label="Questions per page"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n} per page
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={Boolean(busy) || total === 0 || searching}
              onClick={practice}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-bold text-indigo-700 disabled:opacity-50"
            >
              <PlayCircle className="h-4 w-4" /> Practice these ({Math.min(PRACTICE_LIMIT, total)})
            </button>
            {sm ? (
              <button
                type="button"
                onClick={onStartSm2026}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white"
              >
                <Layers className="h-4 w-4" /> Take the full Station Master 2026 mock
              </button>
            ) : (
              <button
                type="button"
                disabled={result.pool.length === 0}
                onClick={() => onMakeTest(view.filter)}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                <Layers className="h-4 w-4" /> Make a custom test from these filters
              </button>
            )}
          </div>
          {(busy || error) && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
                busy ? 'bg-indigo-50 text-indigo-800' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {busy ?? error}
            </div>
          )}

          {removed && mode === 'saved' && !ctx.bookmarks.has(removed) && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white"
            >
              <span>Removed from saved questions.</span>
              <button
                type="button"
                onClick={() => {
                  onToggleBookmark(removed);
                  setRemoved(null);
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-bold hover:bg-white/25"
              >
                <Undo2 className="h-4 w-4" /> Undo
              </button>
            </div>
          )}
          <div ref={listTop} className="scroll-mt-32">
            <Pager page={page} pages={pages} onPage={goPage} />
          </div>
          <QuestionList
            questions={pageQuestions}
            loading={pageState.loading || searching}
            error={pageState.error ?? (query && !idSearch ? searchState.error : null)}
            offset={page * view.pageSize}
            bookmarks={ctx.bookmarks}
            onToggleBookmark={toggleBookmark}
            attemptOf={attemptOf}
          />
          <Pager page={page} pages={pages} onPage={goPage} />
          {pages > 5 && (
            <form
              className="flex items-center justify-center gap-2 text-xs text-slate-600"
              onSubmit={(e) => {
                e.preventDefault();
                const input = (e.currentTarget.elements.namedItem('jump') as HTMLInputElement | null)?.value;
                const n = Math.max(1, Math.min(pages, Number(input) || 1));
                goPage(n - 1);
              }}
            >
              Go to page
              <input
                name="jump"
                type="number"
                min={1}
                max={pages}
                defaultValue={page + 1}
                key={page}
                className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-sm"
                aria-label="Page number"
              />
              <button type="submit" className="min-h-9 rounded-lg bg-slate-900 px-3 font-semibold text-white">
                Go
              </button>
            </form>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
