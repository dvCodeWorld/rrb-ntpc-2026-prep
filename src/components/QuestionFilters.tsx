import React, { useMemo, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { ExamCategory } from '../types/exam';
import { SYLLABUS } from '../data/syllabus';
import { SM2026_CATEGORIES } from '../data/sm2026Syllabus';
import { CURRENT_PATTERN_FROM, PYQ_CATEGORIES, recentYears, startMinutes, type PyqIndex } from '../utils/pyq';
import { REPEAT_BLOCK_DAYS } from '../utils/attempts';
import {
  currentAffairsLabel,
  repeatLabel,
  SHORT_CAT,
  shortSitting,
  statusLabel,
  topicLabel,
  UNTAGGED,
  type CurrentAffairs,
  type Facets,
  type MyStatus,
  type QFilter,
} from '../utils/questionFilter';
import { toggleIn } from '../utils/pyqHooks';
import { Chip, FieldLabel } from './pyqUi';

const Group: React.FC<{
  title: string;
  active: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, active, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-slate-100 py-3 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-9 w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
          {title}
          {active > 0 && (
            <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">{active}</span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-2 space-y-3">{children}</div>}
    </section>
  );
};

const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

export const QuestionFilters: React.FC<{
  index: PyqIndex;
  filter: QFilter;
  onChange: (f: QFilter) => void;
  facets: Facets | null;
  /** show the "hide last 6 days" checkbox (the Custom Test page has its own) */
  showHideRecent?: boolean;
  /** offer the RRB NTPC / Station Master 2026 switch (All Questions page) */
  showExam?: boolean;
  /**
   * Only offer options that occur in this set of questions (e.g. the saved list): an option with no
   * question behind it is hidden unless it is already selected. Counts still follow `facets`.
   */
  limit?: { facets: Facets; shifts: Set<number> } | null;
}> = ({ index, filter: f, onChange, facets, showHideRecent = true, showExam = false, limit = null }) => {
  const set = (patch: Partial<QFilter>) => onChange({ ...f, ...patch });
  const sm = f.exam === 'sm';
  const [shiftQuery, setShiftQuery] = useState('');
  const [shiftsOpen, setShiftsOpen] = useState(f.sittings.length > 0);

  /** Is this option worth showing? Always without a limit, or when it is already selected. */
  const offer = <K,>(map: Map<K, number> | undefined, key: K, selected: boolean) =>
    !limit || selected || (map?.get(key) ?? 0) > 0;
  const lf = limit?.facets;

  const latest = index.years[index.years.length - 1];
  const recent = recentYears(index);
  const yearsDesc = [...index.years].sort((a, b) => b - a).filter((y) => offer(lf?.years, y, f.years.includes(y)));
  const allRanges: Array<{ label: string; years: number[] }> = [
    { label: 'All years', years: [] },
    { label: `${latest} only`, years: [latest] },
    ...(recent.length > 1 ? [{ label: `${recent[0]}–${latest}`, years: recent }] : []),
    { label: `2021–${latest}`, years: index.years.filter((y) => y >= 2021) },
  ];
  // with a limit, a range is useful only if it narrows the list without emptying it
  const ranges = limit
    ? allRanges.filter(
        (r) =>
          r.years.length === 0 ||
          sameSet(f.years, r.years) ||
          (r.years.some((y) => (lf?.years.get(y) ?? 0) > 0) && yearsDesc.some((y) => !r.years.includes(y))),
      )
    : allRanges;

  // exam shifts that match the other exam filters, newest first
  const shiftOptions = useMemo(() => {
    const years = new Set(f.years);
    const needle = shiftQuery.trim().toLowerCase();
    return index.sittings
      .map((s, i) => ({ s, i, label: shortSitting(index, i) }))
      .filter(
        ({ s, i, label }) =>
          (years.size === 0 || (s.y !== null && years.has(s.y))) &&
          (f.stage === 'any' || s.s === f.stage) &&
          (f.level === 'any' || s.lv === f.level) &&
          (f.cens.length === 0 || f.cens.includes(s.cen)) &&
          (!limit || limit.shifts.has(i) || f.sittings.includes(i)) &&
          (!needle || label.toLowerCase().includes(needle) || s.d.includes(needle)),
      )
      .sort((a, b) => b.s.d.localeCompare(a.s.d) || startMinutes(a.s.t) - startMinutes(b.s.t));
  }, [index, f.years, f.stage, f.level, f.cens, f.sittings, shiftQuery, limit]);

  const allCens = useMemo(
    () => Array.from(new Set(index.sittings.map((s) => s.cen).filter(Boolean))).sort(),
    [index],
  );
  const cens = allCens.filter((cen) => offer(lf?.cens, cen, f.cens.includes(cen)));

  const topicGroups = useMemo(() => {
    const available = new Set(sm ? index.smTopics : index.topics);
    const examCategories: ExamCategory[] = sm ? SM2026_CATEGORIES : PYQ_CATEGORIES;
    return SYLLABUS.filter(
      (s) => examCategories.includes(s.category) && (f.categories.length === 0 || f.categories.includes(s.category)),
    )
      .map((s) => ({
        category: s.category,
        topics: s.subCategories.filter(
          (t) => available.has(t) && (!limit || f.topics.includes(t) || (limit.facets.topics.get(t) ?? 0) > 0),
        ),
      }))
      .filter((g) => g.topics.length > 0);
  }, [index, sm, f.categories, f.topics, limit]);
  const sections = (sm ? SM2026_CATEGORIES : PYQ_CATEGORIES).filter((cat) =>
    offer(lf?.categories, cat, f.categories.includes(cat)),
  );
  // Station Master topics are strict: a question either has a CEN 08/2026 topic or is not in that pool
  const showUntagged = !sm && offer(lf?.topics, UNTAGGED, f.topics.includes(UNTAGGED));
  // option lists for the smaller groups, trimmed to what the limited set has
  const stages = (['CBT-1', 'CBT-2'] as const).filter((s) => offer(lf?.stage, s, f.stage === s));
  const levels = (['Graduate', 'Undergraduate'] as const).filter((l) => offer(lf?.level, l, f.level === l));
  const langs = (['en', 'hi'] as const).filter((v) => offer(lf?.lang, v, f.paperLang === v));
  const imageKinds = (['with', 'without'] as const).filter((v) => offer(lf?.images, v, f.images === v));
  const repeats = [-1, 2, 3, 4].filter((n) => offer(lf?.repeat, n, f.repeat === n));
  const caKinds = (['only', 'hideOutdated', 'hideAll'] as CurrentAffairs[]).filter((v) =>
    offer(lf?.currentAffairs, v, f.currentAffairs === v),
  );
  const statuses = (['unseen', 'seen', 'wrong', 'everWrong', 'correct', 'skipped', 'recent'] as MyStatus[]).filter(
    (s) => offer(lf?.status, s, f.status === s),
  );
  // a choice between one real option and "Any" filters nothing, so the field is left out
  const worth = (n: number, selected: boolean) => !limit || selected || n > 1;

  const c = <K,>(map: Map<K, number> | undefined, key: K) => (facets ? (map?.get(key) ?? 0) : undefined);

  const examActive =
    (f.years.length ? 1 : 0) + (f.stage !== 'any' ? 1 : 0) + (f.level !== 'any' ? 1 : 0) + (f.cens.length ? 1 : 0);
  const subjectActive = (f.categories.length ? 1 : 0) + (f.topics.length ? 1 : 0);
  const smTotal = index.smPool.length;
  const typeActive =
    (f.paperLang !== 'any' ? 1 : 0) +
    (f.repeat !== 0 ? 1 : 0) +
    (f.currentAffairs !== 'any' ? 1 : 0) +
    (f.images !== 'any' ? 1 : 0) +
    (f.cleanText ? 1 : 0) +
    (f.withExplanation ? 1 : 0);
  // the saved view always has bookmarkedOnly on, so it is not counted there
  const progressActive =
    (f.status !== 'any' ? 1 : 0) + (f.bookmarkedOnly && !limit ? 1 : 0) + (showHideRecent && f.hideRecent ? 1 : 0);

  const showLang = worth(langs.length, f.paperLang !== 'any');
  const showImages = worth(imageKinds.length, f.images !== 'any');
  const showRepeat = worth(repeats.length, f.repeat !== 0);
  const showCa = (!limit || f.currentAffairs !== 'any' || (lf?.currentAffairs.get('only') ?? 0) > 0);
  const showClean = (!limit || f.cleanText || ((lf?.content.clean ?? 0) > 0 && (lf?.content.clean ?? 0) < (lf?.base.content ?? 0)));
  const showExpl = (!limit || f.withExplanation || ((lf?.content.explained ?? 0) > 0 && (lf?.content.explained ?? 0) < (lf?.base.content ?? 0)));
  const showType = showLang || showImages || showRepeat || showCa || showClean || showExpl;
  const showStatus = worth(statuses.length, f.status !== 'any');

  return (
    <div>
      {showExam && (
        <Group title="Exam" active={sm ? 1 : 0}>
          <div className="flex flex-wrap gap-1.5">
            <Chip
              active={!sm}
              count={index.metas.length}
              onClick={() => set({ exam: 'ntpc', categories: [], topics: [] })}
            >
              RRB NTPC (CBT-1 / CBT-2)
            </Chip>
            <Chip
              active={sm}
              count={smTotal}
              onClick={() => set({ exam: 'sm', categories: [], topics: [] })}
            >
              Station Master 2026
            </Chip>
          </div>
          {sm && (
            <p className="text-[11px] leading-snug text-slate-500">
              CEN 08/2026 syllabus only — Basic Science &amp; Maths, Data Analysis &amp; Interpretation, Logical Capability and
              Mental Reasoning. Hand-checked practice questions plus previous-year questions whose topic is in that
              syllabus (no General Awareness).
            </p>
          )}
        </Group>
      )}
      <Group title="Exam year & paper" active={examActive}>
        {ranges.length > 1 && (
        <div>
          <FieldLabel>Quick range</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {ranges.map((r) => (
              <Chip
                key={r.label}
                active={sameSet(f.years, r.years)}
                onClick={() => set({ years: r.years, sittings: [], yearMatch: r.years.length ? f.yearMatch : 'any' })}
              >
                {r.label}
              </Chip>
            ))}
          </div>
        </div>
        )}
        {worth(yearsDesc.length, f.years.length > 0) && (
        <div>
          <FieldLabel>Asked in year (pick one or many)</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {yearsDesc.map((y) => (
              <Chip
                key={y}
                active={f.years.includes(y)}
                count={c(facets?.years, y)}
                onClick={() => {
                  const years = toggleIn(f.years, y);
                  // keep only shifts of the remaining years
                  const keep = new Set(years);
                  set({
                    years,
                    yearMatch: years.length ? f.yearMatch : 'any',
                    sittings: years.length
                      ? f.sittings.filter((s) => keep.has(index.sittings[s].y ?? -1))
                      : f.sittings,
                  });
                }}
              >
                {y}
              </Chip>
            ))}
          </div>
          {f.years.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                [
                  ['any', f.years.length > 1 ? 'Asked in any of these years' : 'Asked in this year'],
                  ['first', f.years.length > 1 ? 'First asked in these years (new)' : 'First asked this year (new)'],
                  ...(f.years.length > 1 ? [['every', 'Asked in every one of these years'] as const] : []),
                ] as const
              ).map(([v, label]) => (
                <Chip key={v} active={f.yearMatch === v} onClick={() => set({ yearMatch: v })}>
                  {label}
                </Chip>
              ))}
            </div>
          )}
        </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {worth(stages.length, f.stage !== 'any') && (
          <div>
            <FieldLabel>Exam stage</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {(['any', ...stages] as const).map((s) => (
                <Chip
                  key={s}
                  active={f.stage === s}
                  count={s === 'any' ? facets?.base.stage : c(facets?.stage, s)}
                  onClick={() => set({ stage: s, sittings: [] })}
                >
                  {s === 'any' ? 'Any' : s}
                </Chip>
              ))}
            </div>
          </div>
          )}
          {worth(levels.length, f.level !== 'any') && (
          <div>
            <FieldLabel>Level</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {(['any', ...levels] as const).map((l) => (
                <Chip
                  key={l}
                  active={f.level === l}
                  count={l === 'any' ? facets?.base.level : c(facets?.level, l)}
                  onClick={() => set({ level: l, sittings: [] })}
                >
                  {l === 'any' ? 'Any' : l === 'Undergraduate' ? 'Under Graduate' : l}
                </Chip>
              ))}
            </div>
          </div>
          )}
        </div>
        {cens.length > 0 && worth(cens.length, f.cens.length > 0) && (
          <div>
            <FieldLabel>Recruitment notice (CEN)</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={f.cens.length === 0} onClick={() => set({ cens: [], sittings: [] })}>
                Any
              </Chip>
              {cens.map((cen) => (
                <Chip
                  key={cen}
                  active={f.cens.includes(cen)}
                  count={c(facets?.cens, cen)}
                  onClick={() => set({ cens: toggleIn(f.cens, cen), sittings: [] })}
                >
                  {cen}
                </Chip>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Some papers do not print their CEN number.</p>
          </div>
        )}
        <div>
          <button
            type="button"
            onClick={() => setShiftsOpen((o) => !o)}
            aria-expanded={shiftsOpen}
            className="flex min-h-9 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            Exact exam date &amp; shift
            {f.sittings.length > 0 && (
              <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white normal-case">
                {f.sittings.length} selected
              </span>
            )}
            <ChevronDown className={`h-4 w-4 transition ${shiftsOpen ? 'rotate-180' : ''}`} />
          </button>
          {shiftsOpen && (
            <div className="mt-1 rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-2">
                <input
                  type="search"
                  value={shiftQuery}
                  onChange={(e) => setShiftQuery(e.target.value)}
                  placeholder="Find a date, e.g. 16 Mar or 2026-03"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-sm"
                  aria-label="Find exam shift"
                />
                {f.sittings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => set({ sittings: [] })}
                    className="min-h-9 rounded-lg px-2 text-xs font-semibold text-indigo-700"
                  >
                    Clear
                  </button>
                )}
              </div>
              <ul className="max-h-64 overflow-y-auto p-1">
                {shiftOptions.length === 0 && (
                  <li className="p-3 text-center text-xs text-slate-500">No exam shifts match.</li>
                )}
                {shiftOptions.map(({ i, label, s }) => (
                  <li key={i}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-xs text-slate-800 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={f.sittings.includes(i)}
                        onChange={() => set({ sittings: toggleIn(f.sittings, i) })}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="flex-1">{label}</span>
                      {s.cen && <span className="text-[10px] text-slate-400">{s.cen}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Group>

      <Group title={sm ? "Section & CEN 08/2026 topic" : "Section & 2026 topic"} active={subjectActive}>
        {worth(sections.length, f.categories.length > 0) && (
        <div>
          <FieldLabel>Section</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            <Chip
              active={f.categories.length === 0}
              count={facets?.base.categories}
              onClick={() => set({ categories: [], topics: [] })}
            >
              All sections
            </Chip>
            {sections.map((cat) => (
              <Chip
                key={cat}
                active={f.categories.includes(cat)}
                count={c(facets?.categories, cat)}
                onClick={() => {
                  const categories = toggleIn<ExamCategory>(f.categories, cat);
                  const allowed = new Set(
                    SYLLABUS.filter((s) => categories.length === 0 || categories.includes(s.category)).flatMap(
                      (s) => s.subCategories,
                    ),
                  );
                  set({ categories, topics: f.topics.filter((t) => t === UNTAGGED || allowed.has(t)) });
                }}
              >
                {SHORT_CAT[cat]}
              </Chip>
            ))}
          </div>
        </div>
        )}
        {(sm ? index.smTopics.length : index.topics.length) > 0 && (topicGroups.length > 0 || showUntagged) && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel>{sm ? 'CEN 08/2026 syllabus topic (pick one or many)' : '2026 syllabus topic (pick one or many)'}</FieldLabel>
              {f.topics.length > 0 && (
                <button
                  type="button"
                  onClick={() => set({ topics: [] })}
                  className="mb-1.5 text-xs font-semibold text-indigo-700"
                >
                  Clear topics
                </button>
              )}
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {topicGroups.map((g) => (
                <div key={g.category}>
                  <div className="mb-1 text-[11px] font-semibold text-slate-500">{SHORT_CAT[g.category]}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {g.topics.map((t) => (
                      <Chip
                        key={t}
                        active={f.topics.includes(t)}
                        count={c(facets?.topics, t)}
                        onClick={() => set({ topics: toggleIn(f.topics, t) })}
                      >
                        {t}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
              {showUntagged && (
              <div className="flex flex-wrap gap-1.5">
                <Chip
                  active={f.topics.includes(UNTAGGED)}
                  count={c(facets?.topics, UNTAGGED)}
                  onClick={() => set({ topics: toggleIn(f.topics, UNTAGGED) })}
                >
                  {topicLabel(UNTAGGED)}
                </Chip>
              </div>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {sm
                ? 'Hand-checked questions are exact; previous-year questions are matched by keywords and only kept when the topic is clearly in the syllabus.'
                : 'Topics are matched by keywords, so a few questions may sit under a neighbouring topic.'}
            </p>
          </div>
        )}
      </Group>

      {showType && (
      <Group title="Question type" active={typeActive}>
        <div className="grid gap-3 sm:grid-cols-2">
          {showLang && (
          <div>
            <FieldLabel>Asked in (paper language)</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['any', 'Any'],
                  ['en', 'English'],
                  ['hi', 'हिंदी'],
                ] as const
              ).filter(([v]) => v === 'any' || (langs as readonly string[]).includes(v)).map(([v, label]) => (
                <Chip
                  key={v}
                  active={f.paperLang === v}
                  count={v === 'any' ? facets?.base.lang : c(facets?.lang, v)}
                  onClick={() => set({ paperLang: v })}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          )}
          {showImages && (
          <div>
            <FieldLabel>Figures</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['any', 'Any'],
                  ['with', 'With diagrams'],
                  ['without', 'Text only'],
                ] as const
              ).filter(([v]) => v === 'any' || (imageKinds as readonly string[]).includes(v)).map(([v, label]) => (
                <Chip
                  key={v}
                  active={f.images === v}
                  count={v === 'any' ? facets?.base.images : c(facets?.images, v)}
                  onClick={() => set({ images: v })}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          )}
        </div>
        {showRepeat && (
        <div>
          <FieldLabel>How often RRB asked it</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {[0, ...repeats].map((n) => (
              <Chip
                key={n}
                active={f.repeat === n}
                count={n === 0 ? facets?.base.repeat : c(facets?.repeat, n)}
                onClick={() => set({ repeat: n })}
              >
                {repeatLabel(n)}
              </Chip>
            ))}
          </div>
        </div>
        )}
        {showCa && (
        <div>
          <FieldLabel>Current affairs</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {(['any', ...caKinds] as CurrentAffairs[]).map((v) => (
              <Chip
                key={v}
                active={f.currentAffairs === v}
                count={v === 'any' ? facets?.base.currentAffairs : c(facets?.currentAffairs, v)}
                onClick={() => set({ currentAffairs: v })}
              >
                {currentAffairsLabel(v)}
              </Chip>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Answers to current-affairs questions asked before {CURRENT_PATTERN_FROM} (office holders, rankings,
            events) may have changed.
          </p>
        </div>
        )}
        <div className="flex flex-col gap-1">
          {showClean && (
          <label className="flex min-h-9 items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={f.cleanText}
              onChange={(e) => set({ cleanText: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300"
            />
            Clean text only (skip questions read by OCR from scans)
            {facets && <span className="text-slate-400">· {facets.content.clean.toLocaleString('en-IN')}</span>}
          </label>
          )}
          {showExpl && (
          <label className="flex min-h-9 items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={f.withExplanation}
              onChange={(e) => set({ withExplanation: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300"
            />
            Only questions with a worked explanation
            {facets && <span className="text-slate-400">· {facets.content.explained.toLocaleString('en-IN')}</span>}
          </label>
          )}
        </div>
      </Group>

      )}
      <Group title="My progress" active={progressActive}>
          {showStatus && (
          <div>
            <FieldLabel>My attempts</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {(['any', ...statuses] as MyStatus[]).map(
                (s) => (
                  <Chip
                    key={s}
                    active={f.status === s}
                    count={s === 'any' ? facets?.base.status : c(facets?.status, s)}
                    onClick={() => set({ status: s })}
                  >
                    {statusLabel(s)}
                  </Chip>
                ),
              )}
            </div>
          </div>
          )}
          {!limit && (
          <label className="flex min-h-9 items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={f.bookmarkedOnly}
              onChange={(e) => set({ bookmarkedOnly: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300"
            />
            Only my saved (bookmarked) questions
            {facets && <span className="text-slate-400">· {facets.saved.toLocaleString('en-IN')}</span>}
          </label>
          )}
          {showHideRecent && (
            <label className="flex min-h-9 items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={f.hideRecent}
                onChange={(e) => set({ hideRecent: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              Hide questions I attempted in the last {REPEAT_BLOCK_DAYS} days
            </label>
          )}
        </Group>
    </div>
  );
};

/** Removable chips for the filters that are on, plus "clear all". */
export const ActiveFilterBar: React.FC<{
  items: Array<{ key: string; label: string; onClear: () => void }>;
  onClearAll: () => void;
}> = ({ items, onClearAll }) => {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          onClick={it.onClear}
          className="inline-flex min-h-8 items-center gap-1 rounded-full bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100"
          aria-label={`Remove filter ${it.label}`}
        >
          {it.label}
          <X className="h-3 w-3" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="min-h-8 rounded-full px-2.5 text-[11px] font-bold text-slate-600 hover:text-slate-900"
      >
        Clear all
      </button>
    </div>
  );
};
