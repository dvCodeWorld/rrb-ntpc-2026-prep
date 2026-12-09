# RRB NTPC & Station Master 2026 — Verified Exam Specification

> **Last Web-Verified:** `2026-12-09` (Station Master CEN 08/2026 syllabus & NTPC 2026 changes)  
> **Scope:** Official exam patterns, 2026 CEN notifications, CBAT/RDSO psycho-test scoring rules, normalization, medical standards, and factual audit of the local `questions.json` bank.

---

## 1. Official 2026 Notification Tracks

Starting in 2026, RRB split Station Master recruitment into a standalone notification alongside the general NTPC Graduate notification. Both tracks are documented here so the app and AI agents stay accurate across cycles.

### Track A: RRB NTPC Graduate (CEN 06/2026) & Classic NTPC Stages
- **Vacancies:** **3,548** Graduate-level vacancies (CEN 06/2026).
- **Tentative Schedule:** CBT-1 tentatively planned to begin in the **4th week of December 2026**.
- **Notable 2026 Rule Change:** Under CEN 06/2026, the **Computer-Based Typing Skill Test (CBTST)** for typist-related graduate posts (*Senior Clerk cum Typist*, *Junior Accounts Assistant cum Typist*) was **dispensed with**; basic computer/typing proficiency is assessed post-joining.
- **Selection Stages:** `CBT-1 (Screening)` -> `CBT-2 (Mains / Merit)` -> `Document Verification (DV)` -> `Medical Examination`.
- **2026 change (Testbook, Careerpower, Dec 2026):** no CBAT and no typing skill test (CBTST) for any NTPC post from 2026 — selection is CBT-1 + CBT-2 only, then DV & Medical. Undergraduate posts (CEN 07/2026, 1,688 vacancies, notified 14 Oct 2026) use the same CBT-1/CBT-2 pattern; graduate papers are harder.
- **Subjects (both stages):** General Awareness, Mathematics, General Intelligence & Reasoning. No English section.

#### CBT-1 Pattern (Screening)
| Parameter | Value |
| :--- | :--- |
| **Total Questions / Marks** | **100 Questions / 100 Marks** (1 mark per correct answer) |
| **Duration** | **90 Minutes** (**120 Minutes** for eligible PwBD candidates with scribe) |
| **Negative Marking** | **1/3rd mark** deducted per incorrect answer |
| **General Awareness** | **40 Questions** (40%) |
| **Mathematics** | **30 Questions** (30%) |
| **General Intelligence & Reasoning** | **30 Questions** (30%) |
| **Shortlisting to CBT-2** | **20x** community-wise vacancies |

#### CBT-2 Pattern (Mains)
| Parameter | Value |
| :--- | :--- |
| **Total Questions / Marks** | **120 Questions / 120 Marks** (1 mark per correct answer) |
| **Duration** | **90 Minutes** (**120 Minutes** for eligible PwBD candidates with scribe) |
| **Negative Marking** | **1/3rd mark** deducted per incorrect answer |
| **General Awareness** | **50 Questions** (50/120 ≈ 42%) |
| **Mathematics** | **35 Questions** (35/120 ≈ 29%) |
| **General Intelligence & Reasoning** | **35 Questions** (35/120 ≈ 29%) |

#### Minimum Qualifying Marks (CBT Stages)
- **UR & EWS:** `40%`
- **OBC (NCL):** `30%`
- **SC:** `30%`
- **ST:** `25%`
- *(PwBD candidates may receive a `2%` relaxation if there is a shortage against reserved vacancies. Actual shortlisting cut-offs are governed by merit & normalization.)*

---

### Track B: Standalone RRB Station Master (CEN 08/2026)
> Re-verified `2026-12-09` against the CEN 08/2026 syllabus sheet (Adda247 PDF, text layer read in full), the Adda247 article (7 Dec 2026) and Testbook (8 Dec 2026). The official notice on rrb.indianrailways.gov.in refused automated fetches — re-check there when the CBT date is announced.

