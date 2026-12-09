# RRB NTPC & Station Master 2026 — Bilingual Exam Prep & CBT Simulator

A responsive, bilingual (**Hindi + English**), local-first React + TypeScript + Tailwind CSS preparation suite tailored for **RRB NTPC (CBT-1 & CBT-2)** and **RRB Station Master (Level-6 & CBAT)**.

- **Live App (Phone & Desktop):** https://dvcodeworld.github.io/rrb-ntpc-2026-prep/
- **Repository:** https://github.com/dvCodeWorld/rrb-ntpc-2026-prep

## Features
- **Previous Year Papers (PYQ) — 49,489 real questions (2016–2026), English & Hindi:** every question appears once and shows each exam shift it was asked in (e.g. `CBT-1 · 11 Jan 2021 · Shift 2`). Year / stage / level / section / language mock builder, full CBT-1 & CBT-2 PYQ mocks with official section ratios, replay of original shift papers, **Most Repeated** questions (asked in 2+ exams), and full-text search in English & Hindi. Data in `public/pyq/` is loaded on demand ([`docs/PYQ_BANK.md`](docs/PYQ_BANK.md)).
- **Custom Test Builder:** make any test from the PYQ bank — `2026 only`, `2025–2026` mix or any years, exact exam shifts, CBT-1 / CBT-2, Graduate / UG, CEN, sections, several 2026 topics at once, language, repeat count, current affairs, figures, your own right / wrong history; choose the number of questions (or an exact count per section), section mix (CBT-1 40:30:30, CBT-2 50:35:35, equal, Station Master 2026), order, timer and negative marking. 15 ready-made 2026-focused patterns, and you can save your own.
- **No repeats within a week:** every question you see in a submitted test is logged in the browser; generated tests leave it out for **6 days**.
- **All Questions page:** the whole bank with every filter above, live counts on each option, sort, search (words or question id), and tags showing your history per question (attempted n times, correct n times, wrong n times, left unanswered, last result). The last filters, sort, search and page are restored on your next visit.
- **2026 syllabus mode:** PYQ mocks start from the latest (2025–26) papers and hide old current-affairs questions whose answers may have changed; filter PYQs by 2026 syllabus topic; and take a **Station Master CEN 08/2026** mock (100 Qs, 120 min: Basic Science & Maths, Data Analysis & Interpretation, Logical Capability, Mental Reasoning).
- **Bilingual Exam Interface (`हिं + EN` / `हिंदी` / `EN`):** Switch languages anytime in the navbar or mid-exam without losing selected answers.
- **Official 2026 Syllabus Categorization:** General Awareness, Mathematics, General Intelligence & Reasoning, and Station Master CBAT across 45 official sub-categories.
- **Weighted Mock Generators:** CBT-1 (`40:30:30`, `-1/3` negative marking), CBT-2 (`50:35:35`, `-1/3` negative marking), Station Master CBAT Battery (`0` negative marking), and Custom Topic Drill Builder.
- **TCS iON–Style CBT Simulator:** Countdown timer, section switcher, 5-state Question Palette (`Not Visited`, `Not Answered`, `Answered`, `Marked`, `Answered & Marked`), and support for both **MCQ** and **Fill-in-the-Blank** questions.
- **Interactive CBAT Psycho Lab:** Timed Track/Station Memory recall, Selective Attention (Sum of Odd Numbers), and Spatial Shortest Route drills.
- **Local Persistence (`localStorage`):** Tracks seen question IDs (with unseen-first prioritization), a per-question attempt log (6-day no-repeat rule, right / wrong counts), bookmarks, test history, custom imported JSON questions, the All Questions filters and saved test patterns.
- **Client-Side PDF Scorecards:** Exports downloadable A4 scorecards and complete answer keys with explanations using `jspdf` and `jspdf-autotable` (Hindi text rendered correctly; PYQ rows include where the question was asked).
- **Mobile-first:** every screen, the exam simulator and the PYQ tab are designed for phone screens first.
- **Installable & offline (PWA):** add it to your phone or desktop from the browser (the **Install app** button, or Share → Add to Home Screen on iPhone). The app opens without internet after the first visit; **Study offline** on the Dashboard also saves all 49,000+ questions (about 23 MB) so every mock works offline. New versions show a *Reload* prompt.

## Quick Start
```powershell
npm install
npm run dev
```

## Build & Verification
```powershell
npm run build
npm run lint
```

## AI Agent Memory & Documentation
- [`AGENT.md`](AGENT.md) — Primary AI agent memory, invariants, and update protocol.
- [`docs/EXAM_SPEC_2026.md`](docs/EXAM_SPEC_2026.md) — Web-verified 2026 RRB NTPC & Station Master exam specifications, dates, CBAT T-score 42 rules, normalization formula, and A-2 medical standards.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Application architecture, state contracts, scoring logic, and PDF pipeline.
- [`docs/DATA_MAINTENANCE.md`](docs/DATA_MAINTENANCE.md) — Step-by-step instructions to update exam data and expand `src/data/questions.json`.
- [`docs/PYQ_BANK.md`](docs/PYQ_BANK.md) — Previous-Year-Question bank: formats, build pipeline, verification.
