import { createElement as h, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function ChromeInstallPromoView() {
  const { t: translate } = useTranslation();
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return h('aside', {
    className: 'chrome-install-promo',
    role: 'complementary',
    'aria-label': translate('Playing in Chrome?')
  },
    h('span', { className: 'chrome-install-promo-icon', 'aria-hidden': true }, '↗'),
    h('div', { className: 'chrome-install-promo-copy' },
      h('b', null, translate('Playing in Chrome?')),
      h('p', null, translate('Install the Android app for the full native experience, with dedicated app integration and updates.')),
      h('a', {
        className: 'chrome-install-promo-link',
        href: 'https://github.com/ne0gl1tch20/techy-clicker/releases/latest',
        target: '_blank',
        rel: 'noopener noreferrer'
      }, translate('Get the app'))
    ),
    h('button', {
      className: 'chrome-install-promo-close',
      type: 'button',
      onClick: () => setVisible(false),
      'aria-label': translate('Close')
    }, '×')
  );
}