- **Post & Pay:** Station Master, **Pay Level 6** (7th CPC, starting basic pay **₹35,400/month** + allowances).
- **Vacancies:** **1,265** vacancies across RRBs/Railway Zones. Station Master is **no longer an NTPC post** from 2026.
- **Eligibility:** Bachelor's Degree in any discipline from a recognized university; Age **20–33 years** (general/UR), with standard upper-age relaxations (+3 yrs OBC-NCL, +5 yrs SC/ST, plus Ex-SM/PwBD per Govt norms).
- **Important Dates (CEN 08/2026):**
  - Notification Released: **26 Oct 2026**
  - Online Applications: **27 Oct 2026 – 25 Nov 2026 (11:59 PM)**
  - Fee Payment Deadline: **27 Nov 2026**
  - Application Correction Window: **28 Nov 2026 – 7 Dec 2026**
  - CBT / CBAT dates: **to be announced**
- **Selection Process:** `Stage 1: Single-stage CBT (70% of merit)` -> `Stage 2: CBAT (qualifying + 30% of merit; 8x RRB-wise vacancies, community-wise)` -> `Document Verification` -> `Medical (Standard A-2)`. There is **no CBT-2**.

#### CEN 08/2026 Single-Stage CBT Pattern
| Part | Section | Questions / Marks |
| :--- | :--- | :---: |
| **A** | **Basic Science, Mathematical & Analytical Capability** | **60** |
| A | • Basic Science & Mathematics | (30) |
| A | • Data Analysis & Interpretation | (30) |
| **B** | **Logical Capability** (Logical Reasoning + English Reading Comprehension) | **20** |
| **C** | **Mental Reasoning** | **20** |
| | **Total** | **100 Qs / 100 Marks** |

- **Duration:** 120 minutes (composite). **Negative marking:** 1/3 per wrong answer. Normalisation for multi-shift CBT.
- **Medium:** English, Hindi + 13 regional languages (chosen at application). **Reading Comprehension passages are English-only.**
- **Section split is indicative** (may vary slightly); topics are *illustrative and not necessarily exhaustive*.
- **General Awareness is NOT part of the syllabus.**
- **Minimum CBT marks:** UR 40%, EWS 40%, OBC-NCL 30%, SC 30%, ST 25% (Ex-Servicemen: as per own community).

#### CEN 08/2026 Syllabus (topic names as used in `src/data/sm2026Syllabus.ts`)
- **Basic Science & Mathematics (30)**
  - *Mathematics (basic level):* Number System; Ratio & Proportions; Averages; Percentages; Profit, Loss & Discounts; Time, Speed & Distance; Power & Work (Time & Work); Algebra; Linear Equations; Arithmetic Progression; LCM & HCF; Geometry & Trigonometry; Area & Volumes; Probability & Statistics (both basic level).
  - *Basic Science (within the same 30):* Units; Measurements; Mass, Weight & Density; Work, Power & Energy; Kinetic Energy; Friction; Speed, Velocity & Relative Velocity; Heat & Temperature; Basic Electricity; Levers & Simple Machines. (Physics basics only — no Chemistry/Biology.)
- **Data Analysis & Interpretation (30):** Multi-source data analysis — examination, analysis and inference drawing from text, tabular data and data represented graphically: Charts; Graphs; Scatter Plot; Pie Chart; Statistical Curve Distribution; Venn Diagrams; Data Sufficiency; Data Arrangement.
- **Logical Capability (20):** Logical Reasoning — Binary Logic; Syllogism; Clocks & Calendars; Assumptions; Blood Relations; Family Tree; logic-based puzzles. Reading Comprehension — English passages on History, Society, Literature, Science, Environment, Abstract topics, Mythology, Technology, Culture (main idea, supporting ideas, application, logical structure, style).
- **Mental Reasoning (20):** Analogy; Series Completion; Coding-Decoding; Ranking & Arrangements.

