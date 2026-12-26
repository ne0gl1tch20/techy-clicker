import { createElement as h } from 'react';

// Event banners use layered, resolution-independent vector artwork and CSS decoration.
// Decorative only: no Pixi application, canvas, WebGL context or render loop.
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
  [34,27],[105,67],[174,35],[246,82],[318,24],[389,61],[455,32],[527,84],
  [602,29],[681,67],[73,143],[216,132],[424,143],[642,132],[286,111],[575,115],
  [135,94],[492,18],[356,48],[704,153]
];

export function resolveEventBannerTheme(...values) {
  for (const value of values) {
    const id = String(value || '').trim().toLowerCase().replace(/\\s+/g, '-');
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
          h('stop', { offset: '0%', stopColor: palette[2], stopOpacity: '.72' }),
          h('stop', { offset: '100%', stopColor: palette[2], stopOpacity: '0' })
        ),
        h('linearGradient', { id: gradientId + '-veil', x1: '0', y1: '0', x2: '0', y2: '1' },
          h('stop', { offset: '0%', stopColor: '#07121f', stopOpacity: '.04' }),
          h('stop', { offset: '100%', stopColor: '#07121f', stopOpacity: '.68' })
        )
      ),
      h('rect', { width: '720', height: '190', fill: 'url(#' + gradientId + ')' }),
      h('circle', { className: 'event-banner-glow', cx: '548', cy: '49', r: '170', fill: 'url(#' + gradientId + '-glow)' }),
      h('circle', { cx: '548', cy: '49', r: '91', fill: 'none', stroke: palette[2], strokeOpacity: '.24', strokeWidth: '1' }),
      h('circle', { cx: '548', cy: '49', r: '112', fill: 'none', stroke: palette[2], strokeOpacity: '.18', strokeWidth: '1', strokeDasharray: '2 8' }),
      h('path', { d: 'M-20 130 C100 40 220 178 350 110 S590 38 750 105', fill: 'none', stroke: palette[2], strokeOpacity: '.42', strokeWidth: '1.5' }),
      h('path', { d: 'M-20 148 C130 62 230 190 390 125 S600 80 750 120', fill: 'none', stroke: palette[2], strokeOpacity: '.2', strokeWidth: '1', strokeDasharray: '5 9' }),
      h('path', { d: 'M0 145 L82 110 142 139 218 86 288 137 354 101 430 146 502 104 572 137 642 92 720 130 V190 H0Z', fill: palette[0], fillOpacity: '.48' }),
      h('path', { d: 'M0 164 L94 128 170 157 252 117 326 158 405 122 486 161 566 120 650 154 720 128 V190 H0Z', fill: palette[1], fillOpacity: '.38' }),
      h('path', { d: 'M0 177 C125 144 240 190 360 163 S590 145 720 166 V190 H0Z', fill: 'url(#' + gradientId + '-veil)' }),
      h('g', { className: 'event-banner-stars' },
        ...STAR_POSITIONS.map(([x,y], index) => h('circle', {
          className: 'event-banner-star', cx: x, cy: y,
          r: index % 5 === 0 ? 2.8 : index % 3 === 0 ? 2.1 : 1.4,
          style: { animationDelay: (index * .19) + 's' }, key: index
        }))
      ),
      h('g', { className: 'event-banner-motif', fill: palette[2], fillOpacity: '.94' },
        h('text', { x: '670', y: '111', textAnchor: 'end', fontSize: '31', letterSpacing: '8' }, symbols.join('  ')),
        h('text', { x: '28', y: '34', fontSize: '10', fontWeight: '800', letterSpacing: '3' }, String(label || 'EVENT').toUpperCase())
      ),
      h('g', { className: 'event-banner-crest', transform: 'translate(548 49)' },
        h('path', { d: 'M0 -42 L34 -22 L28 19 L0 42 L-28 19 L-34 -22Z', fill: palette[0], fillOpacity: '.42', stroke: palette[2], strokeOpacity: '.72', strokeWidth: '1.4' }),
        h('path', { d: 'M0 -30 L23 -16 L19 14 L0 30 L-19 14 L-23 -16Z', fill: 'none', stroke: palette[2], strokeOpacity: '.46', strokeWidth: '1' }),
        h('text', { x: '0', y: '8', textAnchor: 'middle', fontSize: '25', fill: palette[2] }, symbols[0])
      ),
      h('circle', { className: 'event-banner-orbit-dot', cx: '548', cy: '49', r: '4', fill: palette[2] })
    ),
    h('span', { className: 'event-banner-corner event-banner-corner--tl', 'aria-hidden': 'true' }),
    h('span', { className: 'event-banner-corner event-banner-corner--br', 'aria-hidden': 'true' }),
    h('span', { className: 'event-banner-ribbon', 'aria-hidden': 'true' }, theme === 'beta' ? 'COMMUNITY TEST PROGRAM' : 'SEASONAL CELEBRATION'),
    h('span', { className: 'event-banner-seal', 'aria-hidden': 'true' }, symbols[1])
  );
}
