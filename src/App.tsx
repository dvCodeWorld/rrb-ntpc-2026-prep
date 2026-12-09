import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { CbatLabView } from './components/CbatLabView';
import { DashboardView } from './components/DashboardView';
import { ExamSimulator } from './components/ExamSimulator';
import { HistoryView } from './components/HistoryView';
import { MockBuilderView } from './components/MockBuilderView';
import { type ActiveTab, Navbar } from './components/Navbar';
import { LanguageContext } from './utils/language';
import { UpdateToast } from './components/InstallApp';
import { usePwa } from './utils/pwa';
import { QuestionBankView } from './components/QuestionBankView';
import { TestResultView } from './components/TestResultView';
import type {
  ExamCategory,
  ProgressStore,
  Question,
  TestAttempt,
  TestConfig,
  UserSettings,
} from './types/exam';
import {
  loadAttemptLog,
  recentAttempts,
  recordAttempt,
  saveAttemptLog,
  type AttemptLog,
} from './utils/attempts';
import type { QFilter, UserCtx } from './utils/questionFilter';
import { loadPyqIndex, type PyqIndex, type PyqMeta } from './utils/pyq';
import type { SmSectionReport } from './utils/sm2026Mock';
import {
  buildCustomTest,
  buildPresetMockTest,
  type CustomTestOptions,
} from './utils/scoring';
import {
  addSeenIds,
  appendTestAttempt,
  getAllQuestions,
  loadProgressStore,
  saveProgressStore,
} from './utils/storage';

// The PYQ pages are only needed once opened, so they load as separate chunks.
const PyqView = lazy(() => import('./components/PyqView').then((m) => ({ default: m.PyqView })));
const CustomTestView = lazy(() =>
  import('./components/CustomTestView').then((m) => ({ default: m.CustomTestView })),
);
const AllQuestionsView = lazy(() =>
  import('./components/AllQuestionsView').then((m) => ({ default: m.AllQuestionsView })),
);

const PageLoading = () => (
  <div className="flex min-h-[40vh] items-center justify-center text-sm font-medium text-slate-500">
    Loading…
  </div>
);