#### Source differences to keep in mind
- Adda247 says DV/Medical shortlisting is RRB-wise 1:1; Testbook says on combined 70:30 merit.
- No source splits the 20 Logical Capability marks between Logical Reasoning and RC, or Science vs Maths inside the 30. The app uses 10 science + 20 maths and 5 RC (one passage) + 15 reasoning; change `SM2026_SCIENCE_IN_SECTION` / `SM2026_RC_IN_SECTION` in `src/data/sm2026Syllabus.ts` if the notice or first papers show otherwise.
- **CBAT battery names are not listed** in CEN 08/2026 material; the app's CBAT Lab follows the earlier RDSO battery pattern and says so.

---

## 2. Station Master CBAT (RDSO Psycho Test) Rules

Administered by **RDSO** (Research Designs and Standards Organisation, Lucknow) for safety-critical operational posts (Station Master & Traffic Assistant).

1. **5 Test Batteries Generating 6 Scores:**
   - **Intelligence Test:** Odd-figure / pattern classification (typically 5 figures, pick the odd 1).
   - **Selective Attention Test:** Speed vigilance under tight timers (e.g., sum of odd numbers in a row, digit/symbol matching).
   - **Spatial Scanning Test:** Shortest valid route between nodes on a yard/street map while avoiding blocked segments/barriers.
   - **Information Ordering Test:** Rule-based sequential ordering/transformation of shapes, codes, or operational steps.
   - **Personality / Situational Judgment Test:** Evaluates safety mindset, emotional stability, and operational judgment; generates **2 distinct trait scores** (resulting in 6 scores across 5 batteries).
   - *(Note: Track/Station Memory recall is also included in this app's syllabus & CBAT Lab per user specification.)*
2. **No Negative Marking:** `0` marks deducted for wrong answers in CBAT.
3. **Minimum T-Score 42 Rule (Strict Elimination):**
   - Candidates must score a **minimum T-score of 42 in EVERY individual test battery** (and both Personality trait dimensions).
   - **No category relaxation** (UR, EWS, OBC, SC, ST, PwBD must all score `>= 42` in each battery).
   - **Standardization Formula:**
     $$T = 50 + 10 \times \left(\frac{x - \mu}{\sigma}\right)$$
     where $x$ = candidate raw score, $\mu$ = batch mean, $\sigma$ = batch standard deviation.
4. **Final Merit Weightage (Station Master):**
   - **70%** from CBT normalized marks (CBT-2 in classic NTPC; Single-Stage CBT in CEN 08/2026)
   - **30%** from Composite CBAT score

---

## 3. Multi-Shift Equated Percentile Normalization Formula

Used by RRB across multi-shift CBT-1 and CBT-2 examinations:

$$\widehat{M}_{ij} = \left(\frac{\bar{M}_{t}^{g} - M_{q}^{g}}{\bar{M}_{ti} - M_{iq}}\right) \times (M_{ij} - M_{iq}) + M_{q}^{gm}$$

Where:
- $\widehat{M}_{ij}$: Normalized score of candidate $j$ in shift $i$
- $\bar{M}_{t}^{g}$: Average marks of top $0.1\%$ candidates across all shifts
- $M_{q}^{g}$: Mean + Standard Deviation of all candidates across all shifts
- $\bar{M}_{ti}$: Average marks of top $0.1\%$ candidates in shift $i$
- $M_{iq}$: Mean + Standard Deviation in shift $i$
- $M_{ij}$: Raw score of candidate $j$ in shift $i$

---

## 4. Station Master Medical Standard: A-2 (Strict)

- **Distant Vision:** `6/9`, `6/9` **without glasses** (no correction permitted).
- **Near Vision:** `Sn 0.6`, `0.6` **without glasses**.
- **Required Visual Checks:** Colour Vision (Ishihara plates), Binocular Vision, Night Vision, Mesopic Vision.
- **Disqualifications:** Spectacles/contact lenses, **LASIK**, PRK, LASEK, or any refractive correction surgery strictly disqualifies candidates for A-2 posts.

---

## 5. Question Bank Audit Summary (`src/data/questions.json`)

Audited on `2026-11-25` (`86` total questions: `69` `mcq`, `17` `fill_in_blank`):

| Category | Count | Sample Verified Facts |
| :--- | :---: | :--- |
| **General Awareness** | 30 | Kavach 4.0 (RDSO SIL-4 ATP preventing SPAD/collisions), IBCA HQ in New Delhi, Vande Bharat Sleeper, Article 17, 61st Amendment (1988), CSMT UNESCO (2004), Chandrayaan-3 Pragyan rover, Aditya-L1 at L1, Tarapur (1969), First Indian train Bori Bunder–Thane (1853), GST (1 July 2017), Sattriya (Assam), Konark (Eastern Ganga) |
| **Mathematics** | 25 | Verified arithmetic, BODMAS (`48 ÷ 6 × 3 + 12 - 4 = 32`), recurring decimal (`0.3636... = 4/11`), HCF×LCM, mensuration (`1540 cm³`), relative speed, CI, algebra (`x+1/x=5 => 23`), trig (`sin θ=3/5 => tan θ=3/4`), empirical mode (`3·25 - 2·28 = 19`), DI central angle (`144°`) |
| **General Intelligence & Reasoning** | 20 | Series (`3,7,15,31,63 -> 127`), operator substitution (`32`), square diagonals (`8` triangles), Venn (`50 - (30+25-10) = 5`), seating (`Q`), direction (`√(6²+8²)=10`, `North-East`), ranking (`40-13+1=28`), coding (`TRACK=53`) |
| **Station Master Special — CBAT** | 11 | Track/Station memory (`UDAIPUR = Platform 6`), Signal aspect (`Double Yellow`), Odd-sum (`30`, `40`), Odd pattern (`C) [●9●8]`), Shortest route (`8 km`), Dispatch order (`3->1->2->4`), Code transform (`264 -> 674`), Safety SJT |

---

### Station Master bank (`src/data/sm2026/`, 2026-12-09)
152 hand-checked bilingual questions (RC English-only): Basic Science & Mathematics 52 (42 physics across all 9 science topics, AP, probability/statistics, discounts), Data Analysis & Interpretation 60 (every DI topic, charts drawn from data), Logical Capability 35 (Binary Logic, Clocks & Calendars, Assumptions, Family Tree, Logic Puzzles, 2 RC passages), Mental Reasoning 5 (Ranking & Arrangements). Every numeric/clock/calendar/puzzle key is recomputed by `scripts/sm2026/verify_*.cjs`.

## 6. Specification Changelog
- **2026-12-09:** Station Master CEN 08/2026 re-verified and rewritten from the syllabus sheet: Part A 60 (Basic Science & Maths 30 + Data Analysis & Interpretation 30), Logical Capability 20 (incl. English-only RC), Mental Reasoning 20; full topic lists; GA not in syllabus; CBAT battery names not in the notice. NTPC: CBAT and CBTST removed for all NTPC posts from 2026; CBT-2 labels changed from "50%/35%" to question counts. App: 152 hand-checked Station Master questions in `src/data/sm2026/`, strict CEN 08/2026 PYQ tags, Station Master mock in its own four sections.
- **2026-11-25:** Initial creation after live web verification of RRB NTPC (CEN 06/2026), Standalone Station Master (CEN 08/2026), RDSO CBAT 5-battery/6-score T-score 42 rules, Equated Percentile Normalization, A-2 medical criteria, and Railway current affairs (`Kavach 4.0`, `IBCA`, `Vande Bharat Sleeper`).
