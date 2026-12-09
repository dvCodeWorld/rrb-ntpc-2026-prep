# Architecture & Technical Memory (`docs/ARCHITECTURE.md`)

> **Applies to:** `rrb-ntpc-2026-prep`  
> **Last Verified:** `2026-12-09`

---

## 1. High-Level Application Flow

[`src/App.tsx`](../src/App.tsx) owns the single persisted `ProgressStore` state (loaded synchronously on mount via `loadProgressStore()` and synced back via `useEffect` -> `saveProgressStore()`).

```
App (ProgressStore in localStorage)
 ├── activeTest !== null ──► Fullscreen <ExamSimulator />
 │                              └── onComplete(attempt, seenIds)
 │                                     ├── updates seenQuestionIds + testHistory
 │                                     └── opens <TestResultView />
 └── activeTest === null ──► Standard Layout (<Navbar /> + main + footer)
                                ├── viewingAttempt !== null ──► <TestResultView />
                                ├── tab: "dashboard" ──► <DashboardView />
                                ├── tab: "custom"    ──► <CustomTestView />   (lazy chunk; PYQ test builder + patterns)
                                ├── tab: "questions" ──► <AllQuestionsView /> (lazy chunk; every PYQ with all filters)
                                ├── tab: "pyq"       ──► <PyqView />  (lazy chunk; loads public/pyq lazily; starts tests via onStartTest)
                                ├── tab: "mock"      ──► <MockBuilderView />
                                ├── tab: "bank"      ──► <QuestionBankView />
                                ├── tab: "cbat"      ──► <CbatLabView />
                                └── tab: "history"   ──► <HistoryView />
```

---

## 2. Core Data Contracts ([`src/types/exam.ts`](../src/types/exam.ts))

- **`Question`**:
  - `id: string` (unique, e.g. `RRB_MATH_001`)
  - `type: 'mcq' | 'fill_in_blank'`
  - `category: ExamCategory` (one of the 4 official categories)
  - `subCategory: string`
  - `examTag: ExamTag[]` (`'CBT-1' | 'CBT-2' | 'Station Master'`)
  - `question: string` and optional `questionHi?: string`
  - `options: string[]` (`>= 2` strings for `mcq`; `[]` for `fill_in_blank`) and optional `optionsHi?: string[]` (same length & order as `options`)
  - `correctAnswer: string` and optional `correctAnswerHi?: string`
  - `explanation: string` and optional `explanationHi?: string`
  - Optional (PYQ): `images?`, `optionImages?` (per option), `passage?`, `passageImages?`, `source?: QuestionSource` (`repeatCount`, `askedIn` labels, `years`, `ocr`, `sectionInferred`, `note`)
