import { isInitialSetupComplete } from '../core/launcher.js';
// Keep the dynamic SVG free of fragment IDs because Nimmy can be mounted more than once.
export const NIMMY_SVG = "<svg class=\"nimmy-svg\" viewBox=\"0 0 96 96\" role=\"img\" aria-label=\"Nimmy, your little companion\" xmlns=\"http://www.w3.org/2000/svg\">\n<ellipse cx=\"48\" cy=\"85\" rx=\"26\" ry=\"5\" fill=\"#071a20\" opacity=\".2\"/>\n<path d=\"M22 40 24 13Q25 7 30 12L44 27M53 27 67 12Q72 7 73 14L75 42\" fill=\"#a5eadb\" stroke=\"#d9fff5\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/>\n<path d=\"m29 19 11 12-13 3ZM68 19 57 31l13 3Z\" fill=\"#e7a6bb\" opacity=\".9\"/>\n<path d=\"M18 51Q17 29 37 25Q48 20 59 25Q80 31 78 53L75 68Q70 84 48 84Q25 84 20 68Z\" fill=\"#69d9c0\" stroke=\"#d8fff5\" stroke-width=\"2.5\"/>\n<path d=\"M25 51Q28 34 47 33Q66 33 71 51\" fill=\"none\" stroke=\"#effff9\" stroke-opacity=\".6\" stroke-width=\"2\"/>\n<path d=\"M37 53Q39 49 42 53M55 53Q58 49 60 53\" fill=\"none\" stroke=\"#143b43\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>\n<path d=\"M45 61Q48 65 52 61\" fill=\"none\" stroke=\"#17454b\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n<ellipse cx=\"30\" cy=\"61\" rx=\"7\" ry=\"4.5\" fill=\"#ffb8bd\" opacity=\".38\"/><ellipse cx=\"66\" cy=\"61\" rx=\"7\" ry=\"4.5\" fill=\"#ffb8bd\" opacity=\".38\"/>\n<path d=\"M36 79Q32 87 25 84M60 79Q65 87 72 83\" fill=\"none\" stroke=\"#d4fff3\" stroke-width=\"5\" stroke-linecap=\"round\"/>\n<path d=\"m47 22 3-7 4 7\" fill=\"#f9e8a8\" stroke=\"#fff5cb\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/>\n<circle cx=\"48\" cy=\"9\" r=\"2\" fill=\"#fff4c2\"/><path d=\"m15 34 3-5 3 5 5 3-5 2-3 5-3-5-5-2z\" fill=\"#b7f5e6\" opacity=\".8\"/>\n</svg>";

