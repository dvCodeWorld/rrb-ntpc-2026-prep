# AGENT.md — Project Memory & Engineering Guide

> **Canonical AI Agent Memory** for **RRB NTPC & RRB Station Master 2026** Exam Prep & CBT Simulator.  
> **Last Verified:** `2026-12-09`  
> **Workspace Root:** `D:\f2\Personal Project\rrb-ntpc-2026-prep`  
> **Live Production URL:** https://dvcodeworld.github.io/rrb-ntpc-2026-prep/  
> **GitHub Repository:** https://github.com/dvCodeWorld/rrb-ntpc-2026-prep  
> **Auto-Deploy:** GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main` (`vite.config.ts` uses `base: './'`).

---

## 1. Mission & Product Scope
This is a local-first, production-grade **React + TypeScript + Tailwind CSS** web application for **RRB NTPC (CEN 06/2026 / Classic CBT-1 & CBT-2)** and **RRB Station Master (Level-6, CEN 08/2026 & CBAT)** preparation.

Core capabilities:
1. Structured bilingual (Hindi + English) local question bank in [`src/data/questions.json`](src/data/questions.json) supporting both `mcq` and `fill_in_blank` items (`questionHi`, `optionsHi`, `correctAnswerHi`, `explanationHi`).
2. Syllabus taxonomy in [`src/data/syllabus.ts`](src/data/syllabus.ts): NTPC sections (GA / Maths / Reasoning), the four Station Master CEN 08/2026 sections from [`src/data/sm2026Syllabus.ts`](src/data/sm2026Syllabus.ts), and CBAT. Every `SyllabusCategoryMeta` has `exam: 'NTPC' | 'SM'`; NTPC mocks use `NTPC_CATEGORIES` only.
3. Client-side persistence in `localStorage` (`rrb_ntpc_2026_prep_v1`) for seen question IDs, bookmarks, custom imported JSON questions, test history, candidate settings, and language preference (`'both' | 'hi' | 'en'`, defaulting to `'both'`).
4. Authentic TCS iON–style bilingual CBT Exam Simulator with live `हिं+EN` / `हिंदी` / `EN` switcher, countdown timer, section switcher, 5-state Question Palette, and `-1/3` negative marking (`0` for CBAT/Study mode).
5. Interactive Station Master CBAT Psycho Lab (Track/Station Memory, Sum of Odd Numbers, Spatial Shortest Route).
6. Client-side **PDF Scorecard & Complete Answer Key** generator using `jspdf` + `jspdf-autotable` (lazy-loaded; Hindi/₹ text is drawn via canvas so it renders correctly).
7. **Every question in Hindi and English**: the language switch (default Hindi + English, Only Hindi, Only English) applies to questions *and* options on every page; PYQs get their other language from `public/pyq/t/` (official English/Hindi twin papers; the rest show the language they were asked in). The language setting never filters questions out.
8. **PWA:** installable and offline-capable (app shell precached; "Save questions offline" caches the ~23 MB question bank).
9. **Previous Year Papers (PYQ) bank** in `public/pyq/` — 49,489 unique real RRB NTPC questions (2016–2026, 29,412 English + 20,077 Hindi) from 626 papers, each tagged with every exam shift it was asked in; year-wise mocks, original-paper replays, most-repeated lists and search. See [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md).
10. **Custom Test builder & All Questions page** (`src/utils/questionFilter.ts`): every PYQ filter level (year + match mode, exact shift, stage, level, CEN, section, 2026 topics, language, repeats, current affairs, figures, my attempt status), live option counts, 2026-focused preset patterns, saved patterns, and remembered page state. Questions attempted in a submitted test are kept out of generated tests for **6 days** (`src/utils/attempts.ts`, `rrb_attempt_log_v1`), and each question shows how often it was answered right / wrong / left.

---

## 2. Tech Stack & Build Invariants
- **Framework:** React `19.3.1`, TypeScript `~7.0.2`, Vite `8.3.6`
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite` plugin in `vite.config.ts`, `@import "tailwindcss";` in `src/index.css`)
- **Icons:** `lucide-react`
- **PDF Engine:** `jspdf` + `jspdf-autotable` (`autoTable(doc, options)` ESM default export)
- **Linter:** `oxlint` (includes React Compiler rules)

### Critical Compiler & Linter Rules (DO NOT VIOLATE)
1. **`verbatimModuleSyntax: true` is enabled:** All TypeScript type/interface imports MUST use `import type { ... }` or inline `type` modifiers (`import { type Foo }`). Failure breaks `tsc -b`.
2. **React Compiler / `oxlint` purity:**
   - Do **not** call `setState` synchronously inside a `useEffect` body (perform phase transitions inside timer/event callbacks).
   - Do **not** read or mutate `ref.current` during render; sync refs inside `useEffect`.
