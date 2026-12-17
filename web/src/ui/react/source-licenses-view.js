import { createElement } from 'react';

const h = createElement;

const licenseGroups = [
  {
    title: 'APP RUNTIME',
    entries: [
      { name: 'Capacitor', description: 'Android bridge and native app runtime · MIT', url: 'https://github.com/ionic-team/capacitor/blob/main/LICENSE' },
      { name: 'PixiJS', description: '2D rendering engine · MIT', url: 'https://github.com/pixijs/pixijs/blob/dev/LICENSE' },
      { name: 'idb', description: 'IndexedDB promise wrapper · ISC', url: 'https://github.com/jakearchibald/idb/blob/main/LICENSE' }
    ]
  },
  {
    title: 'BUILD TOOLS',
    entries: [
      { name: 'Vite', description: 'Build tool and development server · MIT', url: 'https://github.com/vitejs/vite/blob/main/LICENSE' },
      { name: 'TypeScript', description: 'Language tooling · Apache License 2.0', url: 'https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt' }
    ]
  }
];

export function SourceLicensesView() {
  return h('div', { className: 'source-licenses-react-view' },
    ...licenseGroups.map(group => h('div', { className: 'settings-group', key: group.title },
      h('h3', null, group.title),
      ...group.entries.map(entry => h('div', { className: 'license-row', key: entry.name },
        h('span', null,
          h('b', null, entry.name),
          h('small', null, entry.description)
        ),
        h('a', {
          href: entry.url,
          target: '_blank',
          rel: 'noopener noreferrer'
        }, 'LICENSE ↗')
      ))
    )),
    h('p', { className: 'about-description' },
      'This list covers direct production and build dependencies. Each project retains its own copyright and license terms.'
    )
  );
}