const PROGRESS_KEY = 'techy-clicker-nimmy-tutorial-progress';
const UNLOCK_KEY = 'techy-clicker-nimmy-pet-unlocked';
const IDLE_LINES = [
  'Psst! I live here now. Tap me!',
  'Your little helper is on patrol!',
  'The machines are doing great. Keep growing!',
  'I like this spot. Great view of the upgrades!',
  'Need a tiny reminder? I am right here!',
  'You can tap me whenever you need a boost.',
  'A little progress is still progress!',
  'I wonder what we will unlock next...',
  'Stretch break! Even tiny pets need one.',
  'Your generators never sleep. I sometimes do.'
];
const EVENT_LINES = {
  generatorPurchase: [
    'New machinery! I love shiny upgrades.',
    'The machines are doing great. Keep growing!',
    'I like this spot. Great view of the upgrades!',
    'A little progress is still progress!',
    'Your generators never sleep. I sometimes do.'
  ],
  upgradePurchase: [
    'New machinery! I love shiny upgrades.',
    'You can tap me whenever you need a boost.',
    'Need a tiny reminder? I am right here!',
    'A little progress is still progress!',
    'Your little helper is on patrol!'
  ],
  tapUpgrade: [
    'Hehe! That tickles!', 'Boop! I am listening!',
    'You found my happy spot!', 'Need something? I am all ears!',
    'Tiny high-five!'
  ],
  objective: [
    'You finished a goal! That deserves a tiny celebration!',
    'A new milestone! I saw that!',
    'A little progress is still progress!',
    'Tiny high-five!',
    'I wonder what we will unlock next...'
  ],
  achievement: [
    'A new milestone! I saw that!',
    'You finished a goal! That deserves a tiny celebration!',
    'Tiny high-five!',
    'A little progress is still progress!',
    'Stretch break! Even tiny pets need one.'
  ],
  wish: [
    'A new friend? Tell me who you found!',
    'I wonder what we will unlock next...',
    'Need a tiny reminder? I am right here!',
    'You can tap me whenever you need a boost.',
    'Psst! I live here now. Tap me!'
  ],
  world: [
    'A whole new world to explore. Let us go!',
    'I wonder what we will unlock next...',
    'The machines are doing great. Keep growing!',
    'A little progress is still progress!',
    'Your little helper is on patrol!'
  ],
  prestige: [
    'Fresh start, bigger dreams. You have got this!',
    'A little progress is still progress!',
    'Stretch break! Even tiny pets need one.',
    'Your generators never sleep. I sometimes do.',
    'I wonder what we will unlock next...'
  ],
  offline: [
    'Welcome back! Your machines kept working.',
    'Your generators never sleep. I sometimes do.',
    'Need a tiny reminder? I am right here!',
    'Stretch break! Even tiny pets need one.',
    'Your little helper is on patrol!'
  ]
};
const TAP_LINES = ['Hehe! That tickles!', 'Boop! I am listening!', 'You found my happy spot!', 'Need something? I am all ears!', 'Tiny high-five!', 'You can tap me whenever you need a boost.', 'Psst! I live here now. Tap me!', 'Need a tiny reminder? I am right here!', 'A little progress is still progress!', 'Stretch break! Even tiny pets need one.'];
export const NIMMY_DIALOGUE_POOLS = {
  idle: IDLE_LINES, tap: TAP_LINES,
  generatorPurchase: EVENT_LINES.generatorPurchase,
  upgradePurchase: EVENT_LINES.upgradePurchase,
  tapUpgrade: EVENT_LINES.tapUpgrade,
  objective: EVENT_LINES.objective, achievement: EVENT_LINES.achievement,
  wish: EVENT_LINES.wish, world: EVENT_LINES.world,
  prestige: EVENT_LINES.prestige, offline: EVENT_LINES.offline
};
\nexport function createNimmyDialoguePicker(random = Math.random) {
  const usedByPool = new Map();
  return (poolName, lines) => {
    if (!Array.isArray(lines) || lines.length === 0) return '';
    let used = usedByPool.get(poolName);
    if (!used) {
      used = new Set();
      usedByPool.set(poolName, used);
    }
    let available = lines.filter(line => !used.has(line));
    if (!available.length) {
      used.clear();
      available = lines;
    }
    const roll = Math.max(0, Math.min(0.999999999, Number(random()) || 0));
    const line = available[Math.min(available.length - 1, Math.floor(roll * available.length))];
    used.add(line);
    return line;
  };
}

function completedTutorial() {
  let unlocked = false;
  try {
    unlocked = localStorage.getItem(UNLOCK_KEY) === 'true' ||
      JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null')?.completed === true;
  } catch {}
  // Existing players already passed the launcher setup. Do not make them replay
  // the optional Nimmy walkthrough just to receive their Home companion.
  try { unlocked = unlocked || isInitialSetupComplete(); } catch {}
  if (unlocked) {
    try { localStorage.setItem(UNLOCK_KEY, 'true'); } catch {}
  }
  return unlocked;
}

