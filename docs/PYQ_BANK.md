# Previous Year Question (PYQ) Bank (`docs/PYQ_BANK.md`)

> **Applies to:** `rrb-ntpc-2026-prep`
> **Last Verified:** `2026-12-09`
> **Data:** `public/pyq/` — 49,489 unique questions (29,412 English · 20,077 Hindi) · 343 exam shifts (sittings) · 620 source papers · 2016–2026

The PYQ bank holds real RRB NTPC questions extracted from 626 previous-year PDF papers. Every
question is stored **once** and tagged with every exam shift it was asked in, so the app can offer
year-wise mocks, original-paper replays and "asked again and again" revision lists.

---

## 1. Files (`public/pyq/`, served as static files)

| Path | Loaded | Contents |
| :--- | :--- | :--- |
| `index.json` (~2.8 MB, ~0.8 MB gzipped) | When the **Previous Papers** tab opens | `sittings`, `papers` (original question order) and one compact row per question |
| `c/<year>_<ga\|math\|reas>_<n>.json` (55 chunks, ~20 MB total) | Only the chunks a test / page / search needs | Question bodies |
| `img/<paper>/<file>` (~37 MB) | Lazily, by `<img loading="lazy">` | Only images a question needs: diagrams, formula/fraction options, scan crops |
| `tags.json` (~150 KB) | With `index.json` (optional — the bank works without it) | 2026 sub-topic per question + time-sensitive GA rows (built by `scripts/tag_pyq_2026.mjs`) |
| `t/<chunk>.json` | With its chunk (missing file = original language only) | The same questions in the other language (see §4) |
| `build_report.json` | Never (docs/checks) | Numbers from the last build |

### `index.json` shape (version 2)
```jsonc
{
  "version": 2,
  "cats": ["General Awareness", "Mathematics", "General Intelligence & Reasoning"],
  "chunks": ["2016_ga_1", "..."],
  "sittings": [{ "d": "2021-01-11", "y": 2021, "t": "3:00 PM - 4:30 PM", "sh": 2, "s": "CBT-1", "lv": "Graduate", "cen": "CEN 01/2019", "p": [12, 13] }],
  "papers":   [{ "f": "<source pdf>", "d": "...", "s": "CBT-1", "lv": "...", "sh": 2, "t": "...", "lg": "English", "si": 7, "q": ["PYQ_…", "…"] }],
  // [id, chunkIndex, categoryIndex, lang(0=en,1=hi), repeatCount, flags, paperIndexes]
  // flags: 1 = has images, 2 = text read by OCR, 4 = section inferred, 8 = has explanation
  "questions": [["PYQ_98cf81644e", 30, 2, 0, 6, 0, [101, 140, 266]]]
}
```

### Question body (chunk files)
```jsonc
{ "id": "PYQ_…", "c": 1, "l": "en", "q": "question text", "o": ["A", "B", "C", "D"], "a": 2,
  "e": "explanation (only when the source has one)", "p": "passage", "qi": ["img/…"], "oi": [[], ["img/…"], [], []],
  "pi": ["img/…"], "f": ["ocr", "sec-inferred"], "n": "note printed in the source paper" }
```
- `a` is the index of the correct option, as marked (green tick / answer key) in the source paper.
- An option that exists only as an image has the text `[Option N: see image]` and its image in `oi[N-1]`.

### IDs
`PYQ_<sha1(normalised question + sorted options)[:10]>` — stable across rebuilds, so bookmarks and the
seen-list survive a data refresh. If two papers print the same text but mark different answers, both are
kept and the second gets a `_xxxx` suffix (16 such questions in the current build).

---

## 2. How the bank is built

1. **Extraction** (`scripts/extraction/extract.py`, `glyph.py`, `merge.py`) reads the 626 PDFs:
   text layer where present, Windows OCR for question images and scanned pages, green tick / green
   text for the correct option, A–D glyph matching for scanned "1. C" answer rows. Hard-to-read
   questions are logged separately and are **not** included. Output: `questions.json` + `question_images/`.
