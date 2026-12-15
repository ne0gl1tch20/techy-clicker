// Three.js-powered, in-world Tech Core wish sequence. Wish results remain owned by core/wishes.js.
import * as THREE from 'three';
export function createWishCinematic({ document, window, getSettings, translate, playSound }) {
  let activeReveal = null;
  let renderer = null;
  let animationFrame = 0;
  let fallbackTimer = 0;
  let sceneCleanup = null;

  async function mountThreeScene(host, rarity) {
    let partialScene = null;
    let partialRenderer = null;
    let partialObserver = null;
    let visibilityHandler = null;
    try {
      if (!host.isConnected || host.closest('.wish-reveal-backdrop')?.classList.contains('is-summary')) return;

      const scene = new THREE.Scene();
      partialScene = scene;
      scene.background = new THREE.Color(0x050b17);
      scene.fog = new THREE.FogExp2(0x07101e, 0.027);
      const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
      camera.position.set(0, 1.55, 7.8);
      const webgl = new THREE.WebGLRenderer({ alpha: false, antialias: (window.devicePixelRatio || 1) <= 1.5, powerPreference: 'low-power' });
      partialRenderer = webgl;
      webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      webgl.setSize(host.clientWidth || 320, host.clientHeight || 600);
      webgl.outputColorSpace = THREE.SRGBColorSpace;
      webgl.toneMapping = THREE.ACESFilmicToneMapping;
      webgl.toneMappingExposure = 1.25;
      webgl.domElement.className = 'wish-three-canvas';
      host.prepend(webgl.domElement);
      // Keep the fallback intact until the complete 3D scene has rendered successfully.
      renderer = webgl;

      const gold = rarity >= 5 ? 0xf4c978 : rarity === 4 ? 0xc4a1ff : 0x82cfff;
      scene.add(new THREE.HemisphereLight(0x9bbfff, 0x101522, 1.65));
      const coreLight = new THREE.PointLight(gold, 115, 20, 1.7);
      coreLight.position.set(0, 0.25, -1.2);
      scene.add(coreLight);
      const windowLight = new THREE.PointLight(0x668fff, 34, 24);
      windowLight.position.set(0, 2.5, -7);
      scene.add(windowLight);

      const room = new THREE.Group();
      scene.add(room);
      const metal = new THREE.MeshStandardMaterial({ color: 0x172638, metalness: 0.78, roughness: 0.34, side: THREE.DoubleSide });
      const darkMetal = new THREE.MeshStandardMaterial({ color: 0x09121e, metalness: 0.68, roughness: 0.46, side: THREE.DoubleSide });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 24), new THREE.MeshStandardMaterial({ color: 0x101d2b, metalness: 0.55, roughness: 0.48 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, -1.15, -3);
      room.add(floor);
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12, 24), darkMetal);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(0, 4.2, -3);
      room.add(ceiling);
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.35), metal);
        wall.rotation.y = side * Math.PI / 2;
        wall.position.set(side * 5.3, 1.5, -3);
        room.add(wall);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 15), new THREE.MeshStandardMaterial({ color: 0x3b6885, emissive: 0x173d5a, emissiveIntensity: 1.3, metalness: 0.8 }));
        rail.position.set(side * 4.92, -0.82, -3);
        room.add(rail);
      }

      // A large observation window: the star begins beyond this glass and flies through it.
      const windowFrame = new THREE.Group();
      windowFrame.position.set(0, 1.85, -6.25);
      room.add(windowFrame);
      const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x263d56, metalness: 0.88, roughness: 0.22 });
      const frameParts = [
        [4.8, 0.16, 0.22, 0, 2.08, 0], [4.8, 0.16, 0.22, 0, -2.08, 0],
        [0.16, 4.3, 0.22, -2.32, 0, 0], [0.16, 4.3, 0.22, 2.32, 0, 0],
        [0.09, 4.05, 0.12, 0, 0, 0]
      ];
      for (const [w,h,d,x,y,z] of frameParts) {
        const part = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), frameMaterial);
        part.position.set(x,y,z);
        windowFrame.add(part);
      }
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 4.05), new THREE.MeshPhysicalMaterial({ color: 0x4776aa, transparent: true, opacity: 0.12, roughness: 0.08, metalness: 0.25, transmission: 0.35, side: THREE.DoubleSide }));
      glass.position.z = -0.08;
      windowFrame.add(glass);
      const skyline = new THREE.Group();
      skyline.position.set(0, 1.8, -12.5);
      scene.add(skyline);
      for (let i = 0; i < 34; i++) {
        const h = 0.5 + (i * 17 % 13) * 0.16;
        const building = new THREE.Mesh(new THREE.BoxGeometry(0.22 + (i % 3) * 0.12, h, 0.35), new THREE.MeshStandardMaterial({ color: 0x15294a, emissive: 0x1c3768, emissiveIntensity: 0.45 }));
        building.position.set((i - 17) * 0.34, h / 2 - 2.1, -((i * 7) % 5) * 0.16);
        skyline.add(building);
      }

      // The central Tech Core sits in the same room as the camera.
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.34, 8), metal);
      pedestal.position.set(0, -0.78, -1.25);
      room.add(pedestal);
      const coreGroup = new THREE.Group();
      coreGroup.position.set(0, 0.12, -1.25);
      room.add(coreGroup);
      const coreShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 1), new THREE.MeshPhysicalMaterial({ color: gold, metalness: 0.55, roughness: 0.12, transmission: 0.24, thickness: 1.4, emissive: gold, emissiveIntensity: 0.55 }));
      coreGroup.add(coreShell);
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.025, 10, 100), new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.8 }));
      coreRing.rotation.x = 0.9;
      coreGroup.add(coreRing);
      const coreRing2 = coreRing.clone();
      coreRing2.scale.setScalar(1.2);
      coreRing2.rotation.y = 0.8;
      coreGroup.add(coreRing2);
      const coreBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 12), new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.35 }));
      coreBeam.position.y = 1.45;
      coreGroup.add(coreBeam);

      const star = new THREE.Group();
      const starMaterial = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: gold, emissiveIntensity: 4.2, metalness: 0.25, roughness: 0.18 });
      const starMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), starMaterial);
      star.add(starMesh);
      const starHalo = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.9 }));
      starHalo.rotation.x = Math.PI / 2;
      star.add(starHalo);
      const starGlow = new THREE.PointLight(gold, 48, 9);
      star.add(starGlow);
      scene.add(star);

      const trailPositions = new Float32Array(90 * 3);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({ color: gold, transparent: true, opacity: 0.65 }));
      scene.add(trail);
      const trailPoints = [];
      const impactRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.035, 8, 64),
        new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0 })
      );
      impactRing.position.set(0, 0.25, -1.25);
      impactRing.rotation.x = Math.PI / 2;
      scene.add(impactRing);
      const dustGeometry = new THREE.BufferGeometry();
      const dustPositions = new Float32Array(240 * 3);
      for (let i = 0; i < 240; i++) {
        const a = i * 2.399;
        const radius = 2.5 + (i % 19) * 0.25;
        dustPositions[i*3] = Math.cos(a) * radius;
        dustPositions[i*3+1] = Math.sin(a) * radius * 0.7;
        dustPositions[i*3+2] = -8 - (i % 13) * 0.9;
      }
      dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
      const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: 0x9dcaff, size: 0.035, transparent: true, opacity: 0.72 }));
      scene.add(dust);

      const clock = new THREE.Clock();
      const start = clock.getElapsedTime();
      const smooth = value => { const t = THREE.MathUtils.clamp(value, 0, 1); return t*t*(3-2*t); };
      const resize = () => {
        if (!host.isConnected) return;
        const width = Math.max(1, host.clientWidth);
        const height = Math.max(1, host.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        webgl.setSize(width, height);
      };
      const observer = window.ResizeObserver ? new window.ResizeObserver(resize) : null;
      partialObserver = observer;
      observer?.observe(host);
      const from = new THREE.Vector3(2.7, 2.5, -11.2);
      const through = new THREE.Vector3(0.25, 1.75, -5.8);
      const destination = new THREE.Vector3(0, 0.25, -1.25);
      const starPosition = new THREE.Vector3();
      const target = new THREE.Vector3();
      const targetStart = new THREE.Vector3(0, 1.2, -5.4);
      const render = () => {
        if (!host.isConnected || renderer !== webgl) return;
        if (document.hidden) { animationFrame = 0; return; }
        const elapsed = clock.getElapsedTime() - start;
        const flight = smooth(elapsed / 4.15);
        // Outside the window -> through the glass -> directly into the Core.
        if (elapsed < 2.25) starPosition.lerpVectors(from, through, smooth(elapsed / 2.25));
        else starPosition.lerpVectors(through, destination, smooth((elapsed - 2.25) / 1.9));
        star.position.copy(starPosition);
        star.rotation.set(elapsed * 1.8, elapsed * 2.2, elapsed * 1.25);
        star.scale.setScalar(0.65 + flight * 0.8);
        coreGroup.rotation.y = elapsed * 0.18;
        coreShell.rotation.x = elapsed * 0.24;
        coreShell.rotation.y = -elapsed * 0.32;
        coreRing.rotation.z = elapsed * 0.38;
        coreRing2.rotation.x = 0.8 + elapsed * -0.26;
        coreLight.intensity = 85 + Math.sin(elapsed * 3.4) * 12 + flight * 35;
        const impact = THREE.MathUtils.clamp((elapsed - 3.85) / 0.9, 0, 1);
        impactRing.scale.setScalar(0.75 + impact * 4.2);
        impactRing.material.opacity = Math.sin(impact * Math.PI) * 0.72;
        coreShell.material.emissiveIntensity = 0.55 + Math.sin(impact * Math.PI) * 1.5;
        dust.rotation.y = elapsed * 0.012;

        trailPoints.push(starPosition.clone());
        if (trailPoints.length > 30) trailPoints.shift();
        const positions = trailGeometry.attributes.position.array;
        positions.fill(0);
        trailPoints.forEach((point, index) => point.toArray(positions, index * 3));
        trailGeometry.attributes.position.needsUpdate = true;
        trailGeometry.setDrawRange(0, trailPoints.length);

        // Camera follows the star, then rushes toward the Core at the point of contact.
        const follow = smooth(elapsed / 2.7);
        target.lerpVectors(targetStart, starPosition, 0.72 * follow);
        target.lerp(destination, smooth((elapsed - 3.1) / 1.05) * 0.8);
        camera.lookAt(target);
        camera.position.x = THREE.MathUtils.lerp(0, starPosition.x * 0.12, follow);
        camera.position.y = THREE.MathUtils.lerp(1.55, 1.5 + starPosition.y * 0.08, follow);
        camera.position.z = 7.8 - smooth((elapsed - 3.25) / 1.0) * 3.5;
        webgl.render(scene, camera);
        animationFrame = window.requestAnimationFrame(render);
      };
      visibilityHandler = () => {
        if (!document.hidden && host.isConnected && renderer === webgl && !animationFrame) {
          animationFrame = window.requestAnimationFrame(render);
        }
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      render();
      // The fallback is removed only after the first successful WebGL frame.
      host.querySelectorAll('.wish-scene-rings, .wish-scene-crystal, .wish-scene-horizon').forEach(node => node.remove());
      host.classList.add('wish-three-ready');
      sceneCleanup = () => {
        observer?.disconnect();
        if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
        window.cancelAnimationFrame(animationFrame);
        scene.traverse(object => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
          else object.material?.dispose?.();
        });
        webgl.dispose();
        webgl.domElement.remove();
        if (renderer === webgl) renderer = null;
      };
    } catch (error) {
      partialObserver?.disconnect();
      if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      if (partialScene) {
        partialScene.traverse(object => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
          else object.material?.dispose?.();
        });
      }
      partialRenderer?.dispose?.();
      partialRenderer?.domElement?.remove?.();
      if (renderer === partialRenderer) renderer = null;
      animationFrame = 0;
      sceneCleanup = null;
      host.classList.remove('wish-three-ready');
      host.classList.add('wish-three-fallback');
      console.warn('3D Tech Core wish scene unavailable; using the CSS fallback.', error);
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
    const isFinalCard = activeReveal.index + 1 === activeReveal.results.length;
    if (isFinalCard) overlay.querySelector('header [data-wish-reveal-skip]')?.remove();
    overlay.querySelector('.wish-reveal-controls').innerHTML = '<button class="buy-button" data-wish-reveal-next>' + (isFinalCard ? 'VIEW SUMMARY' : 'NEXT · TAP TO REVEAL') + '</button>' + (isFinalCard ? '' : '<button class="text-button" data-wish-reveal-skip>SKIP REVEAL</button>');
  }

  async function startWishReveal(results) {
    closeWishReveal();
    activeReveal = { results, index: 0, summaryShown: false };
    const overlay = document.createElement('div');
    overlay.className = 'wish-reveal-backdrop wish-cinematic';
    overlay.innerHTML = '<section class="wish-reveal-modal" role="dialog" aria-modal="true" aria-label="Wish reveal"><header><span class="kicker">TECH CORE · OBSERVATION CHAMBER</span><button class="text-button" data-wish-reveal-skip>SKIP</button></header><h2 class="wish-reveal-title">A STAR IS APPROACHING</h2><div class="wish-reveal-progress">Tracking incoming signal…</div><div class="wish-reveal-stage"><div class="wish-three-scene" aria-hidden="true"><div class="wish-scene-rings"></div><div class="wish-scene-crystal">✦</div><div class="wish-scene-horizon"></div></div><p>Inside the Tech Core · Incoming wish signal</p></div><div class="wish-reveal-controls"><span class="wish-countdown">FOLLOWING STAR</span></div></section>';
    document.body.append(overlay);
    playSound('launch');
    const host = overlay.querySelector('.wish-three-scene');
    const reduceMotion = Boolean(getSettings()?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (!reduceMotion) void mountThreeScene(host, Math.max(...results.map(entry => entry.character.rarity || 3)));
    const revealDelay = reduceMotion ? 100 : 4650;
    fallbackTimer = window.setTimeout(() => {
      if (!activeReveal || activeReveal.summaryShown || !overlay.isConnected) return;
      overlay.classList.add('sky-complete');
      playSound('impact');
      revealNextWish();
    }, revealDelay);
  }

  return { closeWishReveal, showWishSummary, revealNextWish, startWishReveal, getActiveWishReveal: () => activeReveal };
}
