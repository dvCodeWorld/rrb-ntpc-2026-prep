import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  History,
  Lightbulb,
  LoaderCircle,
  MinusCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { Question } from '../types/exam';
import { availableAgainLabel, daysAgoLabel, type AttemptSummary } from '../utils/attempts';
import { loadPyqIndex, type PyqIndex } from '../utils/pyq';
import { AskedInChips, ImageList, PassageBlock, SourceNotes } from './QuestionExtras';
import { QuestionFigures, QuestionNote } from './DataFigure';
import { isSmCategory } from '../data/sm2026Syllabus';
import { BiText } from './LangText';
import { langString, useLanguage } from '../utils/language';
import { tricksFor, type Trick } from '../data/tricks';

// ------------------------------------------------------------------ small controls
export const Chip: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count?: number;
  disabled?: boolean;
}> = ({ active, onClick, children, count, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={active}
    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      active
        ? 'bg-indigo-600 text-white shadow-xs'
        : `bg-slate-100 text-slate-700 hover:bg-slate-200 ${count === 0 ? 'opacity-50' : ''}`
    }`}
  >
    {children}
    {count !== undefined && (
      <span
        className={`rounded px-1 text-[10px] font-bold tabular-nums ${
          active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
        }`}
      >
        {count.toLocaleString('en-IN')}
      </span>
    )}
  </button>
);

export const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">{children}</div>
);

export const Pager: React.FC<{ page: number; pages: number; onPage: (p: number) => void }> = ({
  page,
  pages,
  onPage,
}) => {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" /> Prev
      </button>
      <span className="text-xs font-medium text-slate-600">
        Page {(page + 1).toLocaleString('en-IN')} of {pages.toLocaleString('en-IN')}
      </span>
      <button
        type="button"
        disabled={page >= pages - 1}
        onClick={() => onPage(page + 1)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-40"
      >
        Next <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};

// ------------------------------------------------------------------ loading
/** Load the PYQ index, showing a spinner / retry until it is ready. */
export const PyqIndexGate: React.FC<{ children: (index: PyqIndex) => React.ReactNode }> = ({ children }) => {
  const [index, setIndex] = useState<PyqIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    loadPyqIndex()
      .then((ix) => {
        if (alive) setIndex(ix);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load the question bank.');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  if (index) return <>{children(index)}</>;
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-center">
      {error ? (
        <>
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((a) => a + 1);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </>
      ) : (
        <>
          <LoaderCircle className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium text-slate-600">Loading 49,000+ previous-year questions…</p>
        </>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ my attempt history on a question
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const AttemptTags: React.FC<{
  summary: AttemptSummary | null;
  now: number;
  /** time this question is allowed back into generated tests (6-day rule) */
  blockedUntil?: number;
}> = ({ summary, now, blockedUntil }) => {
  if (!summary) {
    return (
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
          <History className="h-3 w-3" /> Not attempted yet
        </span>
      </div>
    );
  }
  const lastText =
    summary.lastResult === 1 ? 'answered correctly' : summary.lastResult === 0 ? 'answered wrong' : 'left unanswered';
  const lastTone =
    summary.lastResult === 1
      ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
      : summary.lastResult === 0
        ? 'bg-rose-50 text-rose-800 ring-rose-200'
        : 'bg-amber-50 text-amber-800 ring-amber-200';
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Your attempts">
      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-800 ring-1 ring-indigo-200">
        <History className="h-3 w-3" /> You attempted {times(summary.total)}
      </span>
      {summary.correct > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3 w-3" /> Correct {times(summary.correct)}
        </span>
      )}
      {summary.wrong > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200">
          <XCircle className="h-3 w-3" /> Wrong {times(summary.wrong)}
        </span>
      )}
      {summary.skipped > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
          <MinusCircle className="h-3 w-3" /> Left {times(summary.skipped)}
        </span>
      )}
      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${lastTone}`}>
        Last time: {lastText} · {daysAgoLabel(summary.last, now)}
      </span>
      {blockedUntil !== undefined && blockedUntil > now && (
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
          <Clock className="h-3 w-3" /> Back in tests {availableAgainLabel(blockedUntil, now)}
        </span>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ solving tricks
/** Exam shortcuts for a Maths / Reasoning question (2025-2026 papers), shown with the answer. */
export const TrickBox: React.FC<{ tricks: Trick[] }> = ({ tricks }) => {
  if (tricks.length === 0) return null;
  return (
    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-slate-800">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
        <Lightbulb className="h-3.5 w-3.5" /> Shortcut trick · शॉर्टकट ट्रिक
      </div>
      <div className="space-y-2.5">
        {tricks.map((t) => (
          <section key={t.id}>
            <BiText
              en={t.title[0]}
              hi={t.title[1]}
              className="font-bold text-slate-900"
              subClassName="font-semibold text-slate-600"
            />
            <ul className="mt-1 list-disc space-y-1 pl-4 marker:text-amber-500">
              {t.steps.map(([en, hi]) => (
                <li key={en}>
                  <BiText inline en={en} hi={hi} subClassName="text-slate-500" />
                </li>
              ))}
            </ul>
            {t.example && (
              <div className="mt-1.5 rounded-md bg-white/70 px-2 py-1.5 font-mono text-[11px] text-slate-700 ring-1 ring-amber-100">
                <BiText inline en={`e.g. ${t.example[0]}`} hi={`उदा. ${t.example[1]}`} subClassName="text-slate-500" />
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ question card
/** One previous-year question with its answer hidden until asked, plus where it was asked. */
export const PyqQuestionCard: React.FC<{
  q: Question;
  number: number;
  bookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  /** pass to show "you attempted…" tags */
  attempt?: { summary: AttemptSummary | null; now: number; blockedUntil?: number };
}> = ({ q, number, bookmarked, onToggleBookmark, attempt }) => {
  const language = useLanguage();
  const [show, setShow] = useState(false);
  // option the reader tapped to check themselves (not saved, does not count as a test attempt)
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
            #{number.toLocaleString('en-IN')}
          </span>
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
            {q.category}
          </span>
          {isSmCategory(q.category) ? (
            <>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {q.subCategory}
              </span>
              {!q.source && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  Hand-checked practice question
                </span>
              )}
            </>
          ) : (
            q.source?.topic2026 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {q.source.topic2026}
              </span>
            )
          )}
        </div>
        <button
          type="button"
          onClick={() => onToggleBookmark(q.id)}
          className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold ${
            bookmarked
              ? 'border-amber-300 bg-amber-50 text-amber-700'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${bookmarked ? 'fill-current' : ''}`} />
          {bookmarked ? 'Saved' : 'Save'}
        </button>
      </div>

      {attempt && (
        <div className="mb-2">
          <AttemptTags summary={attempt.summary} now={attempt.now} blockedUntil={attempt.blockedUntil} />
        </div>
      )}
      <AskedInChips source={q.source} />

      <div className="mt-3">
        <PassageBlock passage={q.passage} passageHi={q.passageHi} images={q.passageImages} />
        <QuestionNote note={q.note} noteHi={q.noteHi} />
        <QuestionFigures figures={q.figures} />
        <BiText
          en={q.question}
          hi={q.questionHi}
          className="text-sm font-semibold leading-relaxed text-slate-900 sm:text-base"
          subClassName="mt-1 border-l-2 border-indigo-200 pl-3 text-sm font-medium leading-relaxed text-slate-600"
        />
        <ImageList srcs={q.images} alt="Question figure" />
      </div>

      <ol className="mt-3 space-y-2">
        {q.options.map((opt, i) => {
          const right = opt === q.correctAnswer;
          // green: the correct option once revealed or tapped; red: a wrong option that was tapped
          const isCorrect = right && (show || picked === i);
          const isWrong = !right && picked === i;
          return (
            <li key={opt}>
              <button
                type="button"
                onClick={() => setPicked(i)}
                aria-pressed={picked === i}
                className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-sm transition ${
                  isCorrect
                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-900'
                    : isWrong
                      ? 'border-rose-400 bg-rose-50 font-semibold text-rose-900'
                      : 'border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCorrect
                      ? 'bg-emerald-600 text-white'
                      : isWrong
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="min-w-0 flex-1 pt-0.5 leading-snug">
                  <BiText inline en={opt} hi={q.optionsHi?.[i]} subClassName="font-normal text-slate-500" />
                  <ImageList srcs={q.optionImages?.[i]} alt={`Option ${i + 1}`} link={false} />
                </span>
                {isCorrect && picked === i && (
                  <span className="shrink-0 pt-0.5 text-xs font-bold text-emerald-700">Correct</span>
                )}
                {isWrong && <span className="shrink-0 pt-0.5 text-xs font-bold text-rose-700">Wrong</span>}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {show ? 'Hide answer' : 'Show answer'}
        </button>
      </div>
      {show && (
        <>
          <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">
            <strong>Answer:</strong> {langString(language, q.correctAnswer, q.correctAnswerHi)}
            <br />
            <strong>Explanation:</strong>
            <BiText inline en={q.explanation} hi={q.explanationHi} />
          </p>
          <TrickBox tricks={tricksFor(q)} />
        </>
      )}
      <SourceNotes source={q.source} hasImage={Boolean(q.images?.length)} />
    </article>
  );
};

export const QuestionList: React.FC<{
  questions: Question[];
  loading: boolean;
  error: string | null;
  offset: number;
  bookmarks: Set<string>;
  onToggleBookmark: (id: string) => void;
  attemptOf?: (id: string) => { summary: AttemptSummary | null; now: number; blockedUntil?: number };
}> = ({ questions, loading, error, offset, bookmarks, onToggleBookmark, attemptOf }) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
        <LoaderCircle className="h-5 w-5 animate-spin text-indigo-600" /> Loading questions…
      </div>
    );
  }
  if (error) return <p className="py-6 text-center text-sm text-rose-700">{error}</p>;
  if (questions.length === 0) return <p className="py-6 text-center text-sm text-slate-500">No questions found.</p>;
  return (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <PyqQuestionCard
          key={q.id}
          q={q}
          number={offset + i + 1}
          bookmarked={bookmarks.has(q.id)}
          onToggleBookmark={onToggleBookmark}
          attempt={attemptOf?.(q.id)}
        />
      ))}
    </div>
  );
};
