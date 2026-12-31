// Seasonal visual effects are isolated from the main game controller.
export function createSeasonalExperience({ document, $, getState, getEventConfig, getEventView, getSettings = () => ({}), baseUrl = './' }) {
  const frostedSurfaces = '.bottom-nav, .balance-card, .quick-stats, .generator-card, .upgrade-card, .stat-card, .settings-group, .team-overview, .team-card, .team-slot-action, .achievement-row, .seasonal-event-card, .beta-event-card, .event-empty-card, .wish-banner, .save-rank-card, .profile-preview-card';
  const seasonalAssetUrl = name => new URL(`${baseUrl}assets/seasonal/${name}`, document.baseURI).href;
  const seasonalSurfaceArt = {
    halloween: seasonalAssetUrl('halloween.svg'),
    summer: seasonalAssetUrl('summer-splash.svg'),
    spring: seasonalAssetUrl('spring-bloom.svg'),
    autumn: seasonalAssetUrl('autumn-harvest.svg'),
    valentine: seasonalAssetUrl('valentine.svg'),
    easter: seasonalAssetUrl('easter.svg'),
    anniversary: seasonalAssetUrl('anniversary.svg')
  };

  function applySeasonalExperience() {
    const config = getEventConfig();
    const currentState = getState();
    const view = getEventView(currentState);
    const theme = config.enabled && config.effectsEnabled ? view.seasonal?.theme || 'none' : 'none';
    const reducedMotion = !!getSettings()?.reducedMotion;
    document.body.dataset.season = theme;
    const stage = $('.stage-wrap');
    const layer = $('#seasonal-effects');
    stage?.setAttribute('data-season', theme);
    if (!layer) return;
    layer.replaceChildren();
    document.querySelectorAll('.winter-snow-cap, .seasonal-surface-art').forEach((decoration) => decoration.remove());
    document.querySelectorAll('.has-seasonal-surface-art').forEach((surface) => surface.classList.remove('has-seasonal-surface-art'));
    layer.classList.toggle('hidden', theme === 'none' || reducedMotion);
    if (theme === 'none') return;
    const symbols = {
      winter: ['❄', '❅', '✧'],
      halloween: ['🦇', '👻', '☾'],
      summer: ['○', '◌', '✦'],
      newyear: ['✦', '✧', '✴', '✨', '🎆', '✺'],
      spring: ['🌸', '✿', '❀'],
      autumn: ['🍂', '🍁', '✧'],
      valentine: ['♥', '♡', '✧'],
      easter: ['🐣', '🥚', '✿'],
      anniversary: ['✦', '🎉', '✧'],
      lunarnewyear: ['🏮', '✦', '🐉'], earthday: ['🌱', '🍃', '✧'],
      worldmusic: ['♫', '♪', '✦'], friendship: ['♥', '🤝', '✧']
    }[theme] || ['✧'];
    const fragment = document.createDocumentFragment();
    // New Year gets a fuller but still bounded celebration layer.
    const particleCount = theme === 'winter' ? 38 : theme === 'newyear' ? 18 : theme === 'halloween' ? 6 : 5;
    const seeded = (n) => {
      const value = Math.sin((n + 1) * 127.1 + 19.19) * 43758.5453;
      return value - Math.floor(value);
    };
    if (!reducedMotion) {
      for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('span');
        particle.className = 'seasonal-particle season-' + theme;
        particle.textContent = symbols[i % symbols.length];
        if (theme === 'winter') {
          const size = 3 + seeded(i + 2) * 8;
          particle.style.left = (seeded(i + 11) * 100) + '%';
          particle.style.top = (-8 - seeded(i + 23) * 105) + 'vh';
          particle.style.animationDelay = -(seeded(i + 31) * 22) + 's';
          particle.style.animationDuration = (15 + seeded(i + 41) * 13) + 's';
          particle.style.fontSize = size + 'px';
          particle.style.setProperty('--snow-drift', ((seeded(i + 51) - .5) * 90).toFixed(1) + 'px');
          particle.style.setProperty('--snow-sway', (8 + seeded(i + 61) * 24).toFixed(1) + 'px');
          particle.style.setProperty('--snow-opacity', (.22 + seeded(i + 71) * .48).toFixed(2));
          particle.style.filter = seeded(i + 81) > .72 ? 'blur(.45px)' : 'none';
        } else {
          particle.style.left = (i * 83 % 100) + '%';
          particle.style.animationDelay = -((i * 3.7) % 18) + 's';
          particle.style.animationDuration = (theme === 'summer' ? 10 + i % 4 * 2 : theme === 'newyear' ? 4 + i % 5 * .8 : 16 + i % 5 * 3) + 's';
          particle.style.fontSize = (theme === 'newyear' ? 13 + i % 4 * 4 : 12 + i % 3 * 3) + 'px';
        }
        fragment.append(particle);
      }
      if (theme === 'newyear') {
        // Ten staggered launch points keep fireworks visible throughout the January 1 celebration.
        const burstCount = 10;
        for (let i = 0; i < burstCount; i++) {
          const burst = document.createElement('span');
          burst.className = 'seasonal-firework seasonal-firework--' + (i % 5);
          burst.style.left = (8 + (i % 5) * 21 + (Math.floor(i / 5) * 5)) + '%';
          burst.style.top = (14 + (i % 3) * 17 + (Math.floor(i / 5) * 8)) + '%';
          burst.style.animationDelay = (-(i * .57)) + 's';
          burst.style.animationDuration = (2.7 + (i % 4) * .22) + 's';
          fragment.append(burst);
        }
      }
      layer.append(fragment);
    }
    if (theme === 'winter') {
      document.querySelectorAll(frostedSurfaces).forEach((surface) => {
        surface.querySelectorAll(':scope > .winter-snow-cap').forEach((cap) => cap.remove());
        const topCap = document.createElement('span');
        topCap.className = 'winter-snow-cap winter-snow-cap--top';
        topCap.setAttribute('aria-hidden', 'true');
        const cornerCap = document.createElement('span');
        cornerCap.className = 'winter-snow-cap winter-snow-cap--corner';
        cornerCap.setAttribute('aria-hidden', 'true');
        surface.append(topCap, cornerCap);
      });
    } else if (seasonalSurfaceArt[theme]) {
      document.querySelectorAll(frostedSurfaces).forEach((surface) => {
        const art = document.createElement('img');
        art.className = 'seasonal-surface-art seasonal-surface-art--' + theme;
        art.src = seasonalSurfaceArt[theme];
        art.alt = '';
        art.setAttribute('aria-hidden', 'true');
        art.draggable = false;
        surface.classList.add('has-seasonal-surface-art');
        surface.append(art);
      });
    }
  }
  return { applySeasonalExperience };
}
