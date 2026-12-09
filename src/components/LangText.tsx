import React from 'react';
import { pickLang, useLanguage } from '../utils/language';

/** Hindi and/or English text in the chosen language; in "both" the English line sits under the Hindi one. */
export const BiText: React.FC<{
  en: string;
  hi?: string;
  className?: string;
  subClassName?: string;
  /** block = two paragraphs; inline = spans (inside buttons / list items) */
  inline?: boolean;
}> = ({ en, hi, className, subClassName = 'mt-0.5 font-normal text-slate-500', inline }) => {
  const language = useLanguage();
  const { main, sub } = pickLang(language, en, hi);
  if (inline) {
    return (
      <>
        <span className={`block ${className ?? ''}`}>{main}</span>
        {sub && <span className={`block text-[0.92em] ${subClassName}`}>{sub}</span>}
      </>
    );
  }
  return (
    <>
      <p className={className}>{main}</p>
      {sub && <p className={`text-[0.92em] ${subClassName}`}>{sub}</p>}
    </>
  );
};