export function createNimmyPet({ document = globalThis.document, window = globalThis.window, t = value => value, random = Math.random } = {}) {
  let habitat = null;
  let pet = null;
  let bubble = null;
  let moveTimer = null;
  let chatterTimer = null;
  let hideTimer = null;
  let tapResetTimer = null;
  let tapCount = 0;
  let helpOpen = false;
  let observer = null;
  let active = false;
  let mounted = false;
  let x = 0;
  let direction = 1;
  const pickFromPool = createNimmyDialoguePicker(random);
  const registeredEvents = [];
  let unlocked = false;
  const $ = selector => document.querySelector(selector);
  const clearTimer = name => { if (name) window.clearTimeout(name); };
  const pageIsHome = () => ($('#app')?.dataset.page || 'home') === 'home';
  const placeBubble = () => {
    if (!bubble || !habitat || !pet) return;
    const edge = 8;
    const gap = 6;
    const leftSpace = Math.max(0, x - gap - edge);
    const rightStart = x + pet.offsetWidth + gap;
    const rightSpace = Math.max(0, habitat.clientWidth - rightStart - edge);
    const onLeft = leftSpace > rightSpace;
    const available = onLeft ? leftSpace : rightSpace;
    const width = Math.max(80, Math.min(230, available));
    const left = onLeft ? Math.max(edge, x - gap - width) : Math.min(habitat.clientWidth - edge - width, rightStart);
    bubble.style.left = left + 'px';
    bubble.style.maxWidth = Math.max(80, Math.min(width, habitat.clientWidth - left - edge)) + 'px';
    bubble.classList.toggle('is-left', onLeft);
  };
  const showBubble = (message, duration = 3600) => {
    if (!active || !pageIsHome() || !bubble || (helpOpen && message !== 'Need something? I am all ears!')) return;
    clearTimer(hideTimer);
    placeBubble();
    bubble.textContent = t(message);
    bubble.classList.add('is-visible');
    if (duration > 0) hideTimer = window.setTimeout(() => bubble?.classList.remove('is-visible'), duration);
  };
  const sayRandom = () => {
    if (!active || !pageIsHome()) return;
    showBubble(pickFromPool('idle', IDLE_LINES));
  };
  const scheduleChatter = () => {
    clearTimer(chatterTimer);
    if (!active || !pageIsHome() || helpOpen) return;
    chatterTimer = window.setTimeout(() => {
      sayRandom();
      scheduleChatter();
    }, 14000 + Math.floor(random() * 12000));
  };
  const move = () => {
    if (!active || !pageIsHome() || helpOpen || !habitat || !pet) return;
    const max = Math.max(0, habitat.clientWidth - pet.offsetWidth - 12);
    const next = Math.round(random() * max);
    direction = next >= x ? 1 : -1;
    x = next;
    pet.classList.toggle('is-facing-left', direction < 0);
    pet.style.left = x + 'px';
    if (bubble?.classList.contains('is-visible')) placeBubble();
    pet.classList.add('is-walking');
    window.setTimeout(() => pet?.classList.remove('is-walking'), 1050);
    moveTimer = window.setTimeout(move, 3200 + Math.floor(random() * 2600));
  };
  const setVisible = visible => {
    active = Boolean(visible);
    if (!active && helpOpen) closeHelp(true);
    if (habitat) habitat.hidden = !active || !pageIsHome();
    clearTimer(moveTimer);
    clearTimer(chatterTimer);
    if (active && pageIsHome()) {
      pet?.classList.remove('is-arriving');
      void pet?.offsetWidth;
      pet?.classList.add('is-arriving');
      window.setTimeout(() => pet?.classList.remove('is-arriving'), 850);
      move();
      scheduleChatter();
    }
  };
  const onTutorialStarted = () => setVisible(false);
  const onTutorialClosed = event => {
    if (event.detail?.completed) {
      unlocked = true;
      try { localStorage.setItem(UNLOCK_KEY, 'true'); } catch {}
    }
    setVisible(unlocked);
  };
  const onPageChange = () => {
    if (helpOpen && !pageIsHome()) closeHelp(true);
    if (habitat) habitat.hidden = !active || !pageIsHome();
    if (active && pageIsHome()) {
      clearTimer(moveTimer);
      move();
      scheduleChatter();
    } else {
      clearTimer(moveTimer);
      clearTimer(chatterTimer);
    }
  };
  const closeHelp = (notify = false) => {
    if (!helpOpen) return;
    helpOpen = false;
    pet?.classList.remove('is-help-open');
    bubble?.classList.remove('is-visible');
    if (notify) window.dispatchEvent(new CustomEvent('nimmy-help-closed'));
    if (active && pageIsHome()) { move(); scheduleChatter(); }
  };
  const onHelpClosed = () => closeHelp(false);
  const openHelp = () => {
    if (helpOpen || !active || !pageIsHome()) return;
    helpOpen = true;
    clearTimer(moveTimer);
    clearTimer(chatterTimer);
    pet?.classList.remove('is-walking');
    pet?.classList.add('is-help-open');
    showBubble('Need something? I am all ears!', 0);
    window.dispatchEvent(new CustomEvent('nimmy-help-open', { detail: { page: $('#app')?.dataset.page || 'home' } }));
  };
  const onPetTap = () => {
    if (!active || helpOpen) return;
    tapCount += 1;
    clearTimer(tapResetTimer);
    tapResetTimer = window.setTimeout(() => { tapCount = 0; }, 1800);
    pet?.classList.remove('is-petted');
    void pet?.offsetWidth;
    pet?.classList.add('is-petted');
    if (tapCount >= 5) {
      tapCount = 0;
      clearTimer(tapResetTimer);
      openHelp();
      return;
    }
    showBubble(pickFromPool('tap', TAP_LINES), 4200);
    scheduleChatter();
  };
  const eventHandlers = [
    ['generator-purchased', 'generatorPurchase'], ['upgrade-purchased', 'upgradePurchase'],
    ['objective-claimed', 'objective'], ['achievement-unlocked', 'achievement'],
    ['wish-completed', 'wish'], ['world-changed', 'world'],
    ['prestige-completed', 'prestige'], ['offline-progress-applied', 'offline']
  ];
  const mount = () => {
    if (mounted) return;
    habitat = $('#nimmy-pet-habitat');
    if (!habitat) return;
    mounted = true;
    habitat.innerHTML = '<div class="nimmy-pet-bubble" role="status" aria-live="polite"></div><button class="nimmy-pet" type="button" aria-label="' + t('Tap Nimmy for a little chat') + '">' + NIMMY_SVG + '<span class="nimmy-pet-spark" aria-hidden="true">✦</span></button>';
    pet = habitat.querySelector('.nimmy-pet');
    bubble = habitat.querySelector('.nimmy-pet-bubble');
    pet.addEventListener('click', onPetTap);
    window.addEventListener('nimmy-tutorial-started', onTutorialStarted);
    window.addEventListener('nimmy-tutorial-closed', onTutorialClosed);
    window.addEventListener('page-changed', onPageChange);
    window.addEventListener('nimmy-help-closed', onHelpClosed);
    eventHandlers.forEach(([name, kind]) => {
      const handler = event => {
        const pool = kind === 'upgradePurchase' && event.detail?.type === 'tap-upgrade' ? 'tapUpgrade' : kind;
        showBubble(pickFromPool('event:' + pool, EVENT_LINES[pool]), 4600);
      };
      window.addEventListener(name, handler);
      registeredEvents.push([name, handler]);
    });
    observer = new MutationObserver(onPageChange);
    const app = $('#app');
    if (app) observer.observe(app, { attributes: true, attributeFilter: ['data-page'] });
    unlocked = completedTutorial();
    setVisible(unlocked);
  };
  const destroy = () => {
    clearTimer(moveTimer); clearTimer(chatterTimer); clearTimer(hideTimer); clearTimer(tapResetTimer);
    observer?.disconnect();
    window.removeEventListener('nimmy-tutorial-started', onTutorialStarted);
    window.removeEventListener('nimmy-tutorial-closed', onTutorialClosed);
    window.removeEventListener('page-changed', onPageChange);
    window.removeEventListener('nimmy-help-closed', onHelpClosed);
    registeredEvents.forEach(([name, handler]) => window.removeEventListener(name, handler));
    registeredEvents.length = 0;
    pet?.removeEventListener('click', onPetTap);
    habitat?.replaceChildren();
    mounted = false; active = false;
  };
  return { mount, destroy, showBubble, isActive: () => active };
}
