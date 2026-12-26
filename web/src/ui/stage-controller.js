// Pixi stage lifecycle, ambient particles and tap bursts live outside the main game controller.
import { Application, Container, Graphics, Sprite } from 'pixi.js';

export function createStageController({
  $, window, document = window.document, getSettings, getPixi, setPixi,
  getProcessorTexture, getTapPulse, setTapPulse, getCoreVisual, setCoreVisual, getPerformanceProfile=()=>({stageFPS:30,stageResolution:1.5,particleRatio:1})
}) {
  let ringRoot = null;
  let tapBurstRoot = null;
  let idleTimer = 0;
  let pixiRef = null;
  let activityAttached = false;
  let particleNodes = [];
  let tapBurstNodes = [];

  const armIdlePause = () => {
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => pixiRef?.ticker.stop(), 12000);
  };
  const noteActivity = () => {
    if (document.hidden) return;
    window.clearTimeout(idleTimer);
    if (!getSettings().reducedMotion) pixiRef?.ticker.start();
    armIdlePause();
  };

  async function setupStage() {
    const pixi = new Application();
    setPixi(pixi);
    pixiRef = pixi;
    await pixi.init({
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, getPerformanceProfile().stageResolution || 1.25),
      autoDensity: true,
      resizeTo: $('#pixi-stage')
    });
    $('#pixi-stage').appendChild(pixi.canvas);
    pixi.canvas.setAttribute('aria-hidden', 'true');
    drawStage();
    pixi.ticker.maxFPS = getPerformanceProfile().stageFPS || 30;
    window.addEventListener('techy-performance-profile', event => {
      const next = event.detail || getPerformanceProfile();
      pixi.ticker.maxFPS = Math.max(15, Math.min(30, Number(next.stageFPS) || 30));
      try {
        const stage = $('#pixi-stage');
        const resolution = Math.min(window.devicePixelRatio || 1, Number(next.stageResolution) || 1.25);
        if (stage && pixi.renderer.resolution !== resolution) {
          pixi.renderer.resolution = resolution;
          pixi.renderer.resize(Math.max(1, stage.clientWidth), Math.max(1, stage.clientHeight));
        }
      } catch (error) { console.info('Pixi adaptive resolution update unavailable:', error); }
      if (!document.querySelector('.home-screen')?.classList.contains('hidden')) drawStage();
    });

    if (!activityAttached) {
      activityAttached = true;
      for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
        document.addEventListener(event, noteActivity, { passive: true, capture: true });
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          window.clearTimeout(idleTimer);
          pixi.ticker.stop();
        } else {
          pixi.ticker.stop();
        }
      });
    }

    pixi.ticker.add(ticker => {
      const settings = getSettings();
      if (!settings.reducedMotion && ringRoot) ringRoot.rotation += ticker.deltaTime * 0.0008;

      if (!settings.reducedMotion && particleNodes.length) {
        for (const particle of particleNodes) {
          particle.angle += particle.speed * ticker.deltaTime;
          const drift = Math.sin(particle.angle * 1.65 + particle.phase) * particle.drift;
          particle.graphic.position.set(
            Math.cos(particle.angle) * (particle.radius + drift),
            Math.sin(particle.angle) * (particle.radius + drift)
          );
          particle.graphic.alpha = particle.baseAlpha * (0.68 + 0.32 * Math.sin(particle.angle * 2.2 + particle.phase));
        }
      }

      if (!settings.reducedMotion && tapBurstNodes.length) {
        for (let i = tapBurstNodes.length - 1; i >= 0; i--) {
          const particle = tapBurstNodes[i];
          particle.life += ticker.deltaMS;
          const progress = Math.min(1, particle.life / particle.duration);
          const frameScale = ticker.deltaMS / 16.667;
          particle.graphic.position.x += particle.vx * frameScale;
          particle.graphic.position.y += (particle.vy + progress * 0.055) * frameScale;
          particle.graphic.alpha = (1 - progress) * particle.alpha;
          particle.graphic.scale.set(1 - progress * 0.55);
          if (progress >= 1) {
            tapBurstRoot?.removeChild(particle.graphic);
            particle.graphic.destroy();
            tapBurstNodes.splice(i, 1);
          }
        }
      }

      if (!settings.reducedMotion && getCoreVisual() && getTapPulse() > 0) {
        const tapPulse = Math.max(0, getTapPulse() - ticker.deltaMS / 180);
        setTapPulse(tapPulse);
        const scale = 1 - Math.sin((1 - tapPulse) * Math.PI) * 0.075;
        getCoreVisual().scale.set(scale);
        if (tapPulse === 0) getCoreVisual().scale.set(1);
      }
    });

    if (getSettings().reducedMotion) pixi.ticker.stop();
    else {
      pixi.ticker.start();
      armIdlePause();
    }
  }

  function drawStage() {
    const pixi = getPixi();
    const settings = getSettings();
    if (!pixi) return;
    pixi.stage.removeChildren();
    particleNodes = [];
    tapBurstNodes = [];

    const stage = $('#pixi-stage');
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    // A hidden Home screen reports 0x0. Keep the previous valid scene until visible.
    if (w < 2 || h < 2) return;

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h);
    setTapPulse(0);

    ringRoot = new Container();
    ringRoot.position.set(cx, cy);
    pixi.stage.addChild(ringRoot);

    const ring = new Graphics().circle(0, 0, radius * 0.37).stroke({ color: 0x3a9d91, width: 1.5, alpha: 0.45 });
    const inner = new Graphics().circle(0, 0, radius * 0.29).stroke({ color: 0x4ed2bf, width: 1, alpha: 0.22 });
    ringRoot.addChild(ring, inner);

    if (settings.particles !== false && !settings.reducedMotion) {
      const quality = Math.max(.2, Math.min(1, Number(getPerformanceProfile().particleRatio) || 1));
      const count = Math.max(5, Math.round(Math.min(28, Math.max(18, Math.round(radius / 13))) * quality));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.12;
        const orbit = radius * (0.405 + (i % 4) * 0.026);
        const size = i % 7 === 0 ? 2.6 : i % 3 === 0 ? 1.9 : 1.35;
        const alpha = i % 5 === 0 ? 0.78 : 0.52;
        const graphic = new Graphics().circle(0, 0, size).fill({
          color: i % 6 === 0 ? 0xa7f5e8 : 0x75dfcf,
          alpha
        });
        graphic.position.set(Math.cos(angle) * orbit, Math.sin(angle) * orbit);
        ringRoot.addChild(graphic);
        particleNodes.push({
          graphic, angle, radius: orbit, speed: 0.006 + (i % 5) * 0.0011,
          phase: i * 0.73, drift: radius * 0.012, baseAlpha: alpha
        });
      }
    }

    // Tap bursts are real Pixi display objects, positioned from the same stage
    // center as the processor, never from the HTML button's bounding box.
    tapBurstRoot = new Container();
    tapBurstRoot.position.set(cx, cy);
    pixi.stage.addChild(tapBurstRoot);

    const coreVisual = new Container();
    coreVisual.position.set(cx, cy);
    coreVisual.scale.set(1);
    pixi.stage.addChild(coreVisual);
    setCoreVisual(coreVisual);

    const processorTexture = getProcessorTexture();
    if (processorTexture) {
      const sprite = new Sprite(processorTexture);
      sprite.anchor.set(0.5);
      sprite.position.set(0, 0);
      sprite.width = 100;
      sprite.height = 100;
      coreVisual.addChild(sprite);
    } else {
      const core = new Graphics().roundRect(-47, -47, 94, 94, 22)
        .fill({ color: 0x173a3a })
        .stroke({ color: 0x62d7c4, width: 2, alpha: 0.9 });
      core.roundRect(-34, -34, 68, 68, 15).stroke({ color: 0x8ce8d9, width: 1, alpha: 0.4 });
      core.moveTo(-16, 0).lineTo(16, 0).stroke({ color: 0x8ce8d9, width: 2 });
      core.moveTo(0, -16).lineTo(0, 16).stroke({ color: 0x8ce8d9, width: 2 });
      coreVisual.addChild(core);
    }

    // With reduced motion the ticker is paused, so render each explicit scene
    // update directly. This keeps Pixi visuals responsive without a background loop.
    if (settings.reducedMotion) pixi.renderer.render(pixi.stage);
  }

  function emitTapParticles() {
    const settings = getSettings();
    if (!pixiRef || !tapBurstRoot || settings.reducedMotion || settings.particles === false || document.hidden) return;

    const colors = [0xa5f3df, 0xd8f6ff, 0xb9ffe1, 0x75dfcf];
    const count = 10;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.22;
      const speed = 1.65 + Math.random() * 1.25;
      const size = i % 4 === 0 ? 3.1 : 2.1;
      const graphic = new Graphics().circle(0, 0, size).fill({ color: colors[i % colors.length] });
      graphic.alpha = 0.96;
      tapBurstRoot.addChild(graphic);
      tapBurstNodes.push({
        graphic,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        duration: 360 + Math.random() * 130,
        alpha: 0.96
      });
    }

    // Bound display objects during rapid hold-to-tap bursts.
    while (tapBurstNodes.length > 50) {
      const oldest = tapBurstNodes.shift();
      tapBurstRoot.removeChild(oldest.graphic);
      oldest.graphic.destroy();
    }
  }

  return { setupStage, drawStage, emitTapParticles };
}
