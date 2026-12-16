import * as THREE from 'three';

const THEMES = {
  'gem-rush': { bg:0x071b28, fog:0x071b28, accent:0x55e6d1, secondary:0x5c8cff, kind:'crystals' },
  'number-sprint': { bg:0x11142d, fog:0x11142d, accent:0x70d7ff, secondary:0x9c8cff, kind:'numbers' },
  'reaction-strike': { bg:0x1b101f, fog:0x1b101f, accent:0xffca72, secondary:0xff658b, kind:'reactor' },
  'memory-grid': { bg:0x0b1728, fog:0x0b1728, accent:0x65e6d5, secondary:0x8a9cff, kind:'grid' },
  'crystal-breaker': { bg:0x10162b, fog:0x10162b, accent:0x8bdcff, secondary:0xb38cff, kind:'fall' },
  'circuit-connect': { bg:0x071b1a, fog:0x071b1a, accent:0x63edbd, secondary:0x68aaff, kind:'circuit' },
  'factory-flow': { bg:0x1a1712, fog:0x1a1712, accent:0xffc66e, secondary:0x7ad6bd, kind:'factory' },
  'signal-sequence': { bg:0x101426, fog:0x101426, accent:0x8e9dff, secondary:0x68e2d1, kind:'signals' },
  'data-sort': { bg:0x101a24, fog:0x101a24, accent:0x68d8f2, secondary:0xffc46f, kind:'data' },
  'core-keeper': { bg:0x111827, fog:0x111827, accent:0x7ee4d0, secondary:0x9a8cff, kind:'maze' }
};

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness:0.38, metalness:0.35, emissive:color, emissiveIntensity:0.18, ...options });
}