- **`TestMode`** adds `'pyq_mock' | 'pyq_paper'`; `QuestionAttemptDetail.askedIn?` keeps PYQ exam shifts with each attempt.
- **Previous Year Questions** are not in `questions.json`; see [`PYQ_BANK.md`](PYQ_BANK.md). `App.tsx` keeps loaded PYQs in session state `pyqQuestions` and merges them into `questionMap`.
- **`ProgressStore`** (persisted under `localStorage` key `rrb_ntpc_2026_prep_v1`):
  - `seenQuestionIds: string[]` — IDs of questions visited (not `not_visited`) during submitted exams/practice.
  - `bookmarkedIds: string[]` — User-saved question IDs.
  - `customQuestions: Question[]` — Validated user-imported questions merged over `BASE_QUESTIONS` by ID.
  - `testHistory: TestAttempt[]` — Capped at the 50 most recent attempts (`appendTestAttempt`). If the ~5 MB `localStorage` quota is hit, `saveProgressStore` drops the oldest attempts until the store fits.
  - `settings: UserSettings` — `{ candidateName, targetExam, prioritizeUnseen, language, syllabus2026Mode }` (`language` defaults to `'both'`; `syllabus2026Mode` defaults to `true` and is filled in for old stores by `loadProgressStore()`'s default merge).
- **Other `localStorage` keys** (separate from the main store, each read through a sanitiser so a bad value never breaks the app):
  - `rrb_attempt_log_v1` ([`attempts.ts`](../src/utils/attempts.ts)) — `{ [questionId]: [lastTimeMs, lastResult (1 correct / 0 wrong / 2 left), correct, wrong, left] }`, capped at 30,000 newest entries. Written in `App.handleTestComplete` for every question opened in a submitted test. On first run it is rebuilt from `testHistory`. Drives the **6-day no-repeat rule** (`recentAttempts`, `REPEAT_BLOCK_DAYS = 6`), the "my status" filters and the per-question attempt tags.
  - `rrb_all_questions_view_v1` — All Questions page: `{ filter, sort, query, page, pageSize }`, restored on the next visit.
  - `rrb_all_questions_saved_view_v1` / `rrb_all_questions_mode_v1` — All Questions **Saved for revision** tab: its own `{ filter, sort, query, page, pageSize }` (filter always has `bookmarkedOnly`), and which tab (`all` | `saved`) was open. Saved ids themselves live in `ProgressStore.bookmarkedIds`.
  - `rrb_custom_test_plan_v1` / `rrb_custom_test_patterns_v1` — the last Custom Test plan and up to 30 saved patterns.
- `App` keeps `now` in state and only moves it on user actions (tab change, test submit), so the 6-day window is computed without impure calls during render. `UserCtx` (`seen`, `bookmarks`, `log`, `recent`) is passed to the PYQ pages.

### Deployment Architecture
- `vite.config.ts` sets `base: './'` for portable static hosting.
- `.github/workflows/deploy.yml` builds (`npm ci && npm run build`) and deploys `dist/` to GitHub Pages (`https://dvcodeworld.github.io/rrb-ntpc-2026-prep/`) on every push to `main`.

---

## 3. Scoring, Test Generation & Normalization ([`src/utils/scoring.ts`](../src/utils/scoring.ts))

### Mock Test Generators
1. **`buildPresetMockTest(preset, allQuestions, seenIds, prioritizeUnseen, requestedCount)`**
   - `cbt1`: Uses `40%` General Awareness, `30%` Mathematics, `30%` Reasoning from non-CBAT pool; `54 sec/question` (min `300s`); `negativeMarking = 1/3`.
   - `cbt2`: Uses `50/120` General Awareness, `35/120` Mathematics, `35/120` Reasoning from non-CBAT pool; `45 sec/question` (min `300s`); `negativeMarking = 1/3`.
   - `cbat`: Uses all `Station Master Special — CBAT` questions; `90 sec/question` (min `450s`); `negativeMarking = 0`.
2. **`buildCustomTest(options, allQuestions, seenIds, prioritizeUnseen)`**
   - Filters by `categories`, `subCategory` (via `matchesSubCategory`), `examTags`, `questionType`, and `unseenOnly`.
   - Supports timed/untimed, `instantFeedback` (study mode), and optional `-1/3` negative marking.
3. **Unseen Prioritization (`prioritizeQuestions`)**:
   - When `prioritizeUnseen === true`, shuffles unseen questions first, followed by shuffled seen questions.
   - Questions attempted in the last 6 days (`recent`) always go last. The 86-question local bank is too small to leave them out, so it only falls back to them; the PYQ generators (`composeTest`, Previous Papers quick starts) leave them out entirely.

### Answer Checking (`isAnswerCorrect`)
- **`mcq`:** Exact string match `userAnswer.trim() === question.correctAnswer`.
- **`fill_in_blank`:** `normalizeAnswer()` lowercases, trims, collapses internal whitespace, and strips a trailing `%`. If both parse as finite numbers (`!Number.isNaN`), checks `Math.abs(numUser - numCorrect) < 1e-6` (e.g., `17.0` matches `17`).

### Evaluation (`evaluateTestAttempt`)
- `positiveMarks = round2(correct * marksPerQuestion)`
- `negativeMarksDeducted = round2(wrong * negativeMarking)`
- `netScore = round2(positiveMarks - negativeMarksDeducted)`
- `accuracy = attempted > 0 ? round2((correct / attempted) * 100) : 0`
- Note: Questions marked `answered_marked` (Answered & Marked for Review) **are evaluated** per official RRB CBT rules.

---

## 4. Client-Side PDF Export Pipeline ([`src/utils/pdfExport.ts`](../src/utils/pdfExport.ts))

`exportAttemptToPdf(attempt, candidateName)` builds an A4 portrait PDF entirely in the browser. It is loaded on demand through [`pdfLazy.ts`](../src/utils/pdfLazy.ts) (`downloadAttemptPdf`) so the ~430 kB PDF engine is not part of the initial bundle. Answer-key cells containing non-Latin-1 text (Hindi, ₹, √) are drawn on a canvas by [`pdfText.ts`](../src/utils/pdfText.ts) and embedded as JPEG images, because jsPDF's built-in fonts cannot shape Devanagari. PYQ rows also list the exam shifts the question was asked in:
1. Dark slate/indigo header banner with candidate name and formatted `IN` timestamp.
2. 4-column KPI summary box (`Net Score`, `Accuracy`, `Negative Penalty`, `Time & Attempt`).
3. Section-wise performance table via `autoTable(doc, ...)`.
4. Complete Answer Key & Explanations table via `autoTable(doc, ...)` with `didParseCell` status coloring (`Correct` green, `Wrong` red, `Skipped` slate).
5. Page footer numbering (`Page X of Y`) and automatic download `rrb-2026-<slug>.pdf`.

---

## 5. Interactive CBAT Psycho Lab ([`src/components/CbatLabView.tsx`](../src/components/CbatLabView.tsx))
Standalone timed/interactive drills supplementing `questions.json`:
1. **Track / Station Memory:** 12-second memorization grid of 5 random Station–Platform pairs followed by recall prompt.
2. **Selective Attention (Sum of Odd Numbers):** Dynamically generated 9-number rows with instant odd-sum verification and streak counter.
3. **Spatial Scanning:** Interactive SVG yard network with a blocked segment (`X`) where the user identifies the shortest open path.

## Saved questions & solving tricks (All Questions page)
- **Saved for revision tab** (`AllQuestionsView.tsx`): lists `bookmarkedIds` with the full filter panel, but `QuestionFilters` gets a `limit` (facets of the saved list + the exam shifts they come from) and hides every option no saved question has, and any field where only one option is left (it would filter nothing). Un-saving here shows an Undo bar.
- **Shortcut tricks** (`src/data/tricks.ts`, shown by `TrickBox` in `pyqUi.tsx` under "Show answer"): hand-written Hindi + English tricks for Maths and Reasoning questions asked in 2025 or 2026 (`TRICK_YEARS`). `tricksFor()` picks up to two by the question's own wording (regex on English + Hindi text), then falls back to the 2026 topic, then to a general section tip. Add a trick by adding an entry with a `match` pattern; keep specific patterns before broad ones (`%`, `ratio`).


## PWA & offline (`public/sw.js`, `public/manifest.webmanifest`, `src/utils/pwa.ts`)
The app is an installable Progressive Web App that works without internet after the first visit.
- **Manifest** (`public/manifest.webmanifest`): standalone display, theme `#4f46e5`, relative `start_url`/`scope` (the site lives under `/rrb-ntpc-2026-prep/` on GitHub Pages, `base: './'`). Icons in `public/icons/` (192, 512, maskable 512, iOS 180) and `public/favicon.svg` are the navbar logo — white lucide `TrainFront` on an indigo-600 rounded square. Regenerate them from the same glyph if the logo changes.
- **Service worker** (`public/sw.js`, registered by `usePwa()` in production only): the app shell (index.html + every built JS/CSS chunk + icons) is precached; page loads are network-first with a 5 s timeout, falling back to the cached shell; `/pyq/**` is cache-first; Google Fonts stale-while-revalidate. Cache lookups use `ignoreVary` (some servers send `Vary: Origin`, which made module-script requests miss the precache).
- **Build hook** (`pwaServiceWorker` in `vite.config.ts`): after the build it replaces `__BUILD_ID__` (hash of the worker + index.html + asset names), `__DATA_ID__` (hash of `public/pyq/index.json`, so a rebuilt question bank starts a fresh data cache) and the `PRECACHE` list in `dist/sw.js`. Every deploy therefore produces a new worker.
- **Updates:** a new worker waits instead of taking over, so lazy chunks of the running version are never deleted under it; `UpdateToast` shows "A new version of the app is ready — Reload", which posts `SKIP_WAITING` and reloads on `controllerchange`. Installed apps check for updates hourly.
- **Install:** `InstallButton` (navbar) uses the captured `beforeinstallprompt` on Chrome/Edge/Android and shows an "Add to Home Screen" how-to on iPhone/iPad Safari; it hides once the app runs standalone.
- **Study offline:** `OfflineBankCard` (Dashboard) sends the list of question chunks to the worker (`CACHE_PYQ` message over a `MessageChannel`), which downloads `index.json`, `tags.json`, every `c/<chunk>.json` and `t/<chunk>.json` (~23 MB) with progress; the date is kept in `localStorage` (`rrb_offline_bank_v1`). Question images (`pyq/img`, ~59 MB) are not bulk-downloaded: they are cached when first viewed.
- Dev server (`npm run dev`) never registers the worker; test it with `npm run build; npm run preview`.

## All Questions: exam scope (RRB NTPC / Station Master 2026)
The filter model (`QFilter` in `src/utils/questionFilter.ts`) has an `exam: 'ntpc' | 'sm'` field, switched by the **Exam** chips at the top of the All Questions filters (`QuestionFilters` prop `showExam`; the Custom Test builder always stays `ntpc`).
- `ntpc` (default) reads `PyqIndex.metas`: the 49,489 previous-year questions, NTPC sections and 2026 NTPC topics, exactly as before.
- `sm` reads `PyqIndex.smPool` (built in `buildIndex`): previous-year questions that carry a strict CEN 08/2026 topic (`PyqMeta.smTopic`, from `tags.json` v2) plus the hand-checked questions in `src/data/sm2026/` (`PyqMeta.local`, `chunk: -1`, bodies bundled and served by `loadPyqQuestions`). Sections are the four SM sections (`smSectionOfMeta`), topics the SM topics, counts come from the same facet engine.
- Hand-checked questions were never asked in an exam shift: `runFilter` treats them as failing every *active* year / shift / stage / level / recruitment filter, so "2026 only" excludes them and "All years" keeps them.
- The SM pool is deliberately **not** part of `index.metas`, so NTPC mocks, the Previous Papers tab and Custom Test can never pick a Station Master question.
- On the page, SM scope sorts by section and topic by default, shows previous-year questions under their SM section/topic (`asSmQuestion`), swaps "Make a custom test" for "Take the full Station Master 2026 mock", and the Saved tab counts saved questions per exam with a "Show them" switch.