3. **PowerShell on Windows:** Use `;` (not `&&`) when chaining shell commands in `run_command`.

### Standard Verification Commands
Run after any code, syllabus, or `questions.json` edit:
```powershell
npm run build
npm run lint
node -e "const qs = require('./src/data/questions.json'); const ids = new Set(qs.map(q=>q.id)); const badMcq = qs.filter(q=>q.type==='mcq' && !q.options.includes(q.correctAnswer)); const badBlank = qs.filter(q=>q.type==='fill_in_blank' && q.options.length !== 0); const badHi = qs.filter(q=>!q.questionHi || !q.explanationHi || (q.type==='mcq' && (!Array.isArray(q.optionsHi) || q.optionsHi.length !== q.options.length))); console.log({total: qs.length, uniqueIds: ids.size, badMcq: badMcq.map(q=>q.id), badBlank: badBlank.map(q=>q.id), badHi: badHi.map(q=>q.id)});"
```
Station Master bank: `node scripts/check_sm2026.mjs` must report `{ total: 152, problems: 0 }` and each `node scripts/sm2026/verify_*.cjs` must print `ALL CHECKS PASSED`.

Expected baseline (as of `2026-11-25`): `npm run build` exits 0, `npm run lint` reports `0 warnings and 0 errors`, and `questions.json` reports `{ total: 86, uniqueIds: 86, badMcq: [], badBlank: [], badHi: [] }`.

PYQ bank check (as of `2026-12-09`): `node scripts/check_pyq.mjs` reports `problems: 0` with `questions: 49489, uniqueIds: 49489, papers: 620, sittings: 343`; `python3 scripts/check_duplicates.py` reports `duplicates: 0` across the PYQ bank and `questions.json` (see [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md)).

### Deployment Commands
Pushing to `main` automatically deploys to GitHub Pages via `.github/workflows/deploy.yml`:
```powershell
git add .
git commit -m "chore: update exam data"
git push origin main
gh run list -L 3
```

---