2. **`scripts/build_pyq.py <folder with questions.json>`**:
   - Drops records without 4 distinct options or without an identified answer.
   - **Section**: from the paper's section label when present; otherwise a Naive Bayes text classifier
     trained on the labelled questions (held-out accuracy **98.5%**) plus keyword rules for unmistakable
     reasoning patterns (series, coding-decoding, Venn, syllogism, seating …).
   - **Duplicates**: exact match on normalised text + options, plus near-duplicates (≥ 80% character
     5-gram overlap with the same answer). One body is kept (clean text preferred over OCR).
   - **Sittings**: an exam shift is identified by *date + start time*, so the same shift saved under two
     file names (or in English and Hindi) is not counted as a repeat. `repeatCount` = distinct shifts.
   - Copies only the images a question needs; scan crops are re-encoded as JPEG.
3. **`node scripts/check_pyq.mjs`** — integrity gate (see below).

### Testbook 2026 papers (incremental merge, 2026-12-09)
The 48 English + Hindi Graduate CBT-1 PDFs (16–27 Mar 2026) from testbook.com/news/rrb-ntpc-question-paper-2025-26-pdf
have a clean text layer, so they are merged without a full rebuild:
1. `python scripts/extraction/testbook_parse.py <pdf folder> parsed.json` — two-column reading order, 2×2 option grids,
   `Ans: X` keys, Hindi text-layer repairs (doubled matras, split reph + i-matra). Questions with split formulas are flagged.
