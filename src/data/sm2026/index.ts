import type { Question } from '../../types/exam';
import basicScienceMaths from './basic_science_maths.json';
import diPartA from './di_part_a.json';
import diPartB from './di_part_b.json';
import logicalMental from './logical_mental.json';

/**
 * Hand-checked Station Master CEN 08/2026 questions (Hindi + English; Reading Comprehension is
 * English-only as per the notice). Every numeric answer, calendar/clock and puzzle key was recomputed
 * by a checker script before it was added — see docs/DATA_MAINTENANCE.md.
 */
export const SM2026_QUESTIONS: Question[] = [
  ...(basicScienceMaths as Question[]),
  ...(diPartA as Question[]),
  ...(diPartB as Question[]),
  ...(logicalMental as Question[]),
].map(englishOnly);

/** RC items repeat the English text in the Hindi fields; drop them so it is not shown twice. */
function englishOnly(q: Question): Question {
  if (q.questionHi !== q.question) return q;
  const { questionHi: _q, optionsHi: _o, correctAnswerHi: _a, ...rest } = q;
  return rest;
}
