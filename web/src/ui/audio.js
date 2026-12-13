// Procedural, offline-first UI audio. The controller owns one shared Web Audio context.
export function createUISoundscape() {
  let tapSfxContext;
  function getUISfxVolume() {
    let volume = 0.8;
    try {
      const prefs = JSON.parse(localStorage.getItem('techy-clicker-music-v1') || '{}');
      if (Number.isFinite(prefs.sfxVolume)) volume = prefs.sfxVolume;
    } catch {}
    return Math.max(0, Math.min(1, volume));
  }
  
  // HTML-first procedural sound design. Every effect is synthesized locally with
  // Web Audio, so the game does not need downloaded audio files or network access.
  function playUISound(kind = 'ui') {
    const volume = getUISfxVolume();
    if (volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
      const presets = {
        tap:      { notes: [680, 260], duration: 0.075, level: 0.045, type: 'sine' },
        ui:       { notes: [510, 420], duration: 0.065, level: 0.026, type: 'sine' },
        nav:      { notes: [430, 610], duration: 0.105, level: 0.032, type: 'triangle' },
        close:    { notes: [570, 360], duration: 0.095, level: 0.03, type: 'sine' },
        toggle:   { notes: [480, 720], duration: 0.075, level: 0.03, type: 'sine' },
        purchase: { notes: [390, 520, 690], duration: 0.15, level: 0.034, type: 'triangle' },
        reward:   { notes: [520, 700, 920], duration: 0.22, level: 0.04, type: 'sine' },
        wish:     { notes: [300, 420, 620, 880], duration: 0.3, level: 0.035, type: 'triangle' },
        prestige: { notes: [260, 390, 590, 880], duration: 0.34, level: 0.04, type: 'sawtooth' },
        error:    { notes: [230, 165], duration: 0.12, level: 0.035, type: 'triangle' }
      };
      const preset = presets[kind] || presets.ui;
      const now = tapSfxContext.currentTime;
      const spacing = preset.duration / preset.notes.length;
      preset.notes.forEach((frequency, index) => {
        const start = now + index * spacing * 0.72;
        const end = start + spacing * 1.12;
        const oscillator = tapSfxContext.createOscillator();
        const envelope = tapSfxContext.createGain();
        oscillator.type = preset.type;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(70, frequency * (kind === 'tap' ? 0.58 : 1.025)), end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(preset.level * volume, start + 0.009);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(envelope);
        envelope.connect(tapSfxContext.destination);
        oscillator.start(start);
        oscillator.stop(end + 0.012);
      });
    } catch {}
  }
  
  // Hex sound bank: 00-09 replay the game's existing UI effects; 0A-FF generate deterministic Web Audio tones.
  function playSoundTest(code) {
    const value = Number.parseInt(String(code), 16);
    if (!Number.isInteger(value) || value < 0 || value > 255 || getUISfxVolume() <= 0) return;
    const existing = ['tap', 'ui', 'nav', 'close', 'toggle', 'purchase', 'reward', 'wish', 'prestige', 'error'];
    if (value < existing.length) { playUISound(existing[value]); return; }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      const ctx = tapSfxContext;
      if (ctx.state === 'suspended') void ctx.resume();
      const waveforms = ['sine', 'triangle', 'square', 'sawtooth'];
      const waveform = waveforms[value & 3];
      const pattern = (value >> 2) & 15;
      const baseFrequency = 110 * Math.pow(2, (value >> 4) / 4);
      const noteCount = 1 + (pattern % 4);
      const duration = 0.11 + (pattern % 5) * 0.035;
      const intervals = [1, 1.2, 1.333, 1.5, 1.618, 2, 0.75, 0.5];
      const now = ctx.currentTime;
      for (let index = 0; index < noteCount; index++) {
        const start = now + index * duration * 0.62;
        const end = start + duration;
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        const frequency = baseFrequency * intervals[(pattern + index) % intervals.length];
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, frequency * (1 + ((pattern % 7) - 3) * 0.035)), end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(0.035 * getUISfxVolume(), start + 0.012);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(envelope);
        envelope.connect(ctx.destination);
        oscillator.start(start);
        oscillator.stop(end + 0.015);
      }
    } catch {}
  }

  // Dedicated Wish animation score: launch, meteor impact, rarity reveal and summary.
  // All tones are generated locally and respect the user's SFX volume preference.
  function playWishSound(phase, rarity = 3) {
    const volume = getUISfxVolume();
    if (volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
      const ctx = tapSfxContext;
      const now = ctx.currentTime;
      const tone = (frequency, delay, duration, level, type = 'sine', endFrequency = frequency) => {
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        const start = now + delay, end = start + duration;
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(Math.max(30, frequency), start);
        if (endFrequency !== frequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(level * volume, start + Math.min(0.025, duration * 0.18));
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(envelope);
        envelope.connect(ctx.destination);
        oscillator.start(start);
        oscillator.stop(end + 0.015);
      };
      if (phase === 'launch') {
        [196, 294, 392, 587, 784].forEach((hz, index) => tone(hz, index * 0.16, 0.42, 0.027, 'triangle', hz * 1.12));
        tone(125, 0, 1.15, 0.018, 'sine', 510);
        tone(1046, 0.72, 0.5, 0.018, 'sine', 1568);
      } else if (phase === 'impact') {
        tone(145, 0, 0.42, 0.055, 'sine', 48);
        tone(440, 0.015, 0.34, 0.025, 'triangle', 220);
        tone(880, 0.045, 0.48, 0.035, 'sine', 1320);
        tone(1320, 0.12, 0.55, 0.018, 'sine', 1760);
      } else if (phase === 'reveal') {
        const notes = rarity >= 5 ? [523, 659, 784, 1047, 1319, 1568] : rarity >= 4 ? [440, 554, 659, 880] : [392, 494, 659];
        notes.forEach((hz, index) => tone(hz, index * (rarity >= 5 ? 0.075 : 0.055), 0.42, rarity >= 5 ? 0.035 : 0.024, 'sine', hz * 1.015));
        if (rarity >= 5) tone(196, 0, 0.8, 0.025, 'triangle', 392);
      } else if (phase === 'summary') {
        [523, 659, 784, 1047].forEach((hz, index) => tone(hz, index * 0.09, 0.65, 0.025, 'sine', hz * 1.01));
        if (rarity >= 5) tone(1568, 0.32, 0.75, 0.022, 'sine', 2093);
      }
    } catch {}
  }
  
  function setupUISoundscape() {
    if (setupUISoundscape.ready) return;
    setupUISoundscape.ready = true;
    document.addEventListener('click', event => {
      const target = event.target?.closest?.('button, a, [role="button"], summary, [data-sfx]');
      if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
      // The main tap action already plays its dedicated sound in doTap().
      if (target.id === 'tap-button' || target.id === 'sound-test-play') return;
      let kind = target.dataset.sfx || 'ui';
      // Wish purchase and reveal controls are sounded by the animation state machine,
      // avoiding a generic button chirp layered over the dedicated Wish score.
      if (target.matches('[data-wish-count], [data-wish-reveal-next], [data-wish-reveal-skip]')) return;
      if (target.matches('[data-wish-reveal-close]')) kind = 'close';
      else if (target.matches('[data-mail-claim], #mail-claim-all, [data-claim-achievement], [data-claim-beta], #daily-reward-claim')) kind = 'reward';
      else if (target.matches('#prestige')) kind = 'prestige';
      else if (target.matches('[data-buy-generator], [data-buy-core-upgrade], [data-hire-employee], [data-upgrade-employee], [data-upgrade-character], #buy-tap, .buy-button')) kind = 'purchase';
      else if (target.matches('[data-page], [data-nav], #open-settings, #open-about, #open-licenses, #open-profile, #open-events')) kind = 'nav';
      else if (target.matches('[data-notification-dismiss], [data-wish-reveal-close], [data-modal-close], .modal-close, [data-back]')) kind = 'close';
      playUISound(kind);
    }, true);
    document.addEventListener('change', event => {
      const target = event.target;
      if (!target?.matches?.('input[type="checkbox"], input[type="radio"], select, [role="switch"]')) return;
      playUISound('toggle');
    }, true);
  }
  
  function playTapSfx() {
    playUISound('tap');
  }
  return { getUISfxVolume, playUISound, playSoundTest, playWishSound, setupUISoundscape, playTapSfx };
}