## 3. Repository Map & Memory Docs
| Path | Purpose |
| :--- | :--- |
| [`AGENT.md`](AGENT.md) | Primary AI agent memory, invariants, and update protocol (this file) |
| [`docs/EXAM_SPEC_2026.md`](docs/EXAM_SPEC_2026.md) | Web-verified 2026 RRB NTPC & Station Master exam rules, dates, CBAT T-score 42, A-2 medical, and question audit |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Module architecture, `localStorage` schema, scoring formulas, and PDF export pipeline |
| [`docs/DATA_MAINTENANCE.md`](docs/DATA_MAINTENANCE.md) | Step-by-step instructions to update exam specs, syllabus, and `questions.json` |
| [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md) | Previous-Year-Question bank: file formats, build pipeline, dedup/section rules, app integration |
| [`public/pyq/`](public/pyq) | PYQ data: `index.json`, `c/*.json` question chunks, `img/` (built by `scripts/build_pyq.py`) |
| [`scripts/`](scripts) | `extraction/` (PDF → questions.json), `build_pyq.py` (→ `public/pyq`), `check_pyq.mjs` (integrity) |
| [`src/utils/pyq.ts`](src/utils/pyq.ts) | PYQ loading (lazy chunks + `t/` translations), filters, sitting labels, mock selection |
| [`src/utils/language.ts`](src/utils/language.ts) / [`LangText.tsx`](src/components/LangText.tsx) | App-wide question language (`LanguageContext`, हिं + EN / हिंदी / EN) and `BiText` |
| [`scripts/pair_pyq_twins.py`](scripts/pair_pyq_twins.py) | Other-language text for PYQs that have an official twin (`public/pyq/t/`) — see [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md) §4 |
| [`src/components/PyqView.tsx`](src/components/PyqView.tsx) | Previous Papers tab (quick-start mocks, original papers, most repeated) |
| [`src/utils/questionFilter.ts`](src/utils/questionFilter.ts) | `QFilter` engine with option counts, sorting, `TestPlan` → test (`composeTest`), 2026 preset patterns |
| [`src/utils/attempts.ts`](src/utils/attempts.ts) | Per-question attempt log (`rrb_attempt_log_v1`), 6-day no-repeat window |
| [`src/components/CustomTestView.tsx`](src/components/CustomTestView.tsx) / [`AllQuestionsView.tsx`](src/components/AllQuestionsView.tsx) | Custom Test tab / All Questions tab (filters + state saved in `localStorage`) |
| [`src/components/QuestionFilters.tsx`](src/components/QuestionFilters.tsx) / [`pyqUi.tsx`](src/components/pyqUi.tsx) | Shared filter panel / shared PYQ cards, attempt tags, pager, index loader |
| [`src/data/tricks.ts`](src/data/tricks.ts) | Hand-written Hindi + English solving tricks for 2025/2026 Maths & Reasoning PYQs, picked by question wording (shown under "Show answer") |
| [`src/components/QuestionExtras.tsx`](src/components/QuestionExtras.tsx) | Shared question images, passage, "asked in" chips, OCR note |
| [`src/utils/pdfText.ts`](src/utils/pdfText.ts) / [`pdfLazy.ts`](src/utils/pdfLazy.ts) | Canvas text for Hindi in PDFs / lazy-loading of the PDF engine |
| [`src/types/exam.ts`](src/types/exam.ts) | Canonical TypeScript interfaces (`Question`, `TestConfig`, `TestAttempt`, `ProgressStore`) |
| [`src/data/syllabus.ts`](src/data/syllabus.ts) | `SYLLABUS` (NTPC + SM + CBAT), `ALL_CATEGORIES`, `NTPC_CATEGORIES`, `EXAM_PATTERNS` (cbt1, cbt2, sm2026, cbat), `matchesSubCategory()` |
| [`src/data/questions.json`](src/data/questions.json) | NTPC + CBAT local bank (86 verified questions: 30 GA, 25 Math, 20 Reasoning, 11 CBAT) |
| [`src/data/sm2026Syllabus.ts`](src/data/sm2026Syllabus.ts) | Station Master CEN 08/2026 sections, topic lists, notes; source of truth for SM topic names |
| [`src/data/sm2026/`](src/data/sm2026) | 152 hand-checked Station Master questions (4 JSON files + `index.ts`); DI sets carry `figures` + `group` |
| [`src/utils/sm2026Mock.ts`](src/utils/sm2026Mock.ts) | Station Master mock: per-section topic round-robin, sets kept together, PYQs remapped to SM sections |
| [`src/components/DataFigure.tsx`](src/components/DataFigure.tsx) | Draws `figures` (table, bar, line, pie, scatter, normal curve, Venn) for DI questions |
| [`scripts/check_sm2026.mjs`](scripts/check_sm2026.mjs) / [`scripts/sm2026/`](scripts/sm2026) | SM bank integrity (syllabus topics, bilingual fields, sets) / per-file answer recomputation |
| [`src/utils/storage.ts`](src/utils/storage.ts) | `localStorage` persistence (`rrb_ntpc_2026_prep_v1`) + `validateQuestionsPayload()` |
| [`src/utils/scoring.ts`](src/utils/scoring.ts) | Preset/custom mock generators, unseen prioritization, answer normalization, `-1/3` scoring |
| [`src/utils/pdfExport.ts`](src/utils/pdfExport.ts) | Client-side PDF scorecard & answer key export |
| [`public/sw.js`](public/sw.js) / [`public/manifest.webmanifest`](public/manifest.webmanifest) / [`public/icons/`](public/icons) | PWA: service worker (placeholders filled by `pwaServiceWorker` in `vite.config.ts`), manifest, logo icons — see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) "PWA & offline" |
| [`src/utils/pwa.ts`](src/utils/pwa.ts) / [`src/components/InstallApp.tsx`](src/components/InstallApp.tsx) | `usePwa()` (register, install prompt, update), `useOfflineBank()`; `InstallButton`, `UpdateToast`, `OfflineBankCard` |
| [`src/App.tsx`](src/App.tsx) | Root state container, view router, fullscreen CBT Simulator switch |
| [`src/components/`](src/components) | `Navbar`, `DashboardView`, `CustomTestView`, `AllQuestionsView`, `PyqView`, `MockBuilderView`, `ExamSimulator`, `TestResultView`, `QuestionBankView`, `CbatLabView`, `HistoryView` |

---

## 4. Verified Domain Snapshot (Quick Reference)
Full details and sources are stored in [`docs/EXAM_SPEC_2026.md`](docs/EXAM_SPEC_2026.md). Key facts every agent must respect:

- **App Syllabus Categories:** NTPC — `General Awareness` (CBT-1 40/100, CBT-2 50/120), `Mathematics` (30/100, 35/120), `General Intelligence & Reasoning` (30/100, 35/120). Station Master CEN 08/2026 — `Basic Science & Mathematics` 30, `Data Analysis & Interpretation` 30, `Logical Capability` 20 (incl. English-only RC), `Mental Reasoning` 20. Plus `Station Master Special — CBAT` (SM stage 2).
- **RRB NTPC 2026 (CEN 06/2026 Graduate, 3,548 posts; CEN 07/2026 UG, 1,688 posts):** CBT-1 (100 Qs, 90 min, −1/3, screening) → CBT-2 (120 Qs, 90 min, −1/3, merit) → DV → Medical. **No CBAT and no CBTST for NTPC from 2026.** No English section.
- **Station Master (CEN 08/2026, standalone, Level 6, 1,265 posts; verified 2026-12-09):** single-stage CBT 100 Qs / 120 min / −1/3 — Part A 60 (Basic Science & Maths 30 + DI 30), Part B Logical Capability 20, Part C Mental Reasoning 20. **No General Awareness.** Then CBAT (T-score ≥ 42 in every battery, no relaxation, no negative marking, 30% of merit) → DV → A-2 medical. Min CBT marks UR/EWS 40%, OBC-NCL/SC 30%, ST 25%. Full topic lists: [`docs/EXAM_SPEC_2026.md`](docs/EXAM_SPEC_2026.md).
- **Station Master questions must stay inside the CEN 08/2026 syllabus.** The SM mock (`handleStartSm2026` in `App.tsx` → `src/utils/sm2026Mock.ts`) uses only (1) `src/data/sm2026/` questions and (2) PYQs with a strict SM tag (`tags.json` v2 `sm`/`smTopics`, from `scripts/tag_pyq_2026.mjs`). Science PYQs are deliberately NOT tagged (≈25% false hits); SI/CI, directions, mathematical operations, classification, figure reasoning, decision making, statement-conclusion (except assumptions) are excluded. If a section runs short the mock starts short and says so — never fill with off-syllabus questions.
- **2026 syllabus mode** (`settings.syllabus2026Mode`) starts NTPC PYQ mocks from 2025+ papers and hides outdated current affairs — see [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md) §3. Re-run `node scripts/tag_pyq_2026.mjs` whenever `public/pyq` is rebuilt.

---

## 5. Mandatory Protocol: Updating Memory & Data When New Info Arrives

Whenever the user provides new RRB notifications/dates/questions OR asks you to refresh exam data:

### Step 1 — Verify Before Writing
- Search official / reputable sources (`search_web`) for any new CEN numbers, revised exam dates, vacancy counts, syllabus/weightage changes, CBAT battery changes, or current affairs updates.
- Never overwrite verified facts with unverified assumptions. Record the verification date (`YYYY-MM-DD`) and source summary.

### Step 2 — Update Domain Memory First
- Update [`docs/EXAM_SPEC_2026.md`](docs/EXAM_SPEC_2026.md) with the new verified facts, dates, or rule changes (and note what changed in its Changelog section).
- Update [`AGENT.md`](AGENT.md) Section 4 ("Verified Domain Snapshot") and question counts if totals or exam tracks changed.

### Step 3 — Update Code & Data Files (Only What Changed)
- **If syllabus categories/sub-categories or exam patterns changed:** update [`src/data/syllabus.ts`](src/data/syllabus.ts) (`SYLLABUS`, `EXAM_PATTERNS`) and check `MockBuilderView.tsx` / `DashboardView.tsx` / `scoring.ts` for hardcoded ratios or durations.
- **If adding or correcting questions:** edit [`src/data/questions.json`](src/data/questions.json) following the strict schema in [`docs/DATA_MAINTENANCE.md`](docs/DATA_MAINTENANCE.md). Keep IDs unique (`RRB_GA_###`, `RRB_MATH_###`, `RRB_REAS_###`, `RRB_CBAT_###`) and keep `options: []` for `fill_in_blank`.
- **If updating `localStorage` structure:** preserve backward compatibility in `loadProgressStore()` inside [`src/utils/storage.ts`](src/utils/storage.ts) so existing user `seenQuestionIds` and `testHistory` never break; only bump `STORAGE_KEY` if a breaking migration is written.

### Step 4 — Update Architecture & Maintenance Docs if Structure Changed
- If new files, components, `TestMode` variants, or storage keys were added, update [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`AGENT.md`](AGENT.md) Section 3.

### Step 5 — Mandatory Verification Gate
Run all three checks before concluding:
1. `npm run build` (`tsc -b && vite build`) — must pass with 0 errors.
2. `npm run lint` (`oxlint`) — must pass with 0 errors and 0 warnings.
3. `questions.json` integrity check — verify JSON parses cleanly, all `id`s are unique, all `mcq` `correctAnswer`s exist verbatim in `options`, and all `fill_in_blank` items have `options: []`.
