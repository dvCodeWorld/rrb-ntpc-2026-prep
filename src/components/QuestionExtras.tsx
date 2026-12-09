import React, { useState } from 'react';
import { History, Languages, Repeat, ScanText, TriangleAlert } from 'lucide-react';
import type { QuestionSource } from '../types/exam';
import { CURRENT_PATTERN_FROM as OUTDATED_BEFORE } from '../utils/pyq';
import { useLanguage } from '../utils/language';
import { BiText } from './LangText';

/** Images that belong to a question / option / passage (diagrams, formulas, scans). Tap to open full size. */
export const ImageList: React.FC<{
  srcs?: string[];
  alt: string;
  small?: boolean;
  /** false inside buttons (an <a> may not be nested in a <button>) */
  link?: boolean;
}> = ({ srcs, alt, small, link = true }) => {
  if (!srcs || srcs.length === 0) return null;
  const imgClass = `h-auto max-w-full rounded-lg border border-slate-200 bg-white ${
    small ? 'max-h-24' : 'max-h-[60vh]'
  }`;
  return (
    <span className="mt-2 flex flex-wrap gap-2">
      {srcs.map((src, i) =>
        link ? (
          <a
            key={src}
            href={src}
            target="_blank"
            rel="noreferrer"
            className="block max-w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={src} alt={`${alt} ${i + 1}`} loading="lazy" className={imgClass} />
          </a>
        ) : (
          <img key={src} src={src} alt={`${alt} ${i + 1}`} loading="lazy" className={imgClass} />
        ),
      )}
    </span>
  );
};

export const PassageBlock: React.FC<{ passage?: string; passageHi?: string; images?: string[] }> = ({
  passage,
  passageHi,
  images,
}) => {
  if (!passage && (!images || images.length === 0)) return null;
  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm leading-relaxed text-slate-800">
      <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-700">
        Passage / Directions
      </div>
      {passage && (
        <BiText en={passage} hi={passageHi} className="whitespace-pre-line" subClassName="mt-2 whitespace-pre-line text-slate-600" />
      )}
      <ImageList srcs={images} alt="Passage image" />
    </div>
  );
};

/** "Asked in" exam sittings + repeat badge for previous-year questions. */
export const AskedInChips: React.FC<{ source?: QuestionSource; initiallyOpen?: boolean }> = ({
  source,
  initiallyOpen = false,
}) => {
  const [open, setOpen] = useState(initiallyOpen);
  if (!source) return null;
  const shown = open ? source.askedIn : source.askedIn.slice(0, 2);
  const hidden = source.askedIn.length - shown.length;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {source.repeatCount >= 2 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
          <Repeat className="h-3 w-3" />
          Asked {source.repeatCount}× in exams
        </span>
      )}
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
        <History className="h-3 w-3" />
        Asked in:
      </span>
      {shown.map((label) => (
        <span
          key={label}
          className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200"
        >
          {label}
        </span>
      ))}
      {hidden > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          +{hidden} more
        </button>
      )}
    </div>
  );
};

export const SourceNotes: React.FC<{ source?: QuestionSource; hasImage?: boolean }> = ({
  source,
  hasImage,
}) => {
  const language = useLanguage();
  const lastYear = source?.years[source.years.length - 1] ?? 0;
  const outdated = Boolean(source?.timeSensitive) && lastYear > 0 && lastYear < OUTDATED_BEFORE;
  // say so when the text on screen is a machine translation, not what the paper printed
  const aiShown =
    source?.translation === 'ai' &&
    (language === 'both' || (source.originalLang === 'en' ? language === 'hi' : language === 'en'));
  if (!source || (!source.ocr && !source.note && !outdated && !aiShown)) return null;
  return (
    <div className="mt-3 space-y-1">
      {aiShown && (
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
          <Languages className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {source.originalLang === 'en'
            ? 'Asked in English. Hindi text is an AI translation · मूल प्रश्न अंग्रेज़ी में था, हिंदी AI अनुवाद है।'
            : 'Asked in Hindi. English text is an AI translation · मूल प्रश्न हिंदी में था, अंग्रेज़ी AI अनुवाद है।'}
        </p>
      )}
      {outdated && (
        <p className="flex items-start gap-1.5 text-[11px] font-medium leading-snug text-amber-700">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Current-affairs question from {lastYear}: the answer was right then but may have changed by 2026.
        </p>
      )}
      {source.ocr && (
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
          <ScanText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {hasImage
            ? 'Text was read by OCR from the original paper — if a word looks wrong, check the image.'
            : 'Text was read by OCR from the original paper, so an occasional letter may be misread.'}
        </p>
      )}
      {source.note && (
        <p className="text-[11px] font-medium leading-snug text-amber-700">
          Note in source paper: {source.note}
        </p>
      )}
    </div>
  );
};
