export const NIMMY_SVG = "<svg class=\"nimmy-svg\" viewBox=\"0 0 96 96\" role=\"img\" aria-label=\"Nimmy, your little companion\" xmlns=\"http://www.w3.org/2000/svg\">\n<defs>\n <linearGradient id=\"nimmyBody\" x1=\"12\" y1=\"8\" x2=\"80\" y2=\"88\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#c5fff0\"/><stop offset=\".42\" stop-color=\"#69d9c0\"/><stop offset=\"1\" stop-color=\"#278b83\"/></linearGradient>\n <linearGradient id=\"nimmyEar\" x1=\"25\" y1=\"8\" x2=\"38\" y2=\"43\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#e1fff7\"/><stop offset=\"1\" stop-color=\"#55bcae\"/></linearGradient>\n <radialGradient id=\"nimmyCheek\"><stop stop-color=\"#ffb8bd\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"#ffb8bd\" stop-opacity=\"0\"/></radialGradient>\n <filter id=\"nimmyShadow\" x=\"-30%\" y=\"-30%\" width=\"160%\" height=\"170%\"><feGaussianBlur stdDeviation=\"3\"/></filter>\n</defs>\n<ellipse cx=\"48\" cy=\"85\" rx=\"26\" ry=\"5\" fill=\"#071a20\" opacity=\".28\" filter=\"url(#nimmyShadow)\"/>\n<path d=\"M22 40 24 13Q25 7 30 12L44 27M53 27 67 12Q72 7 73 14L75 42\" fill=\"url(#nimmyEar)\" stroke=\"#d9fff5\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/>\n<path d=\"m29 19 11 12-13 3ZM68 19 57 31l13 3Z\" fill=\"#e7a6bb\" opacity=\".9\"/>\n<path d=\"M18 51Q17 29 37 25Q48 20 59 25Q80 31 78 53L75 68Q70 84 48 84Q25 84 20 68Z\" fill=\"url(#nimmyBody)\" stroke=\"#d8fff5\" stroke-width=\"2.5\"/>\n<path d=\"M25 51Q28 34 47 33Q66 33 71 51\" fill=\"none\" stroke=\"#effff9\" stroke-opacity=\".6\" stroke-width=\"2\"/>\n<path d=\"M37 53Q39 49 42 53M55 53Q58 49 60 53\" fill=\"none\" stroke=\"#143b43\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>\n<path d=\"M45 61Q48 65 52 61\" fill=\"none\" stroke=\"#17454b\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n<ellipse cx=\"30\" cy=\"61\" rx=\"7\" ry=\"4.5\" fill=\"url(#nimmyCheek)\"/><ellipse cx=\"66\" cy=\"61\" rx=\"7\" ry=\"4.5\" fill=\"url(#nimmyCheek)\"/>\n<path d=\"M36 79Q32 87 25 84M60 79Q65 87 72 83\" fill=\"none\" stroke=\"#d4fff3\" stroke-width=\"5\" stroke-linecap=\"round\"/>\n<path d=\"m47 22 3-7 4 7\" fill=\"#f9e8a8\" stroke=\"#fff5cb\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/>\n<circle cx=\"48\" cy=\"9\" r=\"2\" fill=\"#fff4c2\"/><path d=\"m15 34 3-5 3 5 5 3-5 2-3 5-3-5-5-2z\" fill=\"#b7f5e6\" opacity=\".8\"/>\n</svg>";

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
  purchase: 'New machinery! I love shiny upgrades.',
  objective: 'You finished a goal! That deserves a tiny celebration!',
  achievement: 'A new milestone! I saw that!',
  wish: 'A new friend? Tell me who you found!',
  world: 'A whole new world to explore. Let us go!',
  prestige: 'Fresh start, bigger dreams. You have got this!',
  offline: 'Welcome back! Your machines kept working.'
};

function completedTutorial() {
  try {
    return localStorage.getItem(UNLOCK_KEY) === 'true' || JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null')?.completed === true;
  } catch { return false; }
}

export function createNimmyPet({ document = globalThis.document, window = globalThis.window, t = value => value, random = Math.random } = {}) {
  let habitat = null;
  let pet = null;
  let bubble = null;
  let moveTimer = null;
  let chatterTimer = null;
  let hideTimer = null;
  let observer = null;
  let active = false;
  let mounted = false;
  let x = 0;
  let direction = 1;
  let lastLine = '';
  const registeredEvents = [];
  let unlocked = false;
  const $ = selector => document.querySelector(selector);
  const clearTimer = name => { if (name) window.clearTimeout(name); };
  const pageIsHome = () => ($('#app')?.dataset.page || 'home') === 'home';
  const placeBubble = () => {
    if (!bubble || !habitat || !pet) return;
    const width = Math.min(230, Math.max(120, habitat.clientWidth - 16));
    const onLeft = x > habitat.clientWidth * .62;
    const left = onLeft ? Math.max(8, x - width - 5) : Math.min(Math.max(8, habitat.clientWidth - width - 8), x + pet.offsetWidth + 6);
    bubble.style.left = left + 'px';
    bubble.style.maxWidth = Math.max(110, Math.min(width, habitat.clientWidth - left - 8)) + 'px';
    bubble.classList.toggle('is-left', onLeft);
  };
  const showBubble = (message, duration = 3600) => {
    if (!active || !pageIsHome() || !bubble) return;
    clearTimer(hideTimer);
    placeBubble();
    bubble.textContent = t(message);
    bubble.classList.add('is-visible');
    hideTimer = window.setTimeout(() => bubble?.classList.remove('is-visible'), duration);
  };
  const sayRandom = () => {
    if (!active || !pageIsHome()) return;
    let line = IDLE_LINES[Math.floor(random() * IDLE_LINES.length)];
    if (line === lastLine) line = IDLE_LINES[(IDLE_LINES.indexOf(line) + 1) % IDLE_LINES.length];
    lastLine = line;
    showBubble(line);
  };
  const scheduleChatter = () => {
    clearTimer(chatterTimer);
    if (!active || !pageIsHome()) return;
    chatterTimer = window.setTimeout(() => {
      sayRandom();
      scheduleChatter();
    }, 14000 + Math.floor(random() * 12000));
  };
  const move = () => {
    if (!active || !pageIsHome() || !habitat || !pet) return;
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
  const onPetTap = () => {
    if (!active) return;
    pet?.classList.remove('is-petted');
    void pet?.offsetWidth;
    pet?.classList.add('is-petted');
    const line = ['Hehe! That tickles!', 'Boop! I am listening!', 'You found my happy spot!', 'Need something? I am all ears!', 'Tiny high-five!'][Math.floor(random() * 5)];
    showBubble(line, 4200);
    scheduleChatter();
  };
  const eventHandlers = [
    ['generator-purchased', 'purchase'], ['upgrade-purchased', 'purchase'],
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
    eventHandlers.forEach(([name, kind]) => {
      const handler = () => showBubble(EVENT_LINES[kind], 4600);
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
    clearTimer(moveTimer); clearTimer(chatterTimer); clearTimer(hideTimer);
    observer?.disconnect();
    window.removeEventListener('nimmy-tutorial-started', onTutorialStarted);
    window.removeEventListener('nimmy-tutorial-closed', onTutorialClosed);
    window.removeEventListener('page-changed', onPageChange);
    registeredEvents.forEach(([name, handler]) => window.removeEventListener(name, handler));
    registeredEvents.length = 0;
    pet?.removeEventListener('click', onPetTap);
    habitat?.replaceChildren();
    mounted = false; active = false;
  };
  return { mount, destroy, showBubble, isActive: () => active };
}
