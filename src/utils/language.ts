import { createContext, useContext } from 'react';
import type { ExamLanguage } from '../types/exam';

/**
 * The app-wide question language (Navbar switch: हिं+EN / हिंदी / EN), for components deep in the tree.
 * Every question keeps its English text in `question`/`options` and its Hindi text in
 * `questionHi`/`optionsHi`; when one language is missing, the other is shown in every mode.
 */
export const LanguageContext = createContext<ExamLanguage>('both');

export function useLanguage(): ExamLanguage {
  return useContext(LanguageContext);
}

/** Text to show for a language mode: `main` always, `sub` (English under Hindi) only in "both". */
export function pickLang(
  language: ExamLanguage,
  en: string,
  hi?: string,
): { main: string; sub?: string } {
  if (!hi || hi === en) return { main: en };
  if (language === 'hi') return { main: hi };
  if (language === 'en') return { main: en };
  return { main: hi, sub: en };
}

/** Plain-string version, e.g. for answers: "हिंदी (English)" in both mode. */
export function langString(language: ExamLanguage, en: string, hi?: string): string {
  const { main, sub } = pickLang(language, en, hi);
  return sub ? `${main} (${sub})` : main;
}

/** Hindi option text for an English option of the same question. */
export function hiOption(options: string[], optionsHi: string[] | undefined, en: string): string | undefined {
  const i = options.indexOf(en);
  return i >= 0 ? optionsHi?.[i] : undefined;
}
