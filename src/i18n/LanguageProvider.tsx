import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { LanguageContext, type LanguageContextValue } from './language-context';
import { translations, type Language } from './translations';

interface LanguageProviderProps {
  children: ReactNode;
  initialLanguage?: Language;
}

/**
 * Holds the chosen language. It is deliberately NOT saved between visits: the kiosk is
 * shared, so the next customer must always start in English.
 */
export function LanguageProvider({ children, initialLanguage = 'en' }: LanguageProviderProps) {
  const [language, setLanguage] = useState<Language>(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({ language, setLanguage, t: (key) => translations[language][key] }),
    [language],
  );

  return <LanguageContext value={value}>{children}</LanguageContext>;
}
