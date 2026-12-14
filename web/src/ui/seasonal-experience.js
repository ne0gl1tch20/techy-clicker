// Seasonal visual effects are isolated from the main game controller.
export function createSeasonalExperience({ document, $, getState, getEventConfig, getEventView }) {
  function applySeasonalExperience() {
    const config = getEventConfig();
    const currentState = getState();
    const view = getEventView(currentState);
    const theme = config.enabled && config.effectsEnabled ? view.seasonal?.theme || 'none' : 'none';
    document.body.dataset.season = theme;
    const stage = $('.stage-wrap');
    const layer = $('#seasonal-effects');
    stage?.setAttribute('data-season', theme);
    if (!layer) return;
    layer.replaceChildren();
    layer.classList.toggle('hidden', theme === 'none');
    if (theme === 'none') return;
    const symbols = {
      winter: ['❄', '❅', '✧'],
      halloween: ['🦇', '👻', '☾'],
      summer: ['○', '◌', '✦'],
      newyear: ['✦', '✧', '✴'],
      spring: ['🌸', '✿', '❀'],
      autumn: ['🍂', '🍁', '✧']
    }[theme] || ['✧'];
    const fragment = document.createDocumentFragment();
    const particleCount = theme === 'winter' ? 22 : theme === 'newyear' ? 8 : theme === 'halloween' ? 6 : 5;
    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('span');
      particle.className = 'seasonal-particle season-' + theme;
      particle.textContent = symbols[i % symbols.length];
      particle.style.left = (theme === 'winter' ? (i * 47 + 7) % 100 : i * 83 % 100) + '%';
      particle.style.animationDelay = theme === 'winter' ? -(i * 1.37 % 18) + 's' : -((i * 3.7) % 18) + 's';
      particle.style.animationDuration = (theme === 'winter' ? 12 + i % 7 * 1.4 : theme === 'summer' ? 10 + i % 4 * 2 : theme === 'newyear' ? 5 + i % 4 : 16 + i % 5 * 3) + 's';
      particle.style.fontSize = (theme === 'winter' ? 9 + i % 5 * 2 : theme === 'newyear' ? 13 + i % 4 * 4 : 12 + i % 3 * 3) + 'px';
      fragment.append(particle);
    }
    if (theme === 'newyear') {
      for (let i = 0; i < 4; i++) {
        const burst = document.createElement('span');
        burst.className = 'seasonal-firework';
        burst.style.left = (13 + i * 24) + '%';
        burst.style.top = (18 + (i % 2) * 24) + '%';
        burst.style.animationDelay = (-i * 1.15) + 's';
        fragment.append(burst);
      }
    }
    layer.append(fragment);
  }
  return { applySeasonalExperience };
}
