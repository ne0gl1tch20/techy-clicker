import { createElement as h } from 'react';

// Event banners share the Wish banner's lightweight SVG + CSS animation approach.
// They are decorative only: no Pixi application, canvas, WebGL context or render loop.
const THEMES = {
  winter: ['#102b4b','#75d9e8','#effcff'], halloween: ['#30133f','#ff914d','#ffd7a0'],
  summer: ['#174d70','#ffd36b','#fff1b5'], newyear: ['#24194f','#c5a5ff','#fff2ce'],
  spring: ['#194d45','#8fe1a6','#ffe5f3'], autumn: ['#56301f','#e7a05b','#ffe0a0'],
  valentine: ['#55213f','#ff83b5','#ffe0eb'], easter: ['#315342','#b5e98c','#ffe8a8'],
  anniversary: ['#29245c','#a7a0ff','#ffe59a'], lunarnewyear: ['#681e27','#f2b84b','#ffe8ad'],
  earthday: ['#174b42','#7ecb83','#d8f1bd'], worldmusic: ['#25265e','#6ad5e8','#f4c9ff'],
  friendship: ['#713d46','#ffb16b','#ffe3bd'], beta: ['#102e39','#55e0c0','#e5fff7']
};
const SYMBOLS = {
  winter:['❄','✦','❅'], halloween:['☾','✦','♢'], summer:['☀','○','✦'], newyear:['✦','✧','✴'],
  spring:['✿','✧','❀'], autumn:['🍂','✦','❧'], valentine:['♥','♡','✦'], easter:['✿','○','✧'],
  anniversary:['✦','★','✧'], lunarnewyear:['✦','🏮','✧'], earthday:['✿','♧','✦'],
  worldmusic:['♫','♪','✦'], friendship:['♥','✦','∞'], beta:['⌁','✦','◇']
};
const ALIASES = {
  'winter-festival':'winter', winterfestival:'winter', 'halloween-haunt':'halloween', halloweenhaunt:'halloween',
  'summer-splash':'summer', summersplash:'summer', 'happy-new-year':'newyear', happynewyear:'newyear',
  'autumn-harvest':'autumn', autumnharvest:'autumn', 'valentines-day':'valentine', valentinesday:'valentine',
  'easter-celebration':'easter', eastercelebration:'easter', 'techy-clicker-anniversary':'anniversary',
  techyclickeranniversary:'anniversary', 'lunar-new-year':'lunarnewyear', 'earth-day':'earthday',
  'world-music-day':'worldmusic', 'friendship-festival':'friendship'
};
const STAR_POSITIONS = [
  [34,27],[105,67],[174,35],[246,82],[318,24],[389,61],[455,32],
  [527,84],[602,29],[681,67],[73,143],[216,132],[424,143],[642,132]
];

export function resolveEventBannerTheme(...values) {
  for (const value of values) {
    const id = String(value || '').trim().toLowerCase().replace(/\s+/g, '-');
    const compact = id.replace(/[^a-z0-9]/g, '');
    if (THEMES[id]) return id;
    if (THEMES[compact]) return compact;
    if (ALIASES[id] || ALIASES[compact]) return ALIASES[id] || ALIASES[compact];
  }
  return 'spring';
}

export function EventBanner({ eventId = 'spring', label = '' }) {
  const theme = resolveEventBannerTheme(eventId);
  const palette = THEMES[theme];
  const symbols = SYMBOLS[theme] || SYMBOLS.spring;
  const gradientId = 'event-banner-gradient-' + theme;
  return h('div', {
    className: 'event-banner-art event-banner-art--' + theme,
    'data-event-banner': theme,
    'aria-label': label + ' event banner',
    role: 'img'
  },
    h('svg', {
      className: 'event-banner-svg',
      viewBox: '0 0 720 190',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      focusable: 'false'
    },
      h('defs', null,
        h('linearGradient', { id: gradientId, x1: '0', y1: '0', x2: '1', y2: '1' },
          h('stop', { offset: '0%', stopColor: palette[0] }),
          h('stop', { offset: '100%', stopColor: palette[1] })
        ),
        h('radialGradient', { id: gradientId + '-glow' },
          h('stop', { offset: '0%', stopColor: palette[2], stopOpacity: '.48' }),
          h('stop', { offset: '100%', stopColor: palette[2], stopOpacity: '0' })
        )
      ),
      h('rect', { width: '720', height: '190', fill: 'url(#' + gradientId + ')' }),
      h('circle', { className: 'event-banner-glow', cx: '548', cy: '49', r: '150', fill: 'url(#' + gradientId + '-glow)' }),
      h('path', { className: 'event-banner-orbit', d: 'M-30 133 C130 15 235 194 390 112 S610 45 760 100', fill: 'none', stroke: palette[2], strokeOpacity: '.34', strokeWidth: '1.4' }),
      h('path', { d: 'M0 146 C120 76 218 176 345 129 S565 86 720 111 V190 H0Z', fill: palette[1], fillOpacity: '.27' }),
      h('path', { d: 'M0 169 C150 118 258 198 407 154 S608 127 720 145 V190 H0Z', fill: palette[0], fillOpacity: '.72' }),
      h('g', { className: 'event-banner-stars' },
        ...STAR_POSITIONS.map(([x,y], index) => h('circle', {
          className: 'event-banner-star',
          cx: x, cy: y, r: index % 4 === 0 ? 2.5 : 1.6,
          style: { animationDelay: (index * .23) + 's' },
          key: index
        }))
      ),
      h('g', { className: 'event-banner-motif', fill: palette[2], fillOpacity: '.9' },
        h('text', { x: '670', y: '111', textAnchor: 'end', fontSize: '31', letterSpacing: '8' }, symbols.join('  ')),
        h('text', { x: '28', y: '34', fontSize: '11', fontWeight: '700', letterSpacing: '3' }, String(label || 'EVENT').toUpperCase())
      ),
      h('circle', { className: 'event-banner-orbit-dot', cx: '548', cy: '49', r: '4', fill: palette[2] })
    )
  );
}
