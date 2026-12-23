import * as THREE from 'three';
import { createRivalAI, stepRivalAI } from './ping-pong-ai.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function launchPingPongDemo({ document, window }) {
  const existing = document.getElementById('tc-pingpong-overlay');
  if (existing) {
    existing.classList.remove('hidden');
    existing.querySelector('#tc-pingpong-close')?.focus();
    return;
  }

  const overlay = document.createElement('section');
  overlay.id = 'tc-pingpong-overlay';
  overlay.className = 'tc-pingpong-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'tc-pingpong-title');
  overlay.innerHTML = `
    <header class="tc-pingpong-header">
      <div class="tc-pingpong-heading">
        <span class="tc-pingpong-kicker">TECHY ARCADE · 3D DEMO</span>
        <h2 id="tc-pingpong-title">PING PONG</h2>
        <p>Drag your paddle left and right. First to 7 wins.</p>
      </div>
      <button type="button" class="tc-pingpong-close" id="tc-pingpong-close" aria-label="Close ping pong">×</button>
    </header>
    <div class="tc-pingpong-scoreboard" aria-live="polite">
      <div class="tc-pingpong-score"><span>YOU</span><strong id="tc-pingpong-player-score">0</strong></div>
      <div class="tc-pingpong-match"><span id="tc-pingpong-status">READY TO SERVE</span><small>FIRST TO 7</small></div>
      <div class="tc-pingpong-score tc-pingpong-score-ai"><span>RIVAL</span><strong id="tc-pingpong-ai-score">0</strong></div>
    </div>
    <div class="tc-pingpong-stage" id="tc-pingpong-stage">
      <canvas id="tc-pingpong-canvas" aria-label="Three-dimensional ping pong table. Drag horizontally to move your paddle."></canvas>
      <div class="tc-pingpong-stage-hint" id="tc-pingpong-hint">DRAG ANYWHERE TO MOVE YOUR PADDLE</div>
      <div class="tc-pingpong-loading" id="tc-pingpong-loading">BUILDING THE TABLE…</div>
    </div>
    <div class="tc-pingpong-controls">
      <button type="button" class="tc-pingpong-primary" id="tc-pingpong-serve">START MATCH</button>
      <button type="button" class="tc-pingpong-secondary" id="tc-pingpong-pause" disabled>PAUSE</button>
      <button type="button" class="tc-pingpong-secondary" id="tc-pingpong-reset">RESET</button>
    </div>
    <p class="tc-pingpong-footnote">Touch or mouse supported · Drag to aim · No game save data is used</p>
  `;
  document.body.append(overlay);

  const canvas = overlay.querySelector('#tc-pingpong-canvas');
  const stage = overlay.querySelector('#tc-pingpong-stage');
  const loading = overlay.querySelector('#tc-pingpong-loading');
  const hint = overlay.querySelector('#tc-pingpong-hint');
  const status = overlay.querySelector('#tc-pingpong-status');
  const playerScoreNode = overlay.querySelector('#tc-pingpong-player-score');
  const aiScoreNode = overlay.querySelector('#tc-pingpong-ai-score');
  const serveButton = overlay.querySelector('#tc-pingpong-serve');
  const pauseButton = overlay.querySelector('#tc-pingpong-pause');
  const closeButton = overlay.querySelector('#tc-pingpong-close');
  const resetButton = overlay.querySelector('#tc-pingpong-reset');

  let renderer = null;
  let scene = null;
  let camera = null;
  let frame = 0;
  let resizeObserver = null;
  let disposed = false;
  let running = false;
  let matchOver = false;
  let lastFrame = 0;
  let playerScore = 0;
  let aiScore = 0;
  let playerX = 0;
  let aiX = 0;
  const rivalAI = createRivalAI();
  let dragging = false;
  let lastTouchAt = 0;
  const targetScore = 7;
  const ball = { x: 0, y: 1.25, z: 0, vx: 0, vy: 0, vz: 0, active: false, bounces: 0 };
  const objects = {};
  const materials = [];
  const geometries = [];

  const material = (color, roughness = .48, metalness = .08, extra = {}) => {
    const value = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    materials.push(value);
    return value;
  };
  const geometry = value => { geometries.push(value); return value; };
  const mesh = (name, geo, mat, position, parent = scene) => {
    const item = new THREE.Mesh(geo, mat);
    item.position.set(...position);
    item.castShadow = false;
    item.receiveShadow = false;
    parent.add(item);
    objects[name] = item;
    return item;
  };
  const box = (name, size, mat, position, parent = scene) =>
    mesh(name, geometry(new THREE.BoxGeometry(...size)), mat, position, parent);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas, alpha: false, antialias: true, powerPreference: 'low-power',
      stencil: false, depth: true, preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setClearColor(0x071522, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071522);
    scene.fog = new THREE.Fog(0x071522, 17, 36);
    camera = new THREE.PerspectiveCamera(43, 1, .1, 70);
    camera.position.set(0, 8.7, 12.2);
    camera.lookAt(0, .25, -.15);

    const floorMat = material(0x0d2432, .78);
    const wallMat = material(0x102535, .9);
    const trimMat = material(0x2d5365, .38, .55);
    const tableMat = material(0x087f91, .58, .12);
    const tableEdgeMat = material(0x073c50, .38, .45);
    const lineMat = material(0xe3f5f4, .42, .12, { emissive: 0x29464a, emissiveIntensity: .2 });
    const netMat = material(0xe1eeee, .85, 0, { transparent: true, opacity: .72, side: THREE.DoubleSide });
    const darkMat = material(0x07121d, .42, .42);
    const playerMat = material(0x2ce0bd, .3, .25, { emissive: 0x063d37, emissiveIntensity: .45 });
    const rivalMat = material(0xff8b76, .34, .2, { emissive: 0x3a100e, emissiveIntensity: .35 });
    const ballMat = material(0xffdf72, .25, .08, { emissive: 0x5b3900, emissiveIntensity: .24 });
    const lightMat = material(0x9edce7, .22, .12, { emissive: 0x4a9caf, emissiveIntensity: 1.15 });

    box('floor', [34, .25, 34], floorMat, [0, -1.05, -2]);
    box('back-wall', [34, 12, .35], wallMat, [0, 4.8, -12.8]);
    box('left-wall', [.35, 12, 27], wallMat, [-11.8, 4.8, -1]);
    box('right-wall', [.35, 12, 27], wallMat, [11.8, 4.8, -1]);
    box('back-trim', [24, .12, .12], trimMat, [0, 2.2, -12.55]);
    for (let i = 0; i < 7; i++) {
      const x = -8.4 + i * 2.8;
      box('wall-light-' + i, [1.2, .06, .12], lightMat, [x, 7.2, -12.52]);
    }

    // Table frame, apron, legs and braces.
    box('table-top', [7.8, .22, 13.6], tableMat, [0, 0, 0]);
    box('table-apron', [7.95, .5, .34], tableEdgeMat, [0, -.34, 6.55]);
    box('table-apron-back', [7.95, .5, .34], tableEdgeMat, [0, -.34, -6.55]);
    box('table-apron-left', [.34, .5, 13.3], tableEdgeMat, [-3.82, -.34, 0]);
    box('table-apron-right', [.34, .5, 13.3], tableEdgeMat, [3.82, -.34, 0]);
    for (const x of [-3.35, 3.35]) for (const z of [-5.7, 5.7]) {
      box('leg', [.2, 1.65, .2], darkMat, [x, -.98, z]);
      box('foot', [.56, .12, .56], trimMat, [x, -1.82, z]);
    }
    box('center-line', [.045, .012, 13.35], lineMat, [0, .118, 0]);
    for (const x of [-3.82, 3.82]) box('side-line', [.045, .014, 13.35], lineMat, [x, .12, 0]);
    for (const z of [-6.65, 6.65]) box('end-line', [7.7, .014, .045], lineMat, [0, .12, z]);
    box('net-post-left', [.16, .72, .16], trimMat, [-4.05, .42, 0]);
    box('net-post-right', [.16, .72, .16], trimMat, [4.05, .42, 0]);
    const net = box('net', [7.9, .56, .055], netMat, [0, .47, 0]);
    net.material = netMat;
    for (let x = -3.85; x <= 3.86; x += .28) {
      box('net-thread-v-' + x.toFixed(1), [.012, .54, .018], netMat, [x, .47, 0]);
    }
    for (let y = .22; y <= .74; y += .13) box('net-thread-h-' + y.toFixed(2), [7.75, .012, .018], netMat, [0, y, 0]);

    const makePaddle = (name, mat) => {
      const group = new THREE.Group();
      scene.add(group);
      const blade = new THREE.Mesh(geometry(new THREE.CylinderGeometry(.78, .78, .13, 32)), mat);
      blade.rotation.x = Math.PI / 2;
      blade.scale.set(1.08, 1, .72);
      group.add(blade);
      const handle = new THREE.Mesh(geometry(new THREE.CylinderGeometry(.16, .2, 1.05, 12)), material(0x9b6843, .68));
      handle.position.z = .52;
      group.add(handle);
      const rim = new THREE.Mesh(geometry(new THREE.TorusGeometry(.78, .045, 6, 32)), darkMat);
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1.08, .72, 1);
      rim.position.z = -.012;
      group.add(rim);
      objects[name] = group;
      return group;
    };
    const rivalPaddle = makePaddle('rival-paddle', rivalMat);
    const playerPaddle = makePaddle('player-paddle', playerMat);
    // The rival stands on the opposite end of the table, so show the reverse
    // face of its paddle and keep its handle pointing toward its own side.
    rivalPaddle.rotation.y = Math.PI;
    rivalPaddle.position.set(0, .36, -5.75);
    playerPaddle.position.set(0, .36, 5.75);
    const ballMesh = mesh('ball', geometry(new THREE.SphereGeometry(.22, 20, 14)), ballMat, [0, 1.25, 0]);
    const ballGlow = mesh('ball-glow', geometry(new THREE.SphereGeometry(.32, 12, 8)), material(0xffd76b, .3, 0, { transparent: true, opacity: .12, emissive: 0x6b4300, emissiveIntensity: .5 }), [0, 1.25, 0]);
    ballGlow.scale.setScalar(1.05);

    const ambient = new THREE.HemisphereLight(0x9ed6e8, 0x0c1a23, 1.65);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffe4bd, 2.1);
    keyLight.position.set(-5, 10, 6);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight(0x36cdb8, 32, 24, 2);
    fillLight.position.set(5, 5, 1);
    scene.add(fillLight);
    const backLight = new THREE.PointLight(0x5b8dff, 24, 22, 2);
    backLight.position.set(-5, 5, -8);
    scene.add(backLight);

    // Subtle ceiling beams and floor inlays provide depth without expensive shadows.
    for (let i = 0; i < 5; i++) {
      const x = -5 + i * 2.5;
      box('ceiling-beam-' + i, [.055, 5.5, .055], trimMat, [x, 7.2, -1.5], scene);
    }
    for (let i = 0; i < 8; i++) {
      const z = -10 + i * 2.5;
      box('floor-mark-' + i, [12, .018, .025], trimMat, [0, -.91, z]);
    }

    const updatePaddle = (paddle, x, z) => {
      paddle.position.set(clamp(x, -3.05, 3.05), .34, z);
    };
    const placeBall = () => {
      ball.x = playerX; ball.y = 1.25; ball.z = 4.95;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      ball.active = false; ball.bounces = 0;
      ballMesh.position.set(ball.x, ball.y, ball.z);
      ballGlow.position.copy(ballMesh.position);
    };
    const syncScore = () => {
      playerScoreNode.textContent = String(playerScore);
      aiScoreNode.textContent = String(aiScore);
    };
    const stopLoop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
    };
    const resetRival = () => { const fresh = createRivalAI(); Object.assign(rivalAI, fresh); aiX = 0; updatePaddle(rivalPaddle, aiX, -5.75); };
    const finishPoint = winner => {
      ball.active = false;
      running = false;
      if (winner === 'player') playerScore++; else aiScore++;
      syncScore();
      matchOver = playerScore >= targetScore || aiScore >= targetScore;
      if (matchOver) {
        status.textContent = playerScore > aiScore ? 'YOU WIN THE MATCH!' : 'RIVAL WINS THE MATCH';
        serveButton.textContent = 'PLAY AGAIN';
        pauseButton.disabled = true;
      } else {
        status.textContent = winner === 'player' ? 'POINT FOR YOU!' : 'POINT FOR RIVAL';
        serveButton.textContent = 'SERVE AGAIN';
        pauseButton.disabled = true;
      }
      placeBall();
      stopLoop();
      renderer.render(scene, camera);
    };
    const serve = () => {
      if (disposed) return;
      if (matchOver) {
        playerScore = 0; aiScore = 0; matchOver = false; syncScore(); resetRival();
      }
      if (ball.active || running) return;
      ball.x = playerX; ball.y = 1.45; ball.z = 4.95;
      ball.vx = (Math.random() - .5) * 1.3;
      ball.vy = 3.4;
      ball.vz = -7.4;
      ball.active = true;
      ball.bounces = 0;
      running = true;
      status.textContent = 'RALLY IN PROGRESS';
      serveButton.textContent = 'IN PLAY';
      pauseButton.disabled = false;
      hint.classList.add('is-hidden');
      lastFrame = 0;
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    const reset = () => {
      playerScore = 0; aiScore = 0; matchOver = false;
      running = false; resetRival();
      serveButton.textContent = 'START MATCH';
      pauseButton.textContent = 'PAUSE';
      pauseButton.disabled = true;
      status.textContent = 'READY TO SERVE';
      syncScore(); placeBall(); stopLoop();
      renderer.render(scene, camera);
      hint.classList.remove('is-hidden');
    };

    const pointerToPaddle = event => {
      const rect = stage.getBoundingClientRect();
      const normalized = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      playerX = (normalized - .5) * 6.1;
      updatePaddle(playerPaddle, playerX, 5.75);
      if (!ball.active) {
        ball.x = playerX; ballMesh.position.x = playerX; ballGlow.position.x = playerX;
      }
      if (!running) renderer.render(scene, camera);
    };
    stage.addEventListener('pointerdown', event => {
      if (event.target.closest('button')) return;
      dragging = true;
      lastTouchAt = Date.now();
      stage.setPointerCapture?.(event.pointerId);
      pointerToPaddle(event);
    });
    stage.addEventListener('pointermove', event => {
      if (!dragging) return;
      pointerToPaddle(event);
    });
    const endDrag = () => { dragging = false; };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('lostpointercapture', endDrag);

    const resize = () => {
      if (disposed || !renderer) return;
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = width < 520 ? 48 : 43;
      camera.position.set(width < 520 ? 0 : 0, width < 520 ? 9.4 : 8.7, width < 520 ? 13.8 : 12.2);
      camera.lookAt(0, .25, -.15);
      camera.updateProjectionMatrix();
      if (!running) renderer.render(scene, camera);
    };
    resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(stage);
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', resize, { passive: true });

    const tick = now => {
      frame = 0;
      if (disposed || !running || document.hidden || overlay.classList.contains('hidden')) return;
      const dt = Math.min(.033, Math.max(.001, (now - (lastFrame || now)) / 1000));
      lastFrame = now;
      const steps = Math.max(1, Math.ceil(dt / .012));
      const step = dt / steps;
      for (let i = 0; i < steps && ball.active; i++) {
        // Lightweight fixed substeps keep fast ball collisions stable on phones.
        const gravity = -8.6;
        ball.vy += gravity * step;
        ball.x += ball.vx * step;
        ball.y += ball.vy * step;
        ball.z += ball.vz * step;

        if (Math.abs(ball.x) > 3.62) {
          ball.x = Math.sign(ball.x) * 3.62;
          ball.vx *= -.86;
        }
        // Table bounce with a little speed retention and a small forward kick.
        if (ball.y <= .36 && ball.z > -6.7 && ball.z < 6.7 && ball.vy < 0) {
          ball.y = .36;
          ball.vy = Math.abs(ball.vy) * .78;
          ball.vx *= .985;
          ball.bounces++;
          if (ball.bounces > 3) {
            finishPoint(ball.z > 0 ? 'ai' : 'player');
            break;
          }
        }
        // Net collision.
        if (Math.abs(ball.z) < .12 && ball.y < .92 && ball.y > .28) {
          ball.vz *= -1;
          ball.z = Math.sign(ball.z || 1) * .13;
          ball.vy = Math.max(ball.vy, 1.15);
        }
        // Player paddle collision on the far edge of the player's half.
        if (ball.vz > 0 && ball.z > 5.35 && ball.z < 6.25 && ball.y < 1.45 && ball.y > .34) {
          if (Math.abs(ball.x - playerX) < 1.05) {
            ball.z = 5.34;
            ball.vz = -Math.max(6.2, Math.abs(ball.vz) * 1.04);
            ball.vy = 4.3 + Math.abs(playerX - ball.x) * .18;
            ball.vx += (ball.x - playerX) * 1.35;
            ball.bounces = 0;
          } else if (ball.z >= 5.85) {
            finishPoint('ai'); break;
          }
        }
        // Rival predicts the intercept, reacts with a human delay and moves with inertia.
        aiX = stepRivalAI(rivalAI, ball, step);
        updatePaddle(rivalPaddle, aiX, -5.75);
        if (ball.vz < 0 && ball.z < -5.35 && ball.z > -6.25 && ball.y < 1.45 && ball.y > .34) {
          if (Math.abs(ball.x - aiX) < .95) {
            ball.z = -5.34;
            ball.vz = Math.max(6.0, Math.abs(ball.vz) * 1.025);
            ball.vy = 3.8 + Math.random() * .5;
            ball.vx += (ball.x - aiX) * .9 + (Math.random() - .5) * .65;
            ball.bounces = 0;
          } else if (ball.z <= -5.85) {
            finishPoint('player'); break;
          }
        }
      }
      ballMesh.position.set(ball.x, ball.y, ball.z);
      ballGlow.position.copy(ballMesh.position);
      ballMesh.rotation.x += dt * 4.5;
      ballMesh.rotation.z += dt * 3.2;
      renderer.render(scene, camera);
      if (running) frame = window.requestAnimationFrame(tick);
    };

    placeBall();
    updatePaddle(playerPaddle, playerX, 5.75);
    updatePaddle(rivalPaddle, aiX, -5.75);
    resize();
    loading.classList.add('is-hidden');
    serveButton.addEventListener('click', serve);
    resetButton.addEventListener('click', reset);
    pauseButton.addEventListener('click', () => {
      if (running) {
        running = false; stopLoop(); pauseButton.textContent = 'RESUME';
        status.textContent = 'PAUSED'; serveButton.textContent = 'CONTINUE RALLY';
      } else if (ball.active) {
        running = true; pauseButton.textContent = 'PAUSE';
        status.textContent = 'RALLY IN PROGRESS'; lastFrame = 0;
        frame = window.requestAnimationFrame(tick);
      }
    });

    const onVisibility = () => {
      if (document.hidden && running) {
        running = false; stopLoop();
        pauseButton.textContent = 'RESUME';
        status.textContent = 'PAUSED · APP IN BACKGROUND';
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const onKey = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName||'')) return;
        event.preventDefault();
        playerX = clamp(playerX + (event.key === 'ArrowLeft' ? -.35 : .35), -3.05, 3.05);
        updatePaddle(playerPaddle, playerX, 5.75);
        if (!ball.active) { ball.x = playerX; ballMesh.position.x = playerX; ballGlow.position.x = playerX; }
        if (!running) renderer.render(scene, camera);
      }
    };
    document.addEventListener('keydown', onKey);

    function close() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('keydown', onKey);
      renderer?.dispose();
      geometries.forEach(item => item.dispose());
      materials.forEach(item => item.dispose());
      overlay.remove();
    }
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    closeButton.focus();
  } catch (error) {
    console.error('Ping pong preview could not initialize:', error);
    loading.textContent = '3D preview unavailable on this device.';
    loading.classList.remove('is-hidden');
  }
}