export function App() {
  const pwa = usePwa();
  const [store, setStore] = useState<ProgressStore>(() => loadProgressStore());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [activeTest, setActiveTest] = useState<TestConfig | null>(null);
  const [viewingAttempt, setViewingAttempt] = useState<TestAttempt | null>(null);
  // Previous-year questions loaded on demand (kept for the session so results can show images & sources)
  const [pyqQuestions, setPyqQuestions] = useState<Map<string, Question>>(() => new Map());
  // Per-question attempt log (own localStorage key): drives the 6-day no-repeat rule and attempt tags.
  const [attemptLog, setAttemptLog] = useState<AttemptLog>(() => loadAttemptLog(store.testHistory));
  // "now" only moves on user actions, so render stays pure.
  const [now, setNow] = useState(() => Date.now());
  // Filters handed from All Questions to the Custom Test builder.
  const [customSeed, setCustomSeed] = useState<QFilter | null>(null);

  useEffect(() => {
    saveProgressStore(store);
  }, [store]);

  useEffect(() => {
    saveAttemptLog(attemptLog);
  }, [attemptLog]);

  const userCtx = useMemo<UserCtx>(
    () => ({
      seen: new Set(store.seenQuestionIds),
      bookmarks: new Set(store.bookmarkedIds),
      log: attemptLog,
      recent: recentAttempts(attemptLog, now),
    }),
    [store.seenQuestionIds, store.bookmarkedIds, attemptLog, now],
  );

  const allQuestions = useMemo(
    () => getAllQuestions(store.customQuestions),
    [store.customQuestions],
  );

  const questionMap = useMemo(() => {
    const map = new Map<string, Question>(pyqQuestions);
    for (const q of allQuestions) map.set(q.id, q);
    return map;
  }, [allQuestions, pyqQuestions]);

  const activeTestQuestions = useMemo(() => {
    if (!activeTest) return [];
    return activeTest.questionIds
      .map((id) => questionMap.get(id))
      .filter((q): q is Question => Boolean(q));
  }, [activeTest, questionMap]);

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleToggleBookmark = (id: string) => {
    setStore((prev) => {
      const exists = prev.bookmarkedIds.includes(id);
      return {
        ...prev,
        bookmarkedIds: exists
          ? prev.bookmarkedIds.filter((b) => b !== id)
          : [...prev.bookmarkedIds, id],
      };
    });
  };

  const handleStartPreset = (preset: 'cbt1' | 'cbt2' | 'cbat', count?: number) => {
    const config = buildPresetMockTest(
      preset,
      allQuestions,
      store.seenQuestionIds,
      store.settings.prioritizeUnseen,
      count,
      userCtx.recent,
    );
    if (config.questionIds.length === 0) return;
    setViewingAttempt(null);
    setActiveTest(config);
  };

  const handleStartCustom = (options: CustomTestOptions) => {
    const config = buildCustomTest(
      options,
      allQuestions,
      store.seenQuestionIds,
      store.settings.prioritizeUnseen,
      userCtx.recent,
    );
    if (config.questionIds.length === 0) return;
    setViewingAttempt(null);
    setActiveTest(config);
  };

  const handlePracticeCategory = (category: ExamCategory) => {
    const count = allQuestions.filter((q) => q.category === category).length;
    handleStartCustom({
      title: `${category} Practice`,
      categories: [category],
      questionCount: count,
      timed: true,
      durationMinutes: Math.max(5, Math.ceil(count * 1.2)),
      negativeMarking: category === 'Station Master Special — CBAT' ? 0 : 1 / 3,
      instantFeedback: true,
    });
  };

  const handlePracticeIds = (title: string, questionIds: string[]) => {
    if (questionIds.length === 0) return;
    setViewingAttempt(null);
    setActiveTest({
      id: `test_${Date.now()}`,
      title,
      mode: 'practice',
      durationSeconds: 0,
      negativeMarking: 0,
      marksPerQuestion: 1,
      instantFeedback: true,
      questionIds,
    });
  };

  const handleStartPyqTest = (config: TestConfig, questions: Question[]) => {
    if (questions.length === 0) return;
    setPyqQuestions((prev) => {
      const next = new Map(prev);
      for (const q of questions) next.set(q.id, q);
      return next;
    });
    setViewingAttempt(null);
    setActiveTest(config);
  };

  // Station Master CEN 08/2026 mock: hand-checked SM questions + strictly tagged PYQs (lazy-loaded).
  const [smStatus, setSmStatus] = useState<{ tone: 'busy' | 'warn' | 'error'; text: string } | null>(null);
  const handleStartSm2026 = async (opts: { pool?: PyqMeta[]; title?: string; practice?: boolean } = {}) => {
    setSmStatus({ tone: 'busy', text: 'Building Station Master 2026 mock…' });
    try {
      const sm = await import('./utils/sm2026Mock');
      let index: PyqIndex | null = null;
      try {
        index = await loadPyqIndex();
      } catch {
        index = null; // hand-checked questions still work offline
      }
      const pool = opts.pool ?? index?.metas ?? [];
      const cands = [...sm.localSmCandidates(allQuestions), ...sm.pyqSmCandidates(pool)];
      const seen = new Set([...store.seenQuestionIds, ...Object.keys(attemptLog)]);
      const { ids, sections } = sm.pickSm2026(
        cands,
        seen,
        store.settings.prioritizeUnseen,
        new Set(userCtx.recent.keys()),
      );
      const local = new Map(allQuestions.map((q) => [q.id, q]));
      const questions = await sm.loadSm2026Questions(index, ids, local, (d, t) =>
        setSmStatus({ tone: 'busy', text: `Loading questions… ${d}/${t}` }),
      );
      if (questions.length === 0) {
        setSmStatus({ tone: 'error', text: 'No Station Master questions could be loaded.' });
        return;
      }
      const short = sections.filter((x: SmSectionReport) => x.got < x.want);
      setSmStatus(
        short.length
          ? {
              tone: 'warn',
              text: `Only ${questions.length} of 100 questions available (${short
                .map((x) => `${x.name} ${x.got}/${x.want}`)
                .join(', ')}). Off-syllabus questions are never used to fill the gap.`,
            }
          : null,
      );
      const title = `${opts.title ?? 'Station Master 2026 (CEN 08/2026) Mock'} (${questions.length} Qs)`;
      handleStartPyqTest(sm.sm2026TestConfig(title, questions.map((q) => q.id), opts.practice), questions);
    } catch (err: unknown) {
      setSmStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Could not build the mock.' });
    }
  };

  const handleTestComplete = (attempt: TestAttempt, seenQuestionIds: string[]) => {
    const at = Date.now();
    setAttemptLog((prev) => recordAttempt(prev, attempt, seenQuestionIds, at));
    setNow(at);
    setStore((prev) => ({
      ...prev,
      seenQuestionIds: addSeenIds(prev.seenQuestionIds, seenQuestionIds),
      testHistory: appendTestAttempt(prev.testHistory, attempt),
    }));
    setActiveTest(null);
    setViewingAttempt(attempt);
  };

  const handleImportQuestions = (newQuestions: Question[]) => {
    setStore((prev) => {
      const merged = new Map<string, Question>();
      for (const q of prev.customQuestions) merged.set(q.id, q);
      for (const q of newQuestions) merged.set(q.id, q);
      return {
        ...prev,
        customQuestions: Array.from(merged.values()),
      };
    });
  };

  // Fullscreen CBT Exam Simulator mode
  if (activeTest && activeTestQuestions.length > 0) {
    return (
      <LanguageContext.Provider value={store.settings.language}>
      <ExamSimulator
        config={activeTest}
        questions={activeTestQuestions}
        bookmarkedIds={store.bookmarkedIds}
        language={store.settings.language}
        onChangeLanguage={(language) => handleUpdateSettings({ language })}
        onToggleBookmark={handleToggleBookmark}
        onComplete={handleTestComplete}
        onCancel={() => setActiveTest(null)}
      />
      </LanguageContext.Provider>
    );
  }

  return (
    <LanguageContext.Provider value={store.settings.language}>
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar
        pwa={pwa}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setViewingAttempt(null);
          setCustomSeed(null);
          setNow(Date.now());
          setActiveTab(tab);
        }}
        targetExam={store.settings.targetExam}
        seenCount={
          allQuestions.filter((q) => store.seenQuestionIds.includes(q.id)).length
        }
        totalCount={allQuestions.length}
        language={store.settings.language}
        onChangeLanguage={(language) => handleUpdateSettings({ language })}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {smStatus && (
          <div
            role="status"
            className={`mb-4 flex items-start justify-between gap-3 rounded-xl px-4 py-2.5 text-sm ring-1 ${
              smStatus.tone === 'error'
                ? 'bg-rose-50 text-rose-800 ring-rose-200'
                : smStatus.tone === 'warn'
                  ? 'bg-amber-50 text-amber-800 ring-amber-200'
                  : 'bg-indigo-50 text-indigo-800 ring-indigo-200'
            }`}
          >
            <span>{smStatus.text}</span>
            {smStatus.tone !== 'busy' && (
              <button type="button" onClick={() => setSmStatus(null)} className="shrink-0 text-xs font-semibold underline">
                Dismiss
              </button>
            )}
          </div>
        )}
        <Suspense fallback={<PageLoading />}>
        {viewingAttempt ? (
          <TestResultView
            attempt={viewingAttempt}
            candidateName={store.settings.candidateName}
            language={store.settings.language}
            questionMap={questionMap}
            onBack={() => setViewingAttempt(null)}
            backLabel={
              activeTab === 'history' ? 'Back to Test History' : 'Back to Dashboard'
            }
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            questions={allQuestions}
            seenIds={store.seenQuestionIds}
            bookmarkedIds={store.bookmarkedIds}
            testHistory={store.testHistory}
            settings={store.settings}
            onUpdateSettings={handleUpdateSettings}
            onStartPreset={(preset) => handleStartPreset(preset)}
            onStartSm2026={() => void handleStartSm2026()}
            onPracticeCategory={handlePracticeCategory}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === 'custom' ? (
          <CustomTestView
            ctx={userCtx}
            seedFilter={customSeed}
            onStartTest={handleStartPyqTest}
            onStartSm2026={(pool, title, practice) => void handleStartSm2026({ pool, title, practice })}
          />
        ) : activeTab === 'questions' ? (
          <AllQuestionsView
            ctx={userCtx}
            now={now}
            onToggleBookmark={handleToggleBookmark}
            onStartTest={handleStartPyqTest}
            onStartSm2026={() => void handleStartSm2026()}
            onMakeTest={(filter) => {
              setCustomSeed(filter);
              setActiveTab('custom');
              window.scrollTo({ top: 0 });
            }}
          />
        ) : activeTab === 'pyq' ? (
          <PyqView
            ctx={userCtx}
            now={now}
            onNavigate={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0 });
            }}
            seenIds={store.seenQuestionIds}
            bookmarkedIds={store.bookmarkedIds}
            prioritizeUnseen={store.settings.prioritizeUnseen}
            syllabus2026Mode={store.settings.syllabus2026Mode}
            onToggleSyllabus2026Mode={(on) => handleUpdateSettings({ syllabus2026Mode: on })}
            onStartTest={handleStartPyqTest}
            onStartSm2026={() => void handleStartSm2026()}
            onToggleBookmark={handleToggleBookmark}
          />
        ) : activeTab === 'mock' ? (
          <MockBuilderView
            questions={allQuestions}
            seenIds={store.seenQuestionIds}
            prioritizeUnseen={store.settings.prioritizeUnseen}
            onTogglePrioritizeUnseen={(val) =>
              handleUpdateSettings({ prioritizeUnseen: val })
            }
            onStartPreset={handleStartPreset}
            onStartSm2026={() => void handleStartSm2026()}
            onStartCustom={handleStartCustom}
          />
        ) : activeTab === 'bank' ? (
          <QuestionBankView
            questions={allQuestions}
            seenIds={store.seenQuestionIds}
            bookmarkedIds={store.bookmarkedIds}
            customQuestionCount={store.customQuestions.length}
            language={store.settings.language}
            onToggleBookmark={handleToggleBookmark}
            onPracticeQuestions={handlePracticeIds}
            onImportQuestions={handleImportQuestions}
          />
        ) : activeTab === 'cbat' ? (
          <CbatLabView onStartCbatMock={() => handleStartPreset('cbat')} />
        ) : (
          <HistoryView
            history={store.testHistory}
            seenCount={store.seenQuestionIds.length}
            candidateName={store.settings.candidateName}
            onViewAttempt={(att) => setViewingAttempt(att)}
            onDeleteAttempt={(id) =>
              setStore((prev) => ({
                ...prev,
                testHistory: prev.testHistory.filter((t) => t.id !== id),
              }))
            }
            onResetSeen={() =>
              setStore((prev) => ({
                ...prev,
                seenQuestionIds: [],
              }))
            }
            onClearHistory={() =>
              setStore((prev) => ({
                ...prev,
                testHistory: [],
              }))
            }
          />
        )}
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        RRB NTPC (CEN 06 &amp; 07/2026) &amp; Station Master (CEN 08/2026) Exam Prep • Local-first{' '}
        <code>questions.json</code> + <code>localStorage</code> • Client-side PDF
        Scorecard Export
      </footer>
      <UpdateToast pwa={pwa} />
    </div>
    </LanguageContext.Provider>
  );
}

export default App;
