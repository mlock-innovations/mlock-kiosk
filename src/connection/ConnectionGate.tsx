import type { ReactNode } from 'react';
import type { TranslationKey } from '../i18n/translations';
import { useLanguage } from '../i18n/useLanguage';
import type { ConnectionState } from './use-kiosk-connection';

/**
 * What a lost connection does to the screen:
 *  - block: a full-screen message covers everything (every action needs the internet today).
 *  - banner: a strip at the top and the kiosk stays usable (for when the station can work on its own).
 */
export type OfflineMode = 'block' | 'banner';

interface ConnectionGateProps {
  state: ConnectionState;
  offlineMode: OfflineMode;
  children: ReactNode;
}

interface CoverScreenProps {
  titleKey: TranslationKey;
  messageKey: TranslationKey;
}

function CoverScreen({ titleKey, messageKey }: CoverScreenProps) {
  const { t } = useLanguage();

  return (
    <div role="alert" className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-white px-16 text-center">
      <div className="flex h-28 w-28 items-center justify-center rounded-full bg-amber-100 text-amber-600">
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className="h-14 w-14">
          <path d="M24 11v18" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <circle cx="24" cy="38" r="3" fill="currentColor" />
        </svg>
      </div>
      <h1 className="text-[40px] leading-12 font-bold text-black">{t(titleKey)}</h1>
      <p className="max-w-[620px] text-2xl leading-9 text-muted">{t(messageKey)}</p>
    </div>
  );
}

/**
 * Wraps the whole kiosk. The kiosk screens stay running underneath a full-screen message, switched off to touch,
 * so a short drop in the connection does not throw away what a customer was typing.
 */
export function ConnectionGate({ state, offlineMode, children }: ConnectionGateProps) {
  const { t } = useLanguage();

  const covered = state === 'unauthorized' || (state === 'offline' && offlineMode === 'block');
  const showBanner = state === 'offline' && offlineMode === 'banner';

  return (
    <div className="relative flex h-full flex-col">
      {showBanner ? (
        <div role="status" className="shrink-0 bg-amber-100 px-9 py-4 text-center text-xl leading-7 font-semibold text-ink">
          {t('connectionBannerMessage')}
        </div>
      ) : null}
      <div className="min-h-0 flex-1" inert={covered}>
        {children}
      </div>
      {covered ? (
        state === 'unauthorized' ? (
          <CoverScreen titleKey="connectionUnauthorizedTitle" messageKey="connectionUnauthorizedMessage" />
        ) : (
          <CoverScreen titleKey="connectionOfflineTitle" messageKey="connectionOfflineMessage" />
        )
      ) : null}
    </div>
  );
}
