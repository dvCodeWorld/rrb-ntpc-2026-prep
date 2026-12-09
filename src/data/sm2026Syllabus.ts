import type { ExamCategory } from '../types/exam';

/**
 * RRB Station Master — CEN 08/2026 (standalone notification, Pay Level 6, 1,265 posts).
 *
 * Source: CEN 08/2026 syllabus as reproduced by Adda247 / Testbook (Dec 2026); see
 * docs/EXAM_SPEC_2026.md. Topic names below follow the notice's wording. The notice says topics are
 * "illustrative and not necessarily exhaustive" and the section split is indicative, but General
 * Awareness is NOT part of the syllabus — so nothing outside these lists goes into a Station Master
 * mock.
 *
 * Topic names must match `SM_RULES` in scripts/tag_pyq_2026.mjs (PYQ tagging).
 */
export type SmSectionName = Extract<
  ExamCategory,
  'Basic Science & Mathematics' | 'Data Analysis & Interpretation' | 'Logical Capability' | 'Mental Reasoning'
>;

export interface SmTopicGroup {
  label: string;
  labelHi: string;
  topics: string[];
}

export interface SmSection {
  category: SmSectionName;
  /** Part of the notice: A = Basic Science, Mathematical & Analytical Capability (60). */
  part: 'A' | 'B' | 'C';
  partName: string;
  questions: number;
  nameHi: string;
  groups: SmTopicGroup[];
  note?: string;
}

export const SM2026_CEN = 'CEN 08/2026';
export const SM2026_DURATION_MINUTES = 120;
export const SM2026_TOTAL_QUESTIONS = 100;

export const SM2026_SECTIONS: SmSection[] = [
  {
    category: 'Basic Science & Mathematics',
    part: 'A',
    partName: 'Basic Science, Mathematical & Analytical Capability (60)',
    questions: 30,
    nameHi: 'आधारभूत विज्ञान एवं गणित',
    groups: [
      {
        label: 'Mathematics (basic level)',
        labelHi: 'गणित (आधारभूत स्तर)',
        topics: [
          'Number System',
          'Ratio & Proportions',
          'Averages',
          'Percentages',
          'Profit, Loss & Discounts',
          'Time, Speed & Distance',
          'Time & Work (Power & Work)',
          'Algebra & Linear Equations',
          'Arithmetic Progression',
          'LCM & HCF',
          'Geometry & Trigonometry',
          'Area & Volumes',
          'Probability & Statistics',
        ],
      },
      {
        label: 'Basic Science (within the same 30 marks)',
        labelHi: 'आधारभूत विज्ञान (इन्हीं 30 अंकों में)',
        topics: [
          'Units & Measurements',
          'Mass, Weight & Density',
          'Work, Power & Energy',
          'Kinetic Energy',
          'Friction',
          'Speed, Velocity & Relative Velocity',
          'Heat & Temperature',
          'Basic Electricity',
          'Levers & Simple Machines',
        ],
      },
    ],
    note: 'Science is only these physics basics — no Chemistry or Biology. Probability & Statistics are basic level.',
  },
  {
    category: 'Data Analysis & Interpretation',
    part: 'A',
    partName: 'Basic Science, Mathematical & Analytical Capability (60)',
    questions: 30,
    nameHi: 'डेटा विश्लेषण एवं व्याख्या',
    groups: [
      {
        label: 'Multi-source data: text, tables and graphics',
        labelHi: 'बहु-स्रोत डेटा: पाठ, तालिका और ग्राफ़िक्स',
        topics: [
          'Multi-source Data Analysis',
          'Textual Data',
          'Tabular Data',
          'Charts & Graphs',
          'Scatter Plots',
          'Pie Charts',
          'Statistical Curve Distribution',
          'Venn Diagrams',
          'Data Sufficiency',
          'Data Arrangement',
          'Drawing Inferences',
        ],
      },
    ],
  },
  {
    category: 'Logical Capability',
    part: 'B',
    partName: 'Logical Capability (20)',
    questions: 20,
    nameHi: 'तार्किक क्षमता',
    groups: [
      {
        label: 'Logical Reasoning',
        labelHi: 'तार्किक विवेचन',
        topics: [
          'Binary Logic',
          'Syllogism',
          'Clocks & Calendars',
          'Assumptions',
          'Blood Relations & Family Tree',
          'Logic Puzzles',
        ],
      },
      {
        label: 'Reading Comprehension (English only)',
        labelHi: 'रीडिंग कॉम्प्रिहेंशन (केवल अंग्रेज़ी)',
        topics: ['English Reading Comprehension'],
      },
    ],
    note: 'Reading Comprehension passages (History, Society, Literature, Science, Environment, Abstract, Mythology, Technology, Culture) are in English only.',
  },
  {
    category: 'Mental Reasoning',
    part: 'C',
    partName: 'Mental Reasoning (20)',
    questions: 20,
    nameHi: 'मानसिक तर्क',
    groups: [
      {
        label: 'Mental Reasoning',
        labelHi: 'मानसिक तर्क',
        topics: ['Analogy', 'Series Completion', 'Coding-Decoding', 'Ranking & Arrangements'],
      },
    ],
  },
];

export const SM2026_CATEGORIES: SmSectionName[] = SM2026_SECTIONS.map((s) => s.category);

const SECTION_OF_TOPIC = new Map<string, SmSectionName>(
  SM2026_SECTIONS.flatMap((s) => s.groups.flatMap((g) => g.topics.map((t) => [t, s.category] as const))),
);

export function smSectionOfTopic(topic: string | null | undefined): SmSectionName | null {
  return topic ? (SECTION_OF_TOPIC.get(topic) ?? null) : null;
}

export function isSmCategory(c: ExamCategory): c is SmSectionName {
  return (SM2026_CATEGORIES as ExamCategory[]).includes(c);
}

export function smTopics(section: SmSectionName): string[] {
  return SM2026_SECTIONS.find((s) => s.category === section)?.groups.flatMap((g) => g.topics) ?? [];
}

/** Science share inside "Basic Science & Mathematics" (the notice gives no split; 1/3 keeps maths dominant). */
export const SM2026_SCIENCE_IN_SECTION = 10;
/** Reading Comprehension questions inside "Logical Capability" (one passage). */
export const SM2026_RC_IN_SECTION = 5;

/** Stage list for the selection process card. */
export const SM2026_STAGES = [
  { name: 'Single-stage CBT', detail: '100 Qs · 120 min · −1/3 · 70% of final merit' },
  { name: 'CBAT (aptitude / psycho test)', detail: 'T-score ≥ 42 in every battery, no relaxation · 30% of merit' },
  { name: 'Document Verification', detail: 'Qualifying' },
  { name: 'Medical (A-2)', detail: '6/9, 6/9 distant & Sn 0.6 near vision without glasses' },
];

/** Things the notice says that candidates get wrong most often. */
export const SM2026_NOTES = [
  'General Awareness / current affairs is NOT in the Station Master 2026 CBT.',
  'There is one CBT only (no CBT-2). CBAT is the second stage and needs T-score 42 in each battery.',
  'Section split is indicative; topics are illustrative, not exhaustive. Minimum CBT marks: UR/EWS 40%, OBC-NCL/SC 30%, ST 25%.',
  'CBAT battery names are not listed in CEN 08/2026; the CBAT Lab drills follow the earlier RDSO battery pattern.',
];
