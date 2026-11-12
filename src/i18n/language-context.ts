import { createContext } from 'react';
import type { Language, TranslationKey } from './translations';

export interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Returns the text for a key in the language currently chosen. */
  t: (key: TranslationKey) => string;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);
