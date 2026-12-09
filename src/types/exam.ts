export type QuestionType = 'mcq' | 'fill_in_blank';

export type ExamLanguage = 'both' | 'hi' | 'en';

/**
 * RRB NTPC (CEN 06/2026 & 07/2026) sections, then the four CBT sections of the standalone
 * Station Master notification (CEN 08/2026), then the Station Master CBAT (stage 2).
 */
export type ExamCategory =
  | 'General Awareness'
  | 'Mathematics'
  | 'General Intelligence & Reasoning'
  | 'Basic Science & Mathematics'
  | 'Data Analysis & Interpretation'
  | 'Logical Capability'
  | 'Mental Reasoning'
  | 'Station Master Special — CBAT';

/** Chart / table label: plain text, or English + Hindi. */
export type FigLabel = string | { en: string; hi: string };

/**
 * Data drawn by the DataFigure component (Data Analysis & Interpretation questions).
 * Venn `regions` keys are the exclusive regions: A, B, C, AB, AC, BC, ABC and `none` (outside every set).
 */
export type DataFigure =
  | { kind: 'table'; title?: FigLabel; columns: FigLabel[]; rows: FigLabel[][]; note?: FigLabel }
  | {
      kind: 'bar' | 'line';
      title?: FigLabel;
      categories: FigLabel[];
      series: Array<{ name: FigLabel; values: number[] }>;
      xLabel?: FigLabel;
      yLabel?: FigLabel;
      unit?: string;
      note?: FigLabel;
    }
  | {
      kind: 'pie';
      title?: FigLabel;
      slices: Array<{ label: FigLabel; value: number }>;
      /** '%' (shares), '°' (central angles) or a unit such as '₹ crore' */
      unit?: string;
      note?: FigLabel;
    }
  | {
      kind: 'scatter';
      title?: FigLabel;
      xLabel: FigLabel;
      yLabel: FigLabel;
      points: Array<{ x: number; y: number; label?: string }>;
      /** draw the y = x reference line */
      diagonal?: boolean;
      note?: FigLabel;
    }
  | {
      kind: 'normal';
      title?: FigLabel;
      mean: number;
      sd: number;
      xLabel?: FigLabel;
      /** shaded interval, in the variable's own units */
      shadeFrom?: number;
      shadeTo?: number;
      note?: FigLabel;
    }
  | {
      kind: 'venn';
      title?: FigLabel;
      sets: FigLabel[];
      regions: Record<string, number | string>;
      note?: FigLabel;
    };

export type ExamTag = 'CBT-1' | 'CBT-2' | 'Station Master';

/** Where a previous-year question (PYQ) was asked, as read from the original RRB papers. */
export interface QuestionSource {
  /** Number of distinct exam sittings (date + shift) this question appeared in. */
  repeatCount: number;
  /** Human-readable exam sittings, e.g. "CBT-1 · 11 Jan 2021 · Shift 2 (3:00 PM)". */
  askedIn: string[];
  years: number[];
  /** Text was read by OCR from an image/scan; compare with the image if something looks off. */
  ocr?: boolean;
  /** Section was inferred by the text classifier (the paper did not label it). */
  sectionInferred?: boolean;
  /** Note printed in the source paper (e.g. question dropped by RRB). */
  note?: string;
  /** 2026 syllabus sub-topic guessed from keywords (approximate). */
  topic2026?: string;
  /** Station Master CEN 08/2026 syllabus topic (strict keyword match); absent = not in the SM syllabus. */
  smTopic2026?: string;
  /** General Awareness question whose answer depends on when it was asked (office holders, events, rankings). */
  timeSensitive?: boolean;
}

export interface Question {
  id: string;
  type: QuestionType;
  category: ExamCategory;
  subCategory: string;
  examTag: ExamTag[];
  question: string;
  questionHi?: string;
  options: string[];
  optionsHi?: string[];
  correctAnswer: string;
  correctAnswerHi?: string;
  explanation: string;
  explanationHi?: string;
  /** Diagram / formula / scan images that belong to the question (URLs). */
  images?: string[];
  /** One image list per option (same order as options). */
  optionImages?: string[][];
  /** Shared passage / table text shown above the question (comprehension sets). */
  passage?: string;
  passageHi?: string;
  passageImages?: string[];
  /** Charts / tables drawn in the app (Data Analysis & Interpretation sets). */
  figures?: DataFigure[];
  /** Questions that share one passage / data set; mocks keep a set together. */
  group?: string;
  /** Short note shown with the question (e.g. "English-only section as per CEN 08/2026"). */
  note?: string;
  noteHi?: string;
  /** Present for previous-year questions. */
  source?: QuestionSource;
}

export type QuestionVisitStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_review'
  | 'answered_marked';

export interface QuestionResponse {
  questionId: string;
  userAnswer: string;
  status: QuestionVisitStatus;
  timeSpentSeconds: number;
}

export type TestMode =
  | 'cbt1_mock'
  | 'cbt2_mock'
  | 'cbat_mock'
  | 'sm2026_mock'
  | 'custom_mock'
  | 'practice'
  | 'pyq_mock'
  | 'pyq_paper';

export interface TestConfig {
  id: string;
  title: string;
  mode: TestMode;
  durationSeconds: number;
  negativeMarking: number; // e.g. 1/3 for CBT-1 & CBT-2, 0 for CBAT/Practice
  marksPerQuestion: number;
  instantFeedback: boolean;
  questionIds: string[];
}

export interface CategoryScore {
  category: ExamCategory;
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  marks: number;
  maxMarks: number;
  accuracy: number;
}

export interface QuestionAttemptDetail {
  questionId: string;
  category: ExamCategory;
  subCategory: string;
  type: QuestionType;
  question: string;
  questionHi?: string;
  options: string[];
  optionsHi?: string[];
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  isAttempted: boolean;
  explanation: string;
  timeSpentSeconds: number;
  /** PYQ only: exam sittings this question was asked in. */
  askedIn?: string[];
}

export interface TestAttempt {
  id: string;
  title: string;
  mode: TestMode;
  completedAt: string;
  durationSeconds: number;
  timeTakenSeconds: number;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  positiveMarks: number;
  negativeMarksDeducted: number;
  netScore: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  negativeMarkingRate: number;
  categoryBreakdown: CategoryScore[];
  details: QuestionAttemptDetail[];
}

export interface UserSettings {
  candidateName: string;
  targetExam: ExamTag;
  prioritizeUnseen: boolean;
  language: ExamLanguage;
  /** 2026 syllabus mode: recent papers by default, hide outdated current-affairs PYQs. */
  syllabus2026Mode: boolean;
}

export interface ProgressStore {
  seenQuestionIds: string[];
  bookmarkedIds: string[];
  customQuestions: Question[];
  testHistory: TestAttempt[];
  settings: UserSettings;
}
