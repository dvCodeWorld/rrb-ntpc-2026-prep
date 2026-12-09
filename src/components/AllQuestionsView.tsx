import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Database, Filter, Layers, LoaderCircle, PlayCircle, Save, Search, X } from 'lucide-react';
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
import { Pager, PyqIndexGate, QuestionList } from './pyqUi';

const VIEW_KEY = 'rrb_all_questions_view_v1';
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
}) => {
  // last used filters, sort, search and page come back from localStorage
  const [view, setView] = useState<ViewState>(() => {
    const v = loadPref(VIEW_KEY, sanitizeView);
    return { ...v, filter: fitFilterToIndex(v.filter, index) };
  });
  const [draft, setDraft] = useState(view.query);
  const [showFilters, setShowFilters] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listTop = useRef<HTMLDivElement>(null);

  useEffect(() => savePref(VIEW_KEY, view), [view]);

  const deferredFilter = useDeferredValue(view.filter);
  const stale = deferredFilter !== view.filter;
  const result = useMemo(() => runFilter(index, deferredFilter, ctx, true), [index, deferredFilter, ctx]);
  const sorted = useMemo(() => sortPool(index, result.pool, view.sort), [index, result.pool, view.sort]);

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
  const searching = Boolean(query) && !idSearch && searchState.loading;

  const update = (patch: Partial<ViewState>) => setView((v) => ({ ...v, ...patch }));
  const setFilter = (filter: QFilter) => update({ filter, page: 0 });
  const goPage = (p: number) => {
    update({ page: p });
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const active = activeFilters(view.filter, index);
  const st = result.facets?.status;
  const attemptOf = (id: string) => ({ summary: attemptSummary(ctx.log[id]), now, blockedUntil: ctx.recent.get(id) });

  const practice = () => {
    const chosen = ids.slice(0, PRACTICE_LIMIT);
    if (chosen.length === 0) return;
    setError(null);
    setBusy('Loading questions…');
    loadPyqQuestions(index, chosen, (d, t) => setBusy(`Loading questions… ${d}/${t}`))
      .then((questions) => {
        setBusy(null);
        onStartTest(
          buildPyqTestConfig({
            title: `${query ? `“${query}” · ` : ''}${filterTitle(view.filter)} Practice (${questions.length} Qs)`,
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
          Every one of the {index.metas.length.toLocaleString('en-IN')} real RRB NTPC questions, with filters for year,
          exam shift, stage, level, section, 2026 topic, language, repeats and your own attempts.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-200">
          <Save className="h-3.5 w-3.5" /> Your filters, sort, search and page are saved on this device and come back
          next time.
        </p>
      </section>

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
            <QuestionFilters index={index} filter={view.filter} onChange={setFilter} facets={result.facets} />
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
              update({ filter: { ...DEFAULT_QFILTER }, query: '', page: 0 });
            }}
          />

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
                  {index.metas.length.toLocaleString('en-IN')} questions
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
            <button
              type="button"
              disabled={result.pool.length === 0}
              onClick={() => onMakeTest(view.filter)}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              <Layers className="h-4 w-4" /> Make a custom test from these filters
            </button>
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

          <div ref={listTop} className="scroll-mt-32">
            <Pager page={page} pages={pages} onPage={goPage} />
          </div>
          <QuestionList
            questions={pageState.questions}
            loading={pageState.loading || searching}
            error={pageState.error ?? (query && !idSearch ? searchState.error : null)}
            offset={page * view.pageSize}
            bookmarks={ctx.bookmarks}
            onToggleBookmark={onToggleBookmark}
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
    </div>
  );
};