export async function createMinigameScene(container, gameId, { reducedMotion = false } = {}) {
  const theme = THEMES[gameId] || THEMES['gem-rush'];
  const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:false, powerPreference:'low-power', stencil:false, depth:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.setSize(Math.max(1,container.clientWidth), Math.max(1,container.clientHeight), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.className = 'minigame-three-canvas';
  renderer.domElement.setAttribute('aria-hidden','true');
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = null;
  scene.fog = new THREE.FogExp2(theme.fog, 0.052);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 4.8, 10.8);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xc8e8ff, 0x14202d, 1.45));
  const key = new THREE.PointLight(theme.accent, 34, 22);
  key.position.set(-3, 5, 4); scene.add(key);
  const rim = new THREE.PointLight(theme.secondary, 25, 20);
  rim.position.set(4, 2, -3); scene.add(rim);

  const root = new THREE.Group(); scene.add(root);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), material(theme.bg, { roughness:0.92, metalness:0.05, emissiveIntensity:0.08 }));
  floor.rotation.x = -Math.PI/2; floor.position.y = -1.18; root.add(floor);
  const accentMat = material(theme.accent);
  const secondaryMat = material(theme.secondary);
  const darkMat = material(0x1a2938, { roughness:0.62, metalness:0.5, emissiveIntensity:0.04 });
  const glowMat = new THREE.MeshBasicMaterial({ color:theme.accent, transparent:true, opacity:0.42 });
  const animated = [];
  const add = (geometry, mat, position, scale = 1, spin = 0.25) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(...position);
    if (typeof scale === 'number') mesh.scale.setScalar(scale); else mesh.scale.set(...scale);
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.spin = spin;
    root.add(mesh); animated.push(mesh); return mesh;
  };
  const box = new THREE.BoxGeometry(1,1,1);
  const sphere = new THREE.IcosahedronGeometry(0.72,1);
  const torus = new THREE.TorusGeometry(1.05,0.035,8,64);
  const octa = new THREE.OctahedronGeometry(0.82,0);
  const count = 22;
  for (let i=0;i<count;i++) {
    const x = (Math.random()-0.5)*12, z = (Math.random()-0.5)*9;
    add(new THREE.IcosahedronGeometry(0.035+Math.random()*0.035,0), glowMat, [x,-0.15+Math.random()*3,z], 1, 0.04);
  }

  const kind = theme.kind;
  if (kind === 'crystals' || kind === 'fall') {
    for(let i=0;i<9;i++) {
      const mesh=add(octa, i%3===0?secondaryMat:accentMat, [((i%3)-1)*2.5, -0.1+(i%4)*0.32, -2.2-Math.floor(i/3)*1.65], 0.62+(i%3)*0.12, 0.3+i*0.025);
      mesh.rotation.set(0.25*i,0.4*i,0.18*i);
    }
    for(let i=0;i<4;i++) {
      const ring=add(torus, glowMat, [((i%2)-0.5)*5, -0.78, -i*1.5], 1, 0.03);
      ring.rotation.x=Math.PI/2;
    }
  } else if (kind === 'numbers' || kind === 'data') {
    for(let i=0;i<7;i++) {
      const tile=add(box, i%2?accentMat:secondaryMat, [((i%4)-1.5)*2.15, 0.25+(i%3)*0.4, -1.5-Math.floor(i/4)*2.1], [1.12,0.16,1.12], 0.12);
      tile.rotation.y=(i%2)*0.12;
    }
    for(let i=0;i<5;i++) add(octa, i%2?secondaryMat:accentMat, [((i%5)-2)*1.8, 1.35, -3.4], 0.25, 0.45);
  } else if (kind === 'reactor') {
    const core=add(sphere, accentMat, [0,0.15,-1.6], 1.2, 0.12);
    core.material=accentMat.clone(); core.material.emissiveIntensity=1.1;
    for(let i=0;i<4;i++){const ring=add(torus,i%2?secondaryMat:accentMat,[0,0.15,-1.6],1.35+i*0.3,0.18);ring.rotation.set(0.5+i*0.4,0.3+i*0.2,0.2);}
  } else if (kind === 'grid' || kind === 'maze') {
    for(let r=0;r<4;r++) for(let c=0;c<5;c++) {
      const tile=add(box, (r+c)%4===0?secondaryMat:darkMat, [(c-2)*1.18,-0.45+(r%2)*0.05,-r*1.1-0.8], [1.02,0.12,0.94], 0.025);
      if((r+c)%4===0) tile.material=glowMat;
    }
    if(kind==='maze') for(let i=0;i<7;i++) add(box, darkMat, [((i%4)-1.5)*1.15,0.05,-Math.floor(i/4)*1.4-1], [0.18,0.9,0.85],0.02);
  } else if (kind === 'circuit') {
    for(let i=0;i<5;i++) {
      const x=(i-2)*1.65;
      const node=add(sphere,i%2?secondaryMat:accentMat,[x,0.1,-1.6],0.26,0.15);
      const wire=add(box,glowMat,[x+0.82,-0.02,-1.6],[1.45,0.055,0.09],0.01); wire.rotation.y=0;
      node.userData.pulse=true;
    }
  } else if (kind === 'factory') {
    for(let i=0;i<6;i++) {
      const belt=add(box,darkMat,[0,-0.45,-i*1.25-0.6],[5.5,0.12,0.9],0.01);
      belt.material=darkMat;
      for(let lane=0;lane<3;lane++) add(box,lane===1?accentMat:secondaryMat,[(lane-1)*1.55,0.08,-i*1.25-0.6],[0.45,0.28,0.45],0.12);
    }
  } else if (kind === 'signals') {
    for(let i=0;i<4;i++) {
      const orb=add(sphere,i%2?secondaryMat:accentMat,[(i-1.5)*2.05,0.3,-2],0.48,0.35);
      orb.userData.pulse=true;
      const halo=add(torus,glowMat,[(i-1.5)*2.05,0.3,-2],0.72,0.08); halo.rotation.x=Math.PI/2;
    }
  }

  const resize = () => {
    if (!container.isConnected) return;
    const width=Math.max(1,container.clientWidth), height=Math.max(1,container.clientHeight);
    camera.aspect=width/height; camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  };
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  let frame=0, disposed=false, last=0, pulse=0;
  const animate = now => {
    if(disposed) return;
    frame=requestAnimationFrame(animate);
    if(document.hidden) return;
    const delta=Math.min(0.04,Math.max(0,(now-last)/1000)); last=now;
    if(!reducedMotion) {
      const t=now*0.001;
      root.rotation.y=Math.sin(t*0.18)*0.045;
      for(const mesh of animated) {
        mesh.rotation.y += mesh.userData.spin*delta;
        if(mesh.userData.pulse) mesh.scale.setScalar(0.92+Math.sin(t*2.2+mesh.position.x)*0.12+pulse*0.18);
        else mesh.position.y=mesh.userData.baseY+Math.sin(t*1.1+mesh.position.x)*0.045;
      }
      pulse=Math.max(0,pulse-delta*1.8);
    }
    renderer.render(scene,camera);
  };
  const onPointer = () => { pulse=1; key.intensity=44; };
  const onVisibility = () => { if(!document.hidden){last=performance.now();renderer.render(scene,camera);} };
  container.addEventListener('pointerdown',onPointer,{passive:true});
  document.addEventListener('visibilitychange',onVisibility);
  resize();
  renderer.render(scene,camera);
  if(!reducedMotion) frame=requestAnimationFrame(animate);
  return {
    pulse:()=>{pulse=1;},
    dispose() {
      if(disposed)return; disposed=true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      container.removeEventListener('pointerdown',onPointer);
      document.removeEventListener('visibilitychange',onVisibility);
      root.traverse(object=>{if(object.isMesh){object.geometry.dispose();if(Array.isArray(object.material))object.material.forEach(m=>m.dispose());else object.material.dispose();}});
      floor.geometry.dispose(); floor.material.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove();
    }
  };
}