2. `python scripts/merge_testbook_pyq.py parsed.json --fixes=scripts/extraction/testbook_fixes.json [--write]` — matches every
   question against the bank (exact, near-duplicate, or the same shift's existing paper) and only adds what is missing.
   Hindi papers whose shift already has the official Hindi paper are skipped (Testbook's Hindi is its own translation, so it
   would only add reworded duplicates). `testbook_fixes.json` holds hand-rebuilt questions with garbled fractions.
3. Result: all 24 shifts were already in the bank. Added the missing Hindi paper of 16 Mar 2026 Shift 1 (97 questions,
   section taken from the English twin) and 7 English maths questions missing from their papers; 2 + 25 garbled formula
   questions were left out. Re-run `node scripts/tag_pyq_2026.mjs` after merging.
4. `python3 scripts/check_duplicates.py` — project-wide duplicate check (PYQ bank + `src/data/questions.json`, same rules as
   the build; template questions with different numbers are not duplicates). Expected: `duplicates: 0`, `sameTextDifferentAnswer: 16`.

Current numbers: 452 questions asked in 2+ different exam shifts, 28 in 3+ (max 6).

### Hindi-medium papers (Tesseract)
137 of the 2019–2022 response sheets print the question text as Devanagari images. Windows OCR has no
Hindi recogniser, so `scripts/extraction/tess.py` reads them with **Tesseract** (`hin+eng` models from
github.com/tesseract-ocr/tessdata_best, plus Tesseract's `configs/` folder, in a `tessdata/` folder next to
the script or `TESSDATA_DIR`; `TESSERACT_EXE` overrides the exe path). Tesseract is reliable on Devanagari
words but drops or misreads digits, so each low-confidence number/Latin word is replaced by the Windows
OCR word at the same position, and "र" before a number becomes "₹". Each such question gets
`ocrConfidence` (share of confidently read words, lowest over its question and option images); only
questions with `ocrConfidence >= 0.8` reach the app — about 4,300 recovered, ~9,700 still in the skip
log. Fully scanned Hindi pages are always skipped.

---

## 3. App integration

- [`src/utils/pyq.ts`](../src/utils/pyq.ts) — loading (`loadPyqIndex`, `loadPyqQuestions` with per-chunk
  caching), labels (`sittingLabel`), filtering (`filterPyq`), mock selection (`pickPyqIds` with official
  CBT-1 40:30:30 / CBT-2 50:35:35 ratios and unseen-first ordering) and `buildPyqTestConfig`
  (54 s/question for CBT-1, 45 s for CBT-2, −1/3 negative marking for timed tests).
- [`src/components/PyqView.tsx`](../src/components/PyqView.tsx) — the **Previous Papers** tab:
  *Mock Tests* (quick starts; "Build your own mock" opens Custom Test), *Original Papers* (replay a
  shift in its original order), *Most Repeated*; *Browse & Search* opens the All Questions page.
- [`src/utils/questionFilter.ts`](../src/utils/questionFilter.ts) — the one filter model (`QFilter`) used by
  **Custom Test** and **All Questions**: years (+ match mode *any / every / first asked*), exact exam
  shifts, stage, level, CEN, sections, several 2026 topics (or "no topic matched"), language, repeat count
  (once / 2+ / 3+ / 4+), current affairs (only / hide outdated / hide all), figures, clean text, explanation,
  my status (never attempted / attempted / wrong last time / wrong at least once / correct / left unanswered /
  last 6 days), saved only, hide last 6 days. Exam-shift filters are checked **together on each shift**,
  so "2026 + CBT-1 + Graduate" means a 2026 Graduate CBT-1 shift. `runFilter(…, withFacets)` returns the
  pool plus a count for every option (one pass over the bank, ~40 ms). `composeTest` builds a test from a
  `TestPlan` (count or exact per-section counts, mix CBT-1 / CBT-2 / equal / any / Station Master 2026,
  order, timing, −1/3 / −1/4 / none, practice). `presetGroups` holds the ready-made 2026 patterns.
- [`src/components/CustomTestView.tsx`](../src/components/CustomTestView.tsx) (**Custom Test** tab) and
  [`src/components/AllQuestionsView.tsx`](../src/components/AllQuestionsView.tsx) (**All Questions** tab), with
  [`QuestionFilters.tsx`](../src/components/QuestionFilters.tsx) and the shared cards in
  [`pyqUi.tsx`](../src/components/pyqUi.tsx). Both pages remember their state in `localStorage`
  (see [`ARCHITECTURE.md`](ARCHITECTURE.md) §2).
- **No repeats within 6 days** ([`src/utils/attempts.ts`](../src/utils/attempts.ts)): every question opened in a
  submitted test or practice is logged with its result. Custom tests and PYQ mocks leave out questions from
  the last `REPEAT_BLOCK_DAYS` (6) days; the Custom Test page can turn this off per test. *Original Papers*
  and "Practice these" lists are not filtered (the user picked those exact questions). English and Hindi
  versions of a question have different ids, so they are tracked separately.
- **Stage of unlabelled shifts**: 47 CEN 05/2024 Graduate shifts (5–24 Jun 2025), 13 CEN 01/2019 shifts
  (Dec 2020 – Mar 2021) and 3 shifts of 17–19 Jan 2017 do not print CBT-1/CBT-2. `buildIndex` fills the stage
  from the official CBT windows (`STAGE_WINDOWS` in `pyq.ts`, `PyqSitting.stageInferred`), so stage filters
  include them.
- **2026 syllabus mode** (`UserSettings.syllabus2026Mode`, default on, toggle at the top of the tab):
  quick starts and filters start from papers asked in `CURRENT_PATTERN_FROM` (2025) onwards, and
  `hideOutdated` drops time-sensitive GA questions last asked before 2025 (their answers may have
  changed). Users can still pick older years. *Original Papers* always replays a paper unchanged.
  Turning the mode off restores the old behaviour (all years).
- **2026 topic filter**: `PyqFilter.topic` filters by the `tags.json` sub-topic (names match
  `SYLLABUS` in `src/data/syllabus.ts`). Tags are keyword based (English + Hindi), so they are
  approximate; untagged (`-1`) does **not** mean out of syllabus, and such questions are never hidden.
- **Station Master CEN 08/2026 mock** (`pickSm2026Ids`, `SM2026_SECTIONS`): 100 Qs / 120 min / −1/3.
  Basic Science & Maths 30 (12 General Science + 18 maths), Data Analysis & Interpretation 30
  (DI → Data Sufficiency / Venn → Statistics / Percentage), Logical Capability 20, Mental Reasoning 20.
  The bank has no English Reading Comprehension, so Logical Capability uses reasoning only (the app
  says so). The simulator groups sections by `category`, so it shows GA / Maths / Reasoning tabs.
- PYQ questions are converted to the normal `Question` type (with optional `images`, `optionImages`,
  `passage`, `source`) and run through the existing `ExamSimulator`, `TestResultView` and PDF export.
  `App.tsx` keeps loaded PYQs in `pyqQuestions` (session only); the curated `questions.json` bank is
  unchanged.
- `QuestionAttemptDetail.askedIn` stores the exam shifts with each attempt, so history and PDFs show
  them after a reload.

---

## 4. Hindi + English for every question (`t/<chunk>.json`)

Each source paper is in one language, and English and Hindi papers of the same shift are different candidates'
sheets, so almost no question exists in both (only ~300 certain twins). To read every question in Hindi, English
or both, each question gets its other language in `public/pyq/t/<chunk>.json`:

```jsonc
{ "PYQ_…": { "q": "question", "o": ["4 options, same order"], "p": "passage", "e": "explanation", "s": "ai" } }
```
- `s`: `paper` = official twin (`scripts/pair_pyq_twins.py --write`: same section + answer, identical numbers in
  question and options, no OCR), `ai` = Claude translation, `same` = nothing to translate (numbers / formulas / images).
- **`scripts/translate_pyq.mjs`** (Claude Sonnet 5.5, Message Batches at half price; needs `ANTHROPIC_API_KEY` or
  `ant auth login`): `status` (what is left + rough cost), `sample [n]` (translate a few now to check quality),
  `submit [--limit N]`, `collect [--wait]`. It re-runs safely: done questions and open batches are skipped, and a
  translation that changes a number, drops an option or repeats an option is rejected and sent again next `submit`.
  Batch ids are kept in `scripts/.translate/state.json` (git-ignored).
- **App** (`toQuestion` in `pyq.ts`): English always goes to `question` / `options`, Hindi to `questionHi` / `optionsHi`
  (+ `passageHi`, `explanationHi`), so the Navbar switch **हिं + EN / हिंदी / EN** (`settings.language`, shared through
  `LanguageContext` in `src/utils/language.ts`) works the same everywhere. Without a usable translation the original
  text shows in every mode, so no question is ever hidden by the language setting. An "AI translation" note is shown
  under questions whose visible text is machine-translated. `source.originalLang` keeps the paper language; the
  filter **Asked in (paper language)** (`QFilter.paperLang`) still lets you pick it, default *Any*.
- After rebuilding the bank (new ids), re-run `pair_pyq_twins.py --write` and `translate_pyq.mjs submit` — only new
  questions are translated.

## 5. Verification

```powershell
node scripts/check_pyq.mjs
node scripts/tag_pyq_2026.mjs   # re-run after rebuilding the bank; --report prints coverage + untagged samples
```
`tag_pyq_2026.mjs` (2026-11-26, 49,385-question bank): GA 16580/19917 tagged (83.2%, 4604 time-sensitive),
Maths 13803/15853 (87.1%), Reasoning 13179/13615 (96.8%); 1,026 time-sensitive GA questions were last asked
before 2025 (hidden in 2026 syllabus mode).
Expected (2026-12-09): `{ questions: 49489, bodies: 49489, uniqueIds: 49489, papers: 620, sittings: 343, chunks: 55, imageRefs: 9829, askedTwicePlus: 452, problems: 0 }`.
