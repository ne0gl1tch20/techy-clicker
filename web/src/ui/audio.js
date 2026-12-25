// Procedural, offline-first UI audio. The controller owns one shared Web Audio context.
export function createUISoundscape() {
  let tapSfxContext;
  function getUISfxVolume() {
    let volume = 0.55;
    try {
      const prefs = JSON.parse(localStorage.getItem('techy-clicker-music-v1') || '{}');
      if (Number.isFinite(prefs.sfxVolume)) volume = prefs.sfxVolume;
    } catch {}
    return Math.max(0, Math.min(1, volume));
  }

  // High-output sine-based UI sounds. Keep the envelopes smooth while giving effects
  // enough headroom to remain audible over ordinary background noise.
  function playUISound(kind = 'ui') {
    const volume = getUISfxVolume();
    if (volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
      const presets = {
        tap:      { notes: [988], duration: 0.065, level: 0.012 },
        ui:       { notes: [440, 554], duration: 0.18, level: 0.009 },
        nav:      { notes: [392, 494, 587], duration: 0.3, level: 0.01 },
        close:    { notes: [587, 494, 392], duration: 0.28, level: 0.009 },
        toggle:   { notes: [494, 659], duration: 0.2, level: 0.009 },
        purchase: { notes: [392, 494, 587, 659], duration: 0.42, level: 0.011 },
        'generator-buy': { notes: [523], duration: 0.075, level: 0.012 },
        'upgrade-buy': { notes: [784], duration: 0.09, level: 0.012 },
        reward:   { notes: [494, 587, 659, 784, 880], duration: 0.64, level: 0.011 },
        wish:     { notes: [220, 294, 392, 494, 659, 784], duration: 0.8, level: 0.01 },
        prestige: { notes: [110, 165, 220, 294, 392, 494, 659, 784], duration: 0.94, level: 0.009 },
        error:    { notes: [220, 196, 165], duration: 0.38, level: 0.009 }
      };
      const preset = presets[kind] || presets.ui;
      const now = tapSfxContext.currentTime;
      const spacing = (preset.duration / preset.notes.length) * 0.9;
      preset.notes.forEach((frequency, index) => {
        const start = now + index * spacing;
        const end = start + spacing * 0.9;
        const oscillator = tapSfxContext.createOscillator();
        const envelope = tapSfxContext.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(70, frequency * 1.015), end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(preset.level * volume * 10, start + Math.min(0.04, spacing * 0.28));
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(envelope);
        envelope.connect(tapSfxContext.destination);
        oscillator.start(start);
        oscillator.stop(end + 0.02);
      });
    } catch {}
  }

  const purchaseToneRhythm = {
    'generator-buy': { lastAt: 0, streak: 0 },
    'upgrade-buy': { lastAt: 0, streak: 0 }
  };
  function playPurchaseTone(kind = 'generator-buy', progress = 0) {
    const volume = getUISfxVolume();
    if (volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
      const ctx = tapSfxContext;
      const start = ctx.currentTime;
      const now = window.performance?.now?.() ?? Date.now();
      const rhythm = purchaseToneRhythm[kind] || purchaseToneRhythm['generator-buy'];
      // Fast double taps and hold-repeat purchases climb in pitch; a pause resets
      // the sequence. Loudness stays fixed so tap strength is expressed musically.
      rhythm.streak = now - rhythm.lastAt <= 480 ? Math.min(5, rhythm.streak + 1) : 0;
      rhythm.lastAt = now;
      const rhythmProgress = rhythm.streak / 5;
      const combinedProgress = Math.min(1, Math.max(0, progress, rhythmProgress));
      const duration = 0.075;
      const isUpgrade = kind === 'upgrade-buy';
      const base = isUpgrade ? 740 : 523.25;
      const pitch = base * (1 + combinedProgress * (isUpgrade ? 0.9 : 1.05));
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      // Generator [ + ] has its own bright, plucky square tone; upgrades stay
      // softer and triangular, so the two purchase actions never sound alike.
      oscillator.type = isUpgrade ? 'triangle' : 'square';
      // Start every note at its own instrument's root, then glide to the
      // hold/rhythm-selected pitch. This makes the pitch change an actual
      // oscillator frequency ramp, not merely a different fixed note per tap.
      oscillator.frequency.setValueAtTime(base, start);
      oscillator.frequency.exponentialRampToValueAtTime(pitch, start + duration * 0.78);
      oscillator.frequency.exponentialRampToValueAtTime(pitch * (isUpgrade ? 1.08 : 1.045), start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime((isUpgrade ? 0.012 : 0.0055) * volume, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope);
      envelope.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    } catch {}
  }

  // The hexadecimal bank auditions the actual effects used by the game.
  const soundTestBank = [
    { kind: 'tap' }, { kind: 'ui' }, { kind: 'nav' }, { kind: 'close' },
    { kind: 'toggle' }, { kind: 'purchase' }, { kind: 'generator-buy' }, { kind: 'upgrade-buy' }, { kind: 'reward' }, { kind: 'wish' }, { kind: 'prestige' },
    { kind: 'error' }, { phase: 'launch', rarity: 3 }, { phase: 'impact', rarity: 3 },
    { phase: 'reveal', rarity: 3 }, { phase: 'reveal', rarity: 4 },
    { phase: 'reveal', rarity: 5 }, { phase: 'summary', rarity: 3 },
    { phase: 'summary', rarity: 5 }
  ];
  function playSoundTest(code) {
    const value = typeof code === 'number' ? Math.trunc(code) : Number.parseInt(String(code), 16);
    if (!Number.isInteger(value) || value < 0 || value >= soundTestBank.length || getUISfxVolume() <= 0) return;
    const sound = soundTestBank[value];
    if (sound.phase) playWishSound(sound.phase, sound.rarity);
    else if (sound.kind === 'generator-buy' || sound.kind === 'upgrade-buy') playPurchaseTone(sound.kind);
    else playUISound(sound.kind);
  }

  // Wish cues retain their musical shape with substantially stronger output.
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
      const tone = (frequency, delay, duration, level, _waveform = 'sine', endFrequency = frequency) => {
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        const start = now + delay, end = start + duration;
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(Math.max(30, frequency), start);
        if (endFrequency !== frequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), end);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(level * volume * 8.5, start + Math.min(0.06, duration * 0.2));
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(envelope);
        envelope.connect(ctx.destination);
        oscillator.start(start);
        oscillator.stop(end + 0.02);
      };
      if (phase === 'launch') {
        [196, 294, 392, 494, 587, 784, 988].forEach((hz, index) => tone(hz, index * 0.108, 0.44, 0.012, 'sine', hz * 1.035));
        tone(98, 0, 1.05, 0.009, 'sine', 196);
        tone(988, 0.88, 0.42, 0.01, 'sine', 1175);
      } else if (phase === 'impact') {
        tone(180, 0, 0.48, 0.012, 'sine', 82);
        tone(330, 0.05, 0.42, 0.008, 'sine', 165);
        tone(494, 0.12, 0.5, 0.009, 'sine', 659);
        tone(659, 0.2, 0.48, 0.007, 'sine', 784);
      } else if (phase === 'reveal') {
        const notes = rarity >= 5 ? [392, 494, 587, 784, 988, 1175] : rarity >= 4 ? [330, 415, 494, 659] : [294, 370, 494];
        notes.forEach((hz, index) => tone(hz, index * (rarity >= 5 ? 0.095 : 0.108), 0.44, rarity >= 5 ? 0.012 : 0.009, 'sine', hz * 1.01));
        if (rarity >= 5) tone(196, 0, 0.9, 0.008, 'sine', 294);
      } else if (phase === 'summary') {
        [392, 494, 587, 784, 988].forEach((hz, index) => tone(hz, index * 0.095, 0.52, 0.009, 'sine', hz * 1.005));
        if (rarity >= 5) tone(1175, 0.42, 0.72, 0.009, 'sine', 1568);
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
      if (target.id === 'tap-button' || target.id === 'sound-test-play' || target.matches('[data-buy], [data-generator-upgrade]')) return;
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

  const tapToneRhythm = { lastAt: 0, streak: 0 };
  function playTapSfx(progress = 0) {
    const volume = getUISfxVolume();
    if (volume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      tapSfxContext ||= new AudioContextClass();
      if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
      const ctx = tapSfxContext;
      const start = ctx.currentTime;
      const now = window.performance?.now?.() ?? Date.now();
      tapToneRhythm.streak = now - tapToneRhythm.lastAt <= 480
        ? Math.min(6, tapToneRhythm.streak + 1) : 0;
      tapToneRhythm.lastAt = now;
      const holdProgress = Math.min(1, Math.max(0, Number(progress) || 0));
      const rhythmProgress = tapToneRhythm.streak / 6;
      const pitchProgress = Math.max(holdProgress, rhythmProgress);
      const baseFrequency = 880;
      // Every quick tap and hold-repeat starts on a higher note, capped at
      // 2.8x the root. The primary generate button never layers a generic click.
      const frequency = baseFrequency * Math.pow(2, pitchProgress * 1.5);
      const duration = 0.065;
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.035, start + duration * 0.72);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(0.0065 * volume * 10, start + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope);
      envelope.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    } catch {}
  }
  return { getUISfxVolume, playUISound, playSoundTest, playWishSound, playPurchaseTone, setupUISoundscape, playTapSfx };
}
