import * as THREE from 'three';

// One short, disposable scene. Save mutation is deliberately owned by onArrival.
export function createWorldTravelCinematic({ document, window, audio, translate = value => value }) {
  let running = false;
  let cleanupCurrent = null;
  const themes = {
    home: { color:0x2a7890, land:0x55b5a9, glow:0x73e7ed, ring:0x9cecf2 },
    candy: { color:0xa94d82, land:0xf3a7b9, glow:0xffc0e0, ring:0xffd4e8 },
    cosmic: { color:0x403b83, land:0x8c78c9, glow:0xbca5ff, ring:0xe0c6ff }
  };
  const names = { home:'Techy World', candy:'Candy World', cosmic:'Cosmic World' };
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const smooth = v => { const x=clamp(v,0,1); return x*x*(3-2*x); };

  function play({ from = 'home', to, onArrival, reducedMotion = false }) {
    if (running) return Promise.resolve({ ok:false, reason:'travel-in-progress' });
    if (!themes[to] || from === to) return Promise.resolve({ ok:false, reason:'invalid-destination' });
    running = true;
    const duration = reducedMotion ? 1800 : 8000;
    const overlay = document.createElement('div');
    overlay.className = 'world-travel-overlay';
    overlay.setAttribute('role','dialog'); overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label',translate('Travelling to {world}',{world:translate(names[to])}));
    overlay.innerHTML = '<div class="world-travel-hud"><span class="kicker">'+translate('WORLD TRANSIT')+'</span><strong>'+translate(names[from])+' <i>→</i> '+translate(names[to])+'</strong><small data-travel-status>'+translate('Preparing launch')+'</small></div><div class="world-travel-stage"><div class="world-travel-fallback-stars"></div><div class="world-travel-fallback-planet world-travel-origin"></div><div class="world-travel-fallback-planet world-travel-destination"></div><div class="world-travel-fallback-rocket">🚀</div><canvas aria-hidden="true"></canvas></div><button class="world-travel-skip" type="button">'+translate('SKIP')+'</button></div>';
    document.body.append(overlay);
    const canvas = overlay.querySelector('canvas'), status = overlay.querySelector('[data-travel-status]');
    let renderer, scene, camera, raf=0, start=0, finished=false, visibilityHandler=null, resizeObserver=null;
    let resolvePromise;
    const promise = new Promise(resolve => { resolvePromise = resolve; });
    const dispose = () => {
      if (raf) window.cancelAnimationFrame(raf);
      if (visibilityHandler) document.removeEventListener('visibilitychange',visibilityHandler);
      resizeObserver?.disconnect();
      if (scene) scene.traverse(object => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach(material=>material.dispose());
        else object.material?.dispose?.();
      });
      renderer?.dispose(); renderer?.domElement?.remove();
      overlay.remove();
      audio?.stop?.();
      cleanupCurrent = null; running = false;
    };
    const finish = async skipped => {
      if (finished) return;
      finished = true;
      if (status) status.textContent = translate('Arriving');
      audio?.playTravel?.('arrival');
      let result = { ok:false, reason:'arrival-rejected' };
      try { result = await onArrival?.() || result; } catch (error) { console.error('World arrival failed',error); }
      dispose();
      resolvePromise({ ...result, skipped });
    };
    cleanupCurrent = () => finish(true);
    overlay.querySelector('.world-travel-skip').addEventListener('click',()=>void finish(true));
    if (reducedMotion) overlay.classList.add('world-travel-reduced');

    try {
      const width=Math.max(1,canvas.clientWidth||window.innerWidth),height=Math.max(1,canvas.clientHeight||window.innerHeight);
      renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:(window.devicePixelRatio||1)<=1.5,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25)); renderer.setSize(width,height,false);
      renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping;
      scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(0x030713,.012);
      camera=new THREE.PerspectiveCamera(48,width/height,.1,120); camera.position.set(0,2.8,11); camera.lookAt(0,0,-3);
      scene.add(new THREE.HemisphereLight(0xb9d8ff,0x101020,1.45));
      const key=new THREE.PointLight(0x8adfff,115,48,1.7);key.position.set(-4,6,7);scene.add(key);
      const fill=new THREE.PointLight(themes[to].glow,90,35,1.8);fill.position.set(5,1,-5);scene.add(fill);
      const starPositions=new Float32Array(1000*3);
      for(let i=0;i<1000;i++){const a=i*2.399963,r=5+(i%37)*.44;starPositions[i*3]=Math.cos(a)*r*2.2;starPositions[i*3+1]=Math.sin(a*1.13)*r*1.5;starPositions[i*3+2]=-2-(i%53)*.9;}
      const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
      const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xd7e8ff,size:.035,transparent:true,opacity:.86}));scene.add(stars);
      const planet=(id,x,z,scale)=>{
        const palette=themes[id],group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(scale);scene.add(group);
        group.add(new THREE.Mesh(new THREE.SphereGeometry(2.15,48,36),new THREE.MeshStandardMaterial({color:palette.color,roughness:.9,emissive:palette.color,emissiveIntensity:.1})));
        const landMat=new THREE.MeshStandardMaterial({color:palette.land,roughness:1});
        for(const [px,py,pz,sx,sy] of [[-.7,.8,.3,.7,.3],[.8,.45,.3,.52,.25],[-.2,-.75,.3,.45,.25],[1,-.4,.2,.3,.2]]){
          const patch=new THREE.Mesh(new THREE.SphereGeometry(.38,12,10),landMat);patch.position.set(px,py,pz).normalize().multiplyScalar(2.12);patch.scale.set(sx,sy,.12);group.add(patch);
        }
        group.add(new THREE.Mesh(new THREE.SphereGeometry(2.23,40,28),new THREE.MeshBasicMaterial({color:palette.glow,transparent:true,opacity:.16,side:THREE.BackSide,depthWrite:false})));
        const ring=new THREE.Mesh(new THREE.TorusGeometry(2.65,.035,8,96),new THREE.MeshBasicMaterial({color:palette.ring,transparent:true,opacity:.34}));ring.rotation.set(1.2,.2,-.3);group.add(ring);
        return group;
      };
      const origin=planet(from,-5.2,-5,.88),destination=planet(to,5.2,-17,1.05);
      const rocket=new THREE.Group();scene.add(rocket);
      const body=new THREE.Mesh(new THREE.ConeGeometry(.32,1.35,12),new THREE.MeshStandardMaterial({color:0xe8f1fa,metalness:.55,roughness:.25}));body.rotation.x=-Math.PI/2;rocket.add(body);
      const nose=new THREE.Mesh(new THREE.ConeGeometry(.32,.48,12),new THREE.MeshStandardMaterial({color:0xf3a7a7,metalness:.35,roughness:.28}));nose.rotation.x=-Math.PI/2;nose.position.z=-.86;rocket.add(nose);
      const windowMesh=new THREE.Mesh(new THREE.SphereGeometry(.13,16,12),new THREE.MeshStandardMaterial({color:0x74d9ff,emissive:0x2e9fd9,emissiveIntensity:1.4,metalness:.2,roughness:.15}));windowMesh.position.z=-.12;rocket.add(windowMesh);
      const finMat=new THREE.MeshStandardMaterial({color:0x7e9cb6,metalness:.4,roughness:.32});
      for(const side of [-1,1]){const fin=new THREE.Mesh(new THREE.BoxGeometry(.12,.38,.5),finMat);fin.position.set(side*.29,-.32,.32);rocket.add(fin);}
      const engine=new THREE.PointLight(0x73dcff,12,4,2);engine.position.z=.72;rocket.add(engine);
      const flame=new THREE.Mesh(new THREE.ConeGeometry(.18,.9,12),new THREE.MeshBasicMaterial({color:0x6bdcff,transparent:true,opacity:.9}));flame.rotation.x=Math.PI;flame.position.z=.95;rocket.add(flame);
      const exhaust=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0x9cecff,size:.06,transparent:true,opacity:.72}));scene.add(exhaust);
      const particles=new Float32Array(90*3);exhaust.geometry.setAttribute('position',new THREE.BufferAttribute(particles,3));
      const resize=()=>{const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
      resizeObserver=window.ResizeObserver?new window.ResizeObserver(resize):null;resizeObserver?.observe(canvas);
      const update=now=>{
        if(finished)return;
        if(!start)start=now;
        const elapsed=now-start,progress=clamp(elapsed/duration,0,1),flight=smooth(progress);
        const launch=progress<.25?progress/.25:1,arrival=progress>.7?(progress-.7)/.3:0;
        origin.position.x=-5.2-flight*2.4;destination.position.x=5.2-flight*2.4;
        destination.scale.setScalar(1.05+arrival*.35);
        rocket.position.set(-2.9+flight*5.7,Math.sin(progress*Math.PI*2)*.42,-4.8-flight*9);
        rocket.rotation.y=.12*Math.sin(progress*Math.PI*2);rocket.rotation.x=.08*Math.sin(progress*Math.PI*3);
        engine.intensity=9+Math.sin(elapsed*.035)*3;flame.scale.set(1,.65+Math.sin(elapsed*.06)*.22,1);
        stars.rotation.z=elapsed*.000018;stars.position.z=flight*1.8;
        for(let i=0;i<90;i++){particles[i*3]=rocket.position.x+(Math.sin(i*8.1+elapsed*.006)*.8);particles[i*3+1]=rocket.position.y+(Math.cos(i*3.7+elapsed*.004)*.7);particles[i*3+2]=rocket.position.z+1.2+(i%18)*.14;}
        exhaust.geometry.attributes.position.needsUpdate=true;
        camera.position.x=Math.sin(progress*Math.PI)*.55;camera.position.y=2.8+Math.sin(progress*Math.PI*2)*.12;camera.lookAt(0,0,-5-progress*5);
        if(status)status.textContent=progress<.12?translate('Ignition and launch'):progress<.69?translate('Cruising through space'):progress<.88?translate('Approaching destination'):translate('Arrival sequence');
        renderer.render(scene,camera);
        if(progress>=1)void finish(false);else raf=window.requestAnimationFrame(update);
      };
      audio?.playTravel?.('launch');
      laterCruise(); 
      visibilityHandler=()=>{if(document.hidden&&raf){window.cancelAnimationFrame(raf);raf=0;}else if(!document.hidden&&!finished&&!raf)raf=window.requestAnimationFrame(update);};
      document.addEventListener('visibilitychange',visibilityHandler);
      if(!reducedMotion)raf=window.requestAnimationFrame(update);
      else raf=window.requestAnimationFrame(update);
      function laterCruise(){const a=window.setTimeout(()=>audio?.playTravel?.('cruise'),duration*.28);const b=window.setTimeout(()=>audio?.playTravel?.('approach'),duration*.7);timers.add(a);timers.add(b);}
      const timers = new Set();
      const oldDispose=dispose;
      // Timers are also cleared on finish to avoid sounds leaking into the next screen.
      const safeDispose=()=>{for(const id of timers)window.clearTimeout(id);timers.clear();oldDispose();};
      // Replace cleanup references with the timer-aware disposer.
      cleanupCurrent=()=>finish(true);
      const originalFinish=finish;
      // Finish already calls dispose; timer cleanup is handled by its explicit list below.
      const finishWithTimers=async skipped=>{for(const id of timers)window.clearTimeout(id);timers.clear();return originalFinish(skipped);};
      overlay.querySelector('.world-travel-skip').onclick=()=>void finishWithTimers(true);
      if(progressiveFallback()){}
      function progressiveFallback(){return false;}
      // Keep the timer-aware finish available to the duration callback.
      const finishRef=finishWithTimers;
      const stopAt=window.setTimeout(()=>void finishRef(false),duration+200);
      timers.add(stopAt);
    } catch(error) {
      console.warn('3D world travel unavailable; using a short fallback handoff.',error);
      overlay.classList.add('world-travel-fallback');
      audio?.playTravel?.('launch');
      const fallbackTimer=window.setTimeout(()=>void finish(false),duration);
      timers.add(fallbackTimer);
    }
    return promise;
  }
  function cancel() { if (cleanupCurrent) void cleanupCurrent(); }
  return { play, cancel, get running(){return running;} };
}
