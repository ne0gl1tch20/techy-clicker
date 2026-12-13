// Three.js-powered wish reveal presentation. Gameplay results remain owned by core/wishes.js.
export function createWishCinematic({ document, window, getSettings, translate, playSound }) {
  let activeReveal = null;
  let renderer = null;
  let animationFrame = 0;
  let fallbackTimer = 0;
  let sceneCleanup = null;

  // Keep Three.js out of the initial game bundle. It is loaded only when a wish is revealed.
  async function mountThreeScene(host, rarity) {
    try {
      const THREE = await import('three');
      if (!host.isConnected || host.closest('.wish-reveal-backdrop')?.classList.contains('is-summary')) return;
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x080e20, 0.045);
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(0, 0, 8);
      const webgl = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      webgl.setSize(host.clientWidth || 320, host.clientHeight || 300);
      webgl.outputColorSpace = THREE.SRGBColorSpace;
      webgl.domElement.className = 'wish-three-canvas';
      host.prepend(webgl.domElement);
      renderer = webgl;

      const gold = rarity >= 5 ? 0xf1ce8a : rarity === 4 ? 0xc7a9ff : 0x8bc8ff;
      scene.add(new THREE.HemisphereLight(0xb9d7ff, 0x11172c, 2.1));
      const keyLight = new THREE.PointLight(gold, 95, 24);
      keyLight.position.set(1.8, 2.5, 4);
      scene.add(keyLight);

      const starsGeometry = new THREE.BufferGeometry();
      const starPositions = new Float32Array(420 * 3);
      for (let i = 0; i < starPositions.length; i += 3) {
        starPositions[i] = (Math.random() - 0.5) * 22;
        starPositions[i + 1] = (Math.random() - 0.5) * 15;
        starPositions[i + 2] = (Math.random() - 0.5) * 18 - 3;
      }
      starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const stars = new THREE.Points(starsGeometry, new THREE.PointsMaterial({ color: 0xd9e7ff, size: 0.035, transparent: true, opacity: 0.85 }));
      scene.add(stars);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.018, 8, 100),
        new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.72 })
      );
      halo.rotation.x = 0.8;
      scene.add(halo);
      const crystal = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.82, 1),
        new THREE.MeshPhysicalMaterial({ color: gold, metalness: 0.42, roughness: 0.16, transmission: 0.16, thickness: 1.2, emissive: gold, emissiveIntensity: 0.22, flatShading: true })
      );
      crystal.position.z = -0.4;
      scene.add(crystal);

      const clock = new THREE.Clock();
      const started = clock.getElapsedTime();
      const resize = () => {
        if (!host.isConnected) return;
        const width = Math.max(1, host.clientWidth);
        const height = Math.max(1, host.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        webgl.setSize(width, height);
      };
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
      observer?.observe(host);
      const render = () => {
        if (!host.isConnected || renderer !== webgl) return;
        const elapsed = clock.getElapsedTime() - started;
        crystal.rotation.x = elapsed * 0.32;
        crystal.rotation.y = elapsed * 0.48;
        halo.rotation.z = elapsed * -0.13;
        stars.rotation.y = elapsed * 0.012;
        const approach = Math.min(1, elapsed / 4.5);
        camera.position.z = 8 - approach * 1.7;
        crystal.scale.setScalar(0.72 + Math.min(1, elapsed / 2) * 0.32 + Math.sin(elapsed * 2.4) * 0.035);
        webgl.render(scene, camera);
        animationFrame = window.requestAnimationFrame(render);
      };
      render();
      sceneCleanup = () => {
        observer?.disconnect();
        window.cancelAnimationFrame(animationFrame);
        starsGeometry.dispose();
        webgl.dispose();
        webgl.domElement.remove();
        if (renderer === webgl) renderer = null;
      };
    } catch (error) {
      // CSS artwork remains visible if WebGL is unavailable on a device.
      host.classList.add('wish-three-fallback');
      console.warn('3D wish scene unavailable; using the cinematic fallback.', error);
    }
  }

  function stopScene() {
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    fallbackTimer = 0;
    sceneCleanup?.();
    sceneCleanup = null;
    if (renderer) {
      renderer.dispose();
      renderer.domElement?.remove();
      renderer = null;
    }
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  function closeWishReveal() {
    stopScene();
    document.querySelector('.wish-reveal-backdrop')?.remove();
    activeReveal = null;
  }

  function buildCharacterCard(entry, index) {
    const item = entry.character;
    const card = document.createElement('article');
    card.className = 'wish-reveal-card wish-card-3d rarity-' + item.rarity;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'Continue to next wish');
    card.innerHTML = '<span class="wish-card-orbit wish-card-orbit-back"></span><span class="wish-card-orbit wish-card-orbit-front"></span><span class="wish-reveal-stars">' + '★'.repeat(item.rarity) + '</span><span class="wish-reveal-portrait">' + item.portrait + '</span><strong>' + translate(item.name) + '</strong><small>' + translate(item.role) + '</small><span class="wish-reveal-detail">' + (entry.duplicate ? 'DUPLICATE · +' + entry.fragments + ' FRAGMENTS' : 'NEW CHARACTER') + '</span><span class="wish-card-index">WISH ' + (index + 1) + '</span>';
    const tilt = event => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / Math.max(1, bounds.width) - 0.5;
      const y = (event.clientY - bounds.top) / Math.max(1, bounds.height) - 0.5;
      card.style.setProperty('--tilt-x', (y * -9).toFixed(2) + 'deg');
      card.style.setProperty('--tilt-y', (x * 11).toFixed(2) + 'deg');
    };
    card.addEventListener('pointermove', tilt);
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
    });
    return card;
  }

  function showWishSummary() {
    if (!activeReveal || activeReveal.summaryShown) return;
    const overlay = document.querySelector('.wish-reveal-backdrop');
    if (!overlay) return;
    activeReveal.summaryShown = true;
    stopScene();
    playSound('summary', Math.max(...activeReveal.results.map(entry => entry.character.rarity || 3)));
    overlay.classList.add('is-summary');
    overlay.querySelector('.wish-reveal-title').textContent = 'WISHES OBTAINED';
    const stage = overlay.querySelector('.wish-reveal-stage');
    stage.innerHTML = '<div class="wish-summary-grid">' + activeReveal.results.map((entry, index) => {
      const item = entry.character;
      return '<article class="wish-summary-item wish-summary-3d rarity-' + item.rarity + '" style="--card-order:' + index + '"><span class="wish-summary-index">' + (index + 1) + '</span><span class="wish-summary-portrait">' + item.portrait + '</span><strong>' + translate(item.name) + '</strong><small>' + item.rarity + '★ · ' + (entry.duplicate ? '+' + entry.fragments + ' fragments' : 'NEW') + '</small></article>';
    }).join('') + '</div>';
    overlay.querySelector('.wish-reveal-progress').textContent = activeReveal.results.length + ' characters obtained';
    overlay.querySelector('.wish-reveal-controls').innerHTML = '<button class="buy-button" data-wish-reveal-close>CONTINUE</button>';
  }

  function revealNextWish() {
    if (!activeReveal) return;
    const overlay = document.querySelector('.wish-reveal-backdrop');
    if (!overlay) return;
    if (activeReveal.index >= activeReveal.results.length) { showWishSummary(); return; }
    stopScene();
    const entry = activeReveal.results[activeReveal.index];
    playSound('reveal', entry.character.rarity);
    const stage = overlay.querySelector('.wish-reveal-stage');
    stage.classList.remove('wish-stage-impact');
    stage.replaceChildren(buildCharacterCard(entry, activeReveal.index));
    void stage.offsetWidth;
    stage.classList.add('wish-stage-impact');
    overlay.querySelector('.wish-reveal-title').textContent = 'OBTAINED · ' + (activeReveal.index + 1) + ' / ' + activeReveal.results.length;
    overlay.querySelector('.wish-reveal-progress').textContent = (activeReveal.index + 1) + ' of ' + activeReveal.results.length;
    overlay.querySelector('.wish-reveal-controls').innerHTML = '<button class="buy-button" data-wish-reveal-next>' + (activeReveal.index + 1 === activeReveal.results.length ? 'VIEW SUMMARY' : 'NEXT · TAP TO REVEAL') + '</button><button class="text-button" data-wish-reveal-skip>SKIP REVEAL</button>';
  }

  async function startWishReveal(results) {
    closeWishReveal();
    activeReveal = { results, index: 0, summaryShown: false };
    const overlay = document.createElement('div');
    overlay.className = 'wish-reveal-backdrop wish-cinematic';
    overlay.innerHTML = '<section class="wish-reveal-modal" role="dialog" aria-modal="true" aria-label="Wish reveal"><header><span class="kicker">SIGNAL CONSTELLATION</span><button class="text-button" data-wish-reveal-skip>SKIP</button></header><h2 class="wish-reveal-title">A SIGNAL FROM THE SKY</h2><div class="wish-reveal-progress">A signal is approaching…</div><div class="wish-reveal-stage"><div class="wish-three-scene" aria-hidden="true"><div class="wish-scene-rings"></div><div class="wish-scene-crystal">✦</div><div class="wish-scene-horizon"></div></div><p>Something is descending from the constellation.</p></div><div class="wish-reveal-controls"><span class="wish-countdown">FOLLOW THE SIGNAL</span></div></section>';
    document.body.append(overlay);
    playSound('launch');
    const host = overlay.querySelector('.wish-three-scene');
    const reduceMotion = Boolean(getSettings()?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (!reduceMotion) void mountThreeScene(host, Math.max(...results.map(entry => entry.character.rarity || 3)));
    const revealDelay = reduceMotion ? 100 : 4600;
    fallbackTimer = window.setTimeout(() => {
      if (!activeReveal || activeReveal.summaryShown || !overlay.isConnected) return;
      overlay.classList.add('sky-complete');
      playSound('impact');
      revealNextWish();
    }, revealDelay);
  }

  return { closeWishReveal, showWishSummary, revealNextWish, startWishReveal, getActiveWishReveal: () => activeReveal };
}
