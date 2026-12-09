import type { ExamCategory } from '../types/exam';
import { SM2026_SECTIONS } from './sm2026Syllabus';

export interface SyllabusCategoryMeta {
  category: ExamCategory;
  /** NTPC = CEN 06/2026 (Graduate) & 07/2026 (UG) CBT-1/CBT-2; SM = Station Master CEN 08/2026. */
  exam: 'NTPC' | 'SM';
  shortName: string;
  cbt1WeightLabel: string;
  cbt2WeightLabel: string;
  cbt1Questions: number;
  cbt2Questions: number;
  cbt1SharePercent: number;
  cbt2SharePercent: number;
  color: string;
  badgeClass: string;
  accentHex: string;
  description: string;
  subCategories: string[];
}

const SM_STYLE: Record<string, Pick<SyllabusCategoryMeta, 'color' | 'badgeClass' | 'accentHex'>> = {
  'Basic Science & Mathematics': { color: 'teal', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200', accentHex: '#0d9488' },
  'Data Analysis & Interpretation': { color: 'sky', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200', accentHex: '#0284c7' },
  'Logical Capability': { color: 'violet', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200', accentHex: '#7c3aed' },
  'Mental Reasoning': { color: 'orange', badgeClass: 'bg-orange-50 text-orange-700 border-orange-200', accentHex: '#ea580c' },
};

export const SYLLABUS: SyllabusCategoryMeta[] = [
  {
    category: 'General Awareness',
    exam: 'NTPC',
    shortName: 'General Awareness',
    cbt1WeightLabel: 'CBT-1: 40 of 100 Qs',
    cbt2WeightLabel: 'CBT-2: 50 of 120 Qs',
    cbt1Questions: 40,
    cbt2Questions: 50,
    cbt1SharePercent: 40,
    cbt2SharePercent: 42,
    color: 'indigo',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accentHex: '#4f46e5',
    description:
      'Current Affairs, CBSE-level Science, History, Geography, Polity, Economy, Static GK, Space & Nuclear Tech, Computers & Environment.',
    subCategories: [
      'Current Affairs (National & International)',
      'General Science (Physics, Chemistry, Biology - up to 10th CBSE)',
      'Indian History & Freedom Struggle',
      'Indian & World Geography',
      'Indian Polity & Governance',
      'Indian Economy',
      'Static GK (Art & Culture, Awards, Sports, Books, Monuments)',
      'Science & Technology (Space & Nuclear)',
      'Basics of Computers & Environment',
    ],
  },
  {
    category: 'Mathematics',
    exam: 'NTPC',
    shortName: 'Mathematics',
    cbt1WeightLabel: 'CBT-1: 30 of 100 Qs',
    cbt2WeightLabel: 'CBT-2: 35 of 120 Qs',
    cbt1Questions: 30,
    cbt2Questions: 35,
    cbt1SharePercent: 30,
    cbt2SharePercent: 29,
    color: 'emerald',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentHex: '#059669',
    description:
      'Arithmetic, Number Systems, Mensuration, Elementary Algebra, Geometry, Trigonometry, Statistics & Data Interpretation.',
    subCategories: [
      'Number System',
      'Simplification & BODMAS',
      'Decimals & Fractions',
      'LCM & HCF',
      'Ratio & Proportion',
      'Percentage',
      'Mensuration (2D & 3D)',
      'Time & Work',
      'Time, Speed & Distance',
      'Simple & Compound Interest',
      'Profit & Loss',
      'Elementary Algebra',
      'Geometry & Trigonometry',
      'Elementary Statistics',
      'Data Interpretation',
    ],
  },
  {
    category: 'General Intelligence & Reasoning',
    exam: 'NTPC',
    shortName: 'Reasoning',
    cbt1WeightLabel: 'CBT-1: 30 of 100 Qs',
    cbt2WeightLabel: 'CBT-2: 35 of 120 Qs',
    cbt1Questions: 30,
    cbt2Questions: 35,
    cbt1SharePercent: 30,
    cbt2SharePercent: 29,
    color: 'amber',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    accentHex: '#d97706',
    description:
      'Verbal & Non-Verbal Reasoning, Series, Coding-Decoding, Syllogisms, Puzzles, Data Sufficiency & Decision Making.',
    subCategories: [
      'Analogies',
      'Number & Alphabet Series',
      'Coding-Decoding',
      'Mathematical Operations',
      'Similarities & Differences',
      'Blood Relations',
      'Analytical Reasoning',
      'Syllogism',
      'Jumbling',
      'Venn Diagrams',
      'Puzzles',
      'Data Sufficiency',
      'Statement-Conclusion & Courses of Action',
      'Decision Making',
      'Direction & Distance',
      'Ranking',
    ],
  },
  ...SM2026_SECTIONS.map(
    (sec): SyllabusCategoryMeta => ({
      category: sec.category,
      exam: 'SM',
      shortName: sec.category === 'Basic Science & Mathematics' ? 'Science & Maths' : sec.category,
      cbt1WeightLabel: `SM CBT: ${sec.questions} of 100 Qs`,
      cbt2WeightLabel: `Part ${sec.part}`,
      cbt1Questions: sec.questions,
      cbt2Questions: 0,
      cbt1SharePercent: sec.questions,
      cbt2SharePercent: 0,
      ...SM_STYLE[sec.category],
      description: sec.note ?? sec.groups.map((g) => g.label).join(' • '),
      subCategories: sec.groups.flatMap((g) => g.topics),
    }),
  ),
  {
    category: 'Station Master Special — CBAT',
    exam: 'SM',
    shortName: 'CBAT Psycho',
    cbt1WeightLabel: 'SM Stage 2 (after CBT)',
    cbt2WeightLabel: '30% of final merit',
    cbt1Questions: 0,
    cbt2Questions: 0,
    cbt1SharePercent: 0,
    cbt2SharePercent: 0,
    color: 'rose',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    accentHex: '#e11d48',
    description:
      'Computer-Based Aptitude Test — Station Master stage 2 only (not for NTPC from 2026). Qualifying with T-score ≥ 42 in every battery. Drills follow the earlier RDSO battery pattern; CEN 08/2026 does not name the batteries.',
    subCategories: [
      'Memory Test (Track/Station Memory)',
      'Selective Attention (Odd Figure / Sum of Odd Numbers)',
      'Spatial Scanning (Shortest Route Finder)',
      'Information Ordering',
      'Personality/Situational Judgment',
    ],
  },
];

export interface ExamPattern {
  id: 'cbt1' | 'cbt2' | 'sm2026' | 'cbat';
  exam: 'NTPC' | 'SM';
  name: string;
  /** Notification / stage line shown under the name. */
  stage: string;
  totalQuestions: number;
  durationMinutes: number;
  negativeMarking: string;
  sections: Array<{ name: string; questions: number; weightage: string }>;
  note?: string;
}

/**
 * Verified 2026 patterns (docs/EXAM_SPEC_2026.md). NTPC 2026 has no CBAT and no typing test (CBTST):
 * CBT-1 → CBT-2 → DV → Medical. Station Master moved to its own notification (CEN 08/2026).
 */
export const EXAM_PATTERNS: ExamPattern[] = [
  {
    id: 'cbt1',
    exam: 'NTPC',
    name: 'RRB NTPC CBT-1 (Screening)',
    stage: 'CEN 06/2026 Graduate & 07/2026 UG · Stage 1 · qualifying only',
    totalQuestions: 100,
    durationMinutes: 90,
    negativeMarking: '1/3 mark deducted per wrong answer',
    sections: [
      { name: 'General Awareness', questions: 40, weightage: '40 Qs' },
      { name: 'Mathematics', questions: 30, weightage: '30 Qs' },
      { name: 'General Intelligence & Reasoning', questions: 30, weightage: '30 Qs' },
    ],
    note: 'No English section. CBT-1 marks are not counted in the final merit.',
  },
  {
    id: 'cbt2',
    exam: 'NTPC',
    name: 'RRB NTPC CBT-2 (Mains)',
    stage: 'Stage 2 · decides merit · then DV & Medical',
    totalQuestions: 120,
    durationMinutes: 90,
    negativeMarking: '1/3 mark deducted per wrong answer',
    sections: [
      { name: 'General Awareness', questions: 50, weightage: '50 Qs' },
      { name: 'Mathematics', questions: 35, weightage: '35 Qs' },
      { name: 'General Intelligence & Reasoning', questions: 35, weightage: '35 Qs' },
    ],
    note: 'From 2026 there is no CBAT and no typing skill test (CBTST) for NTPC posts.',
  },
  {
    id: 'sm2026',
    exam: 'SM',
    name: 'Station Master CBT (CEN 08/2026)',
    stage: 'Single-stage CBT · 70% of final merit',
    totalQuestions: 100,
    durationMinutes: 120,
    negativeMarking: '1/3 mark deducted per wrong answer • No General Awareness',
    sections: SM2026_SECTIONS.map((s) => ({
      name: s.category === 'Logical Capability' ? 'Logical Capability (incl. English RC)' : s.category,
      questions: s.questions,
      weightage: `${s.questions} Qs`,
    })),
    note: 'Min. marks: UR/EWS 40%, OBC-NCL/SC 30%, ST 25%. Section split is indicative.',
  },
  {
    id: 'cbat',
    exam: 'SM',
    name: 'Station Master — CBAT (Stage 2)',
    stage: '8× vacancies called · 30% of final merit',
    totalQuestions: 5,
    durationMinutes: 45,
    negativeMarking: 'No negative marking • Minimum T-Score 42 in each battery',
    sections: [
      { name: 'Memory Test (Track/Station)', questions: 1, weightage: 'Battery 1' },
      { name: 'Selective Attention (Odd / Sum)', questions: 1, weightage: 'Battery 2' },
      { name: 'Spatial Scanning (Shortest Route)', questions: 1, weightage: 'Battery 3' },
      { name: 'Information Ordering', questions: 1, weightage: 'Battery 4' },
      { name: 'Personality / Situational Judgment', questions: 1, weightage: 'Battery 5' },
    ],
    note: 'Battery names follow the earlier RDSO pattern — CEN 08/2026 does not list them. English & Hindi only.',
  },
];

/** Every category, in exam order (NTPC sections, Station Master sections, CBAT). */
export const ALL_CATEGORIES: ExamCategory[] = SYLLABUS.map((c) => c.category);

/** NTPC CBT sections (GA / Maths / Reasoning). */
export const NTPC_CATEGORIES: ExamCategory[] = SYLLABUS.filter((c) => c.exam === 'NTPC').map((c) => c.category);

export function matchesSubCategory(questionSubCategory: string, syllabusSubCategory: string): boolean {
  const q = questionSubCategory.toLowerCase().trim();
  const s = syllabusSubCategory.toLowerCase().trim();
  if (q === s) return true;
  if (s.startsWith(q) || q.startsWith(s)) return true;
  // Handle slight punctuation variations like "Indian Polity" -> "Indian Polity & Governance"
  const qWords = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const sClean = s.replace(/[^a-z0-9\s]/g, ' ');
  return qWords.length >= 2 && qWords.every((w) => sClean.includes(w));
}
