import { createElement as h } from 'react';
import { useTranslation } from 'react-i18next';
import { icon } from '../icons.js';

export const ANDROID_APP_RELEASES_URL = 'https://github.com/ne0gl1tch20/techy-clicker/releases';

export function AppDownloadPromo({ show = true, compact = false }) {
  const { t: translate } = useTranslation();
  if (!show) return null;
  return h('aside', {
    className: 'app-download-promo' + (compact ? ' is-compact' : ''),
    'aria-label': translate('Techy Clicker is better on the app')
  },
    h('span', { className: 'app-download-promo-icon', 'aria-hidden': 'true', dangerouslySetInnerHTML: { __html: icon('smartphone', 22) } }),
    h('span', { className: 'app-download-promo-copy' },
      h('strong', null, translate('Techy Clicker is better on the app')),
      h('small', null, translate('Get the full mobile experience with smoother performance and native features.'))
    ),
    h('a', { className: 'app-download-promo-button', href: ANDROID_APP_RELEASES_URL, target: '_blank', rel: 'noopener noreferrer' },
      translate('DOWNLOAD ANDROID APP'))
  );
}
