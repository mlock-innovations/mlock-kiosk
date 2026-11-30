import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';

export function renderWithLanguage(ui: ReactElement) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}
