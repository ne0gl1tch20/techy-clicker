// Three.js-powered, in-world Tech Core wish sequence. Wish results remain owned by core/wishes.js.
import * as THREE from 'three';
import { renderCharacterPortrait, renderPetPortrait } from './team-portraits.js';
export function createWishCinematic({ document, window, getSettings, getWorldId = () => 'home', getPerformanceProfile = () => ({tier:'balanced',ambientPixelRatio:1,particleRatio:.65,ambientFPS:24}), translate, playSound, cinematicAudio }) {
  let activeReveal = null;
  let renderer = null;
  let animationFrame = 0;
  let fallbackTimer = 0;
  let sceneCleanup = null;

  async function mountThreeScene(host, rarity, worldId) {
    let scene=null, webgl=null, observer=null, visibilityHandler=null, profileHandler=null;
    let profile=getPerformanceProfile()||{},targetFPS=profile.tier==='economy'?20:profile.tier==='high'?30:24;
    let particleRatio=Math.max(.2,Math.min(1,Number(profile.particleRatio)||.65));
    try {
      if(!host.isConnected||host.closest('.wish-reveal-backdrop')?.classList.contains('is-summary'))return;
      const themes={home:{surface:0x245c78,land:0x4b9d9c,light:0x75dcff,haze:0x24658e,ring:0x8cecff},candy:{surface:0xa94d82,land:0xf3a7b9,light:0xffc0e0,haze:0x8f3d82,ring:0xffd4e8},cosmic:{surface:0x403b83,land:0x8c78c9,light:0xbca5ff,haze:0x493b8e,ring:0xe0c6ff}};
      const theme=themes[worldId]||themes.home,glow=rarity>=5?0xffdf9a:rarity===4?theme.ring:theme.light;
      scene=new THREE.Scene();scene.background=new THREE.Color(0x02040d);scene.fog=new THREE.FogExp2(0x050817,.012);
      const camera=new THREE.PerspectiveCamera(46,1,.1,120);camera.position.set(0,.25,8.8);camera.lookAt(0,0,-3.6);
      webgl=new THREE.WebGLRenderer({alpha:false,antialias:(window.devicePixelRatio||1)<=1.5,powerPreference:'low-power'});
      webgl.setPixelRatio(Math.min(window.devicePixelRatio||1,Number(profile.ambientPixelRatio)||1));webgl.setSize(host.clientWidth||320,host.clientHeight||600);
      webgl.outputColorSpace=THREE.SRGBColorSpace;webgl.toneMapping=THREE.ACESFilmicToneMapping;webgl.toneMappingExposure=1.18;
      webgl.domElement.className='wish-three-canvas';host.prepend(webgl.domElement);renderer=webgl;
      scene.add(new THREE.HemisphereLight(0xaacaff,0x080b1a,1.15));
      const key=new THREE.PointLight(theme.light,105,35,1.8);key.position.set(-4,4,4);scene.add(key);
      const rim=new THREE.PointLight(theme.haze,135,24,1.5);rim.position.set(4,-1,-1);scene.add(rim);
      const stars=new Float32Array(1100*3);
      for(let i=0;i<1100;i++){const a=i*2.399963,r=2+(i%43)*.27;stars[i*3]=Math.cos(a)*r*2.8;stars[i*3+1]=Math.sin(a*1.17)*r*1.8;stars[i*3+2]=-1-(i%67)*.58;}
      const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.BufferAttribute(stars,3));
      const starfield=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xd9e8ff,size:.032,transparent:true,opacity:.86,depthWrite:false}));starGeo.setDrawRange(0,Math.max(180,Math.floor(1100*particleRatio)));scene.add(starfield);
      const planet=new THREE.Group();planet.position.set(0,-.05,-4.2);scene.add(planet);
      planet.add(new THREE.Mesh(new THREE.SphereGeometry(2.05,72,56),new THREE.ShaderMaterial({
        uniforms:{surface:{value:new THREE.Color(theme.surface)},land:{value:new THREE.Color(theme.land)},glow:{value:new THREE.Color(theme.light)},world:{value:worldId==='home'?0:worldId==='candy'?1:2}},
        vertexShader:`varying vec3 vPosition;varying vec3 vNormal;void main(){vPosition=position;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader:`uniform vec3 surface;uniform vec3 land;uniform vec3 glow;uniform float world;varying vec3 vPosition;varying vec3 vNormal;
          void main(){float bands=sin(vPosition.y*8.0+sin(vPosition.x*3.0)*1.8)*sin(vPosition.z*5.0+vPosition.x*2.0);
          float continents=smoothstep(-.18,.42,bands+sin(vPosition.x*5.0+vPosition.z*3.0)*.22);
          vec3 color=mix(surface,land,continents*.72);
          if(world<.5){float grid=max(step(.47,abs(fract(vPosition.x*2.5)-.5)),step(.47,abs(fract(vPosition.z*2.5)-.5)));color=mix(color,glow,grid*.36);}
          else if(world<1.5){float swirl=sin(atan(vPosition.z,vPosition.x)*5.0+vPosition.y*7.0);color=mix(color,glow,smoothstep(.48,.9,swirl)*.42);}
          else{float veins=pow(max(0.0,sin(bands*11.0+vPosition.y*5.0)),9.0);color+=glow*veins*.55;}
          float light=.34+.66*max(0.0,dot(normalize(vNormal),normalize(vec3(-.48,.72,.5))));
          float rim=pow(1.0-max(0.0,dot(normalize(vNormal),vec3(0.0,0.0,1.0))),2.6);
          gl_FragColor=vec4(color*light+glow*rim*.48,1.0);}`
      })));
      const landMat=new THREE.MeshStandardMaterial({color:theme.land,roughness:1,transparent:true,opacity:.9});
      for(const [x,y,z,sx,sy] of [[-.72,.88,.28,.66,.34],[.74,.52,.25,.52,.3],[-.15,-.72,.33,.42,.24],[.95,-.4,.2,.35,.24],[-1.05,-.22,.18,.3,.22]]){const patch=new THREE.Mesh(new THREE.SphereGeometry(.42,12,10),landMat);patch.position.set(x,y,z).normalize().multiplyScalar(2.025);patch.scale.set(sx,sy,.12);planet.add(patch);}
      const cloud=new THREE.Mesh(new THREE.SphereGeometry(2.09,48,32),new THREE.MeshStandardMaterial({color:0xe3efff,transparent:true,opacity:.1,roughness:1,depthWrite:false}));planet.add(cloud);
      planet.add(new THREE.Mesh(new THREE.SphereGeometry(2.19,48,32),new THREE.MeshBasicMaterial({color:theme.light,transparent:true,opacity:.16,side:THREE.BackSide,depthWrite:false})));
      const ring=new THREE.Mesh(new THREE.TorusGeometry(worldId==='cosmic'?2.65:2.42,worldId==='cosmic'?.075:.035,10,160),new THREE.MeshBasicMaterial({color:theme.ring,transparent:true,opacity:worldId==='home'?.2:.48,depthWrite:false}));ring.rotation.set(1.16,.12,-.25);planet.add(ring);
      const outerOrbit=new THREE.Group();planet.add(outerOrbit);
      for(let i=0;i<3;i++){const orbitRing=new THREE.Mesh(new THREE.TorusGeometry(2.72+i*.22,.009,5,120),new THREE.MeshBasicMaterial({color:i%2?theme.light:theme.ring,transparent:true,opacity:.24,depthWrite:false}));orbitRing.rotation.set(1.08+i*.12,.22*i,-.18);outerOrbit.add(orbitRing);}
      const orbitingShards=new THREE.Group();planet.add(orbitingShards);
      for(let i=0;i<9;i++){const angle=i/9*Math.PI*2,shard=new THREE.Mesh(new THREE.IcosahedronGeometry(.055+(i%3)*.018,0),new THREE.MeshStandardMaterial({color:theme.ring,emissive:theme.light,emissiveIntensity:.7,metalness:.55,roughness:.25}));shard.position.set(Math.cos(angle)*2.5,Math.sin(angle)*1.05,Math.sin(angle*2)*.22);orbitingShards.add(shard);}
      if(worldId!=='home'){const moon=new THREE.Mesh(new THREE.SphereGeometry(worldId==='candy'?.34:.27,20,16),new THREE.MeshStandardMaterial({color:worldId==='candy'?0xffc5df:0xb4a8e8}));moon.position.set(worldId==='candy'?3.45:-3.25,1.45,-.8);planet.add(moon);}
      const hit=new THREE.Vector3(-.78,.82,-2.43),from=new THREE.Vector3(-5.4,3.6,-3.3),control=new THREE.Vector3(-3.2,3.2,-2.4);
      const wish=new THREE.Group();wish.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.19,1),new THREE.MeshStandardMaterial({color:0xffffff,emissive:glow,emissiveIntensity:5,roughness:.15})));
      const halo=new THREE.Mesh(new THREE.TorusGeometry(.34,.018,8,48),new THREE.MeshBasicMaterial({color:glow,transparent:true,opacity:.9}));halo.rotation.x=Math.PI/2;wish.add(halo);wish.add(new THREE.PointLight(glow,42,8,1.6));scene.add(wish);
      const trailArray=new Float32Array(120*3),trailGeo=new THREE.BufferGeometry();trailGeo.setAttribute('position',new THREE.BufferAttribute(trailArray,3));
      const trail=new THREE.Line(trailGeo,new THREE.LineBasicMaterial({color:glow,transparent:true,opacity:.9,linewidth:2}));scene.add(trail);const trailPoints=[];
      const flash=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));flash.position.copy(hit);scene.add(flash);
      const shock=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,96),new THREE.MeshBasicMaterial({color:glow,transparent:true,opacity:0,depthWrite:false}));shock.position.copy(hit);shock.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-.38,.4,.83).normalize());scene.add(shock);
      const shockHalo=new THREE.Mesh(new THREE.TorusGeometry(.58,.012,6,96),new THREE.MeshBasicMaterial({color:theme.light,transparent:true,opacity:0,depthWrite:false}));shockHalo.position.copy(hit);shockHalo.quaternion.copy(shock.quaternion);scene.add(shockHalo);
      const portal=new THREE.Group();portal.position.copy(hit);portal.visible=false;scene.add(portal);
      for(const [radius,tube,rx,ry,rz] of [[.52,.024,0,0,0],[.72,.016,.45,.2,.1],[.94,.012,-.35,.5,-.2],[1.18,.008,.9,-.35,.28],[1.38,.006,-.72,.65,-.4]]){const gate=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,96),new THREE.MeshBasicMaterial({color:theme.ring,transparent:true,opacity:.82,depthWrite:false}));gate.rotation.set(rx,ry,rz);portal.add(gate);}
      const portalGlow=new THREE.PointLight(glow,0,8,1.5);portal.add(portalGlow);
      const portalDust=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:theme.ring,size:.035,transparent:true,opacity:0,depthWrite:false}));
      const portalDustPositions=new Float32Array(96*3);portalDust.geometry.setAttribute('position',new THREE.BufferAttribute(portalDustPositions,3));let activePortalDustCount=Math.max(20,Math.floor(96*particleRatio));portalDust.geometry.setDrawRange(0,activePortalDustCount);portal.add(portalDust);
      const count=rarity>=5?520:rarity===4?320:180,burstPositions=new Float32Array(count*3),directions=[];let activeBurstCount=Math.max(80,Math.floor(count*particleRatio));
      for(let i=0;i<count;i++){const y=1-i/(count-1)*2,r=Math.sqrt(1-y*y),a=i*2.399963;directions.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r).normalize());}
      const burstGeo=new THREE.BufferGeometry();burstGeo.setAttribute('position',new THREE.BufferAttribute(burstPositions,3));
      const burst=new THREE.Points(burstGeo,new THREE.PointsMaterial({color:glow,size:.055,transparent:true,opacity:0,depthWrite:false}));scene.add(burst);
      const clock=new THREE.Clock();let lastRenderAt=0;const smooth=v=>{const t=THREE.MathUtils.clamp(v,0,1);return t*t*(3-2*t);};
      const resize=()=>{if(!host.isConnected)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();webgl.setSize(w,h);};
      observer=window.ResizeObserver?new window.ResizeObserver(resize):null;observer?.observe(host);
      const render=now=>{
        if(!host.isConnected||renderer!==webgl)return;if(document.hidden){animationFrame=0;return;}
        const frameNow=Number.isFinite(now)?now:window.performance.now();
        if(frameNow-lastRenderAt<1000/targetFPS){animationFrame=window.requestAnimationFrame(render);return;}
        lastRenderAt=frameNow;
        const elapsed=clock.getElapsedTime(),flight=smooth(elapsed/3.9),inv=1-flight,u=flight;
        wish.position.set(inv*inv*from.x+2*inv*u*control.x+u*u*hit.x,inv*inv*from.y+2*inv*u*control.y+u*u*hit.y,inv*inv*from.z+2*inv*u*control.z+u*u*hit.z);
        wish.rotation.set(elapsed*2.4,elapsed*3.2,elapsed*1.8);wish.scale.setScalar(.7+flight*.65);
        planet.rotation.y=elapsed*.035;cloud.rotation.y=-elapsed*.048;ring.rotation.z=-.25+elapsed*.025;outerOrbit.rotation.y=-elapsed*.018;outerOrbit.rotation.x=Math.sin(elapsed*.22)*.035;key.intensity=95+Math.sin(elapsed*1.8)*8;orbitingShards.rotation.y=elapsed*.12;orbitingShards.rotation.x=Math.sin(elapsed*.3)*.08;portal.visible=elapsed>3.65;const portalProgress=THREE.MathUtils.clamp((elapsed-3.65)/.9,0,1);portal.scale.setScalar(.35+portalProgress*2.4);portal.rotation.z=-elapsed*.22;portalGlow.intensity=portal.visible?24*(1-portalProgress*.35):0;portalDust.material.opacity=portal.visible?Math.min(.8,portalProgress):0;for(let i=0;i<activePortalDustCount;i++){const a=i*2.399963+elapsed*.2,r=.55+(i%12)*.055;portalDustPositions[i*3]=Math.cos(a)*r;portalDustPositions[i*3+1]=Math.sin(a)*r;portalDustPositions[i*3+2]=Math.sin(a*2)*.12;}portalDust.geometry.attributes.position.needsUpdate=true;
        trailPoints.push(wish.position.clone());if(trailPoints.length>120)trailPoints.shift();trailArray.fill(0);trailPoints.forEach((point,index)=>point.toArray(trailArray,index*3));trailGeo.attributes.position.needsUpdate=true;trailGeo.setDrawRange(0,trailPoints.length);
        const impact=THREE.MathUtils.clamp((elapsed-3.82)/1.05,0,1),blast=smooth((elapsed-3.82)/.3);wish.visible=elapsed<3.96;
        flash.material.opacity=Math.max(0,1-impact)*.88;flash.scale.setScalar(.6+impact*8.5);shock.scale.setScalar(.2+impact*7.5);shock.material.opacity=Math.max(0,Math.sin(impact*Math.PI))*.85;shockHalo.scale.setScalar(.15+impact*9.2);shockHalo.material.opacity=Math.max(0,Math.sin(impact*Math.PI))*.42;
        for(let index=0;index<activeBurstCount;index++){const dir=directions[index];hit.clone().addScaledVector(dir,blast*(.35+(index%17)*.075)).toArray(burstPositions,index*3);}burstGeo.attributes.position.needsUpdate=true;burstGeo.setDrawRange(0,activeBurstCount);
        burst.material.opacity=Math.min(.95,blast*1.15)*(1-impact*.45);burst.material.size=.035+blast*.035;
        const approach=smooth(elapsed/3.9),retreat=smooth((elapsed-4.15)/1.05);
        const dolly=THREE.MathUtils.lerp(8.8,6.65,approach)*(1-retreat)+8.8*retreat;
        const shake=elapsed>3.82&&elapsed<4.35?1-(elapsed-3.82)/.53:0;
        camera.position.set(Math.sin(elapsed*.42)*.18+Math.sin(elapsed*65)*.07*shake,.25+Math.sin(elapsed*.7)*.12+Math.cos(elapsed*59)*.055*shake,dolly);
        camera.lookAt(hit.x*.12,hit.y*.12,-3.6);
        starfield.rotation.z=elapsed*.0015;
        webgl.render(scene,camera);animationFrame=window.requestAnimationFrame(render);
      };
      visibilityHandler=()=>{if(!document.hidden&&host.isConnected&&renderer===webgl&&!animationFrame)animationFrame=window.requestAnimationFrame(render);};
      profileHandler=event=>{profile=event.detail||getPerformanceProfile()||{};targetFPS=profile.tier==='economy'?20:profile.tier==='high'?30:24;particleRatio=Math.max(.2,Math.min(1,Number(profile.particleRatio)||.65));webgl.setPixelRatio(Math.min(window.devicePixelRatio||1,Number(profile.ambientPixelRatio)||1));starGeo.setDrawRange(0,Math.max(180,Math.floor(1100*particleRatio)));activePortalDustCount=Math.max(20,Math.floor(96*particleRatio));portalDust.geometry.setDrawRange(0,activePortalDustCount);activeBurstCount=Math.max(80,Math.floor(count*particleRatio));burstGeo.setDrawRange(0,activeBurstCount);resize();};
      window.addEventListener('techy-performance-profile',profileHandler);
      document.addEventListener('visibilitychange',visibilityHandler);render();
      host.querySelectorAll('.wish-scene-rings,.wish-scene-crystal,.wish-scene-horizon').forEach(node=>node.remove());host.classList.add('wish-three-ready');
      sceneCleanup=()=>{observer?.disconnect();if(profileHandler)window.removeEventListener('techy-performance-profile',profileHandler);if(visibilityHandler)document.removeEventListener('visibilitychange',visibilityHandler);window.cancelAnimationFrame(animationFrame);scene.traverse(object=>{object.geometry?.dispose?.();if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());else object.material?.dispose?.();});webgl.dispose();webgl.domElement.remove();if(renderer===webgl)renderer=null;};
    } catch(error) {
      observer?.disconnect();if(profileHandler)window.removeEventListener('techy-performance-profile',profileHandler);if(visibilityHandler)document.removeEventListener('visibilitychange',visibilityHandler);if(animationFrame)window.cancelAnimationFrame(animationFrame);
      scene?.traverse(object=>{object.geometry?.dispose?.();if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());else object.material?.dispose?.();});webgl?.dispose?.();webgl?.domElement?.remove?.();if(renderer===webgl)renderer=null;animationFrame=0;sceneCleanup=null;
      host.classList.remove('wish-three-ready');host.classList.add('wish-three-fallback');console.warn('3D orbital wish scene unavailable; using the CSS fallback.',error);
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
    cinematicAudio?.stop?.();
    stopScene();
    document.querySelector('.wish-reveal-backdrop')?.remove();
    activeReveal = null;
  }

  function buildCharacterCard(entry, index) {
    const isPet = entry.kind === 'pet' || Boolean(entry.pet);
    const item = isPet ? entry.pet : entry.character;
    const card = document.createElement('article');
    card.className = 'wish-reveal-card wish-card-3d rarity-' + item.rarity;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'Continue to next wish');
    card.innerHTML = '<span class="wish-card-orbit wish-card-orbit-back"></span><span class="wish-card-orbit wish-card-orbit-front"></span><span class="wish-reveal-stars">' + '★'.repeat(item.rarity) + '</span><span class="wish-reveal-portrait">' + (isPet ? renderPetPortrait(item) : renderCharacterPortrait(item)) + '</span><strong>' + translate(item.name) + '</strong><small>' + (isPet ? translate('Pet') : translate(item.role)) + '</small><span class="wish-reveal-detail">' + (entry.duplicate ? (isPet ? translate('Pet level') : 'DUPLICATE · +' + entry.fragments + ' FRAGMENTS') : (isPet ? translate('Pet') : translate('New character'))) + '</span><span class="wish-card-index">WISH ' + (index + 1) + '</span>';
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
    const summaryRarity = Math.max(...activeReveal.results.map(entry => (entry.character || entry.pet)?.rarity || 3));
    cinematicAudio?.stop?.();
    cinematicAudio?.playWish?.('summary', summaryRarity);
    playSound('summary', summaryRarity);
    overlay.classList.add('is-summary');
    overlay.querySelector('.wish-reveal-title').textContent = 'WISHES OBTAINED';
    const stage = overlay.querySelector('.wish-reveal-stage');
    overlay.querySelector('.wish-reveal-modal').insertBefore(stage, overlay.querySelector('.wish-reveal-title'));
    stage.innerHTML = '<div class="wish-summary-grid">' + activeReveal.results.map((entry, index) => {
      const isPet = entry.kind === 'pet' || Boolean(entry.pet), item = isPet ? entry.pet : entry.character;
      return '<article class="wish-summary-item wish-summary-3d rarity-' + item.rarity + '" style="--card-order:' + index + '"><span class="wish-summary-index">' + (index + 1) + '</span><span class="wish-summary-portrait">' + (isPet ? renderPetPortrait(item) : renderCharacterPortrait(item)) + '</span><strong>' + translate(item.name) + '</strong><small>' + item.rarity + '★ · ' + (isPet ? translate('Pet') : (entry.duplicate ? '+' + entry.fragments + ' fragments' : translate('New character'))) + '</small></article>';
    }).join('') + '</div>';
    overlay.querySelector('.wish-reveal-progress').textContent = activeReveal.results.length + ' rewards obtained';
    overlay.querySelector('.wish-reveal-controls').innerHTML = '<button class="buy-button" data-wish-reveal-close>CONTINUE</button>';
  }

  function revealNextWish({ keepImpact = false } = {}) {
    if (!activeReveal) return;
    const overlay = document.querySelector('.wish-reveal-backdrop');
    if (!overlay) return;
    if (activeReveal.index >= activeReveal.results.length) { showWishSummary(); return; }
    stopScene();
    const entry = activeReveal.results[activeReveal.index];
    if (!keepImpact) cinematicAudio?.stop?.();
    const revealRarity = (entry.character || entry.pet)?.rarity || 3;
    cinematicAudio?.playWish?.('reveal', revealRarity);
    playSound('reveal', revealRarity);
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

  async function startWishReveal(results, options = {}) {
    closeWishReveal();
    activeReveal = { results, index: 0, summaryShown: false };
    const worldId = options.worldId || getWorldId() || 'home';
    const worldNames = { home:translate('Techy World'), candy:translate('Candy World'), cosmic:translate('Cosmic World') };
    const worldName = (worldNames[worldId] || worldNames.home).toLocaleUpperCase();
    const overlay = document.createElement('div');
    overlay.className = 'wish-reveal-backdrop wish-cinematic wish-world-' + worldId;
    overlay.innerHTML = '<section class="wish-reveal-modal" role="dialog" aria-modal="true" aria-label="Wish reveal"><header><span class="kicker">'+worldName+' · ORBITAL WISH</span><button class="text-button" data-wish-reveal-skip>SKIP</button></header><h2 class="wish-reveal-title">A SHOOTING STAR IS APPROACHING</h2><div class="wish-reveal-progress">Tracking incoming wish…</div><div class="wish-reveal-stage"><div class="wish-three-scene" aria-hidden="true"><div class="wish-scene-rings"></div><div class="wish-scene-crystal">✦</div><div class="wish-scene-horizon"></div></div><p>Watching the wish descend toward '+worldName+'</p></div><div class="wish-reveal-controls"><span class="wish-countdown">TRACKING INCOMING STAR</span></div></section>';
    document.body.append(overlay);
    const maxRarity = Math.max(...results.map(entry => (entry.character || entry.pet)?.rarity || 3));
    cinematicAudio?.stop?.();
    cinematicAudio?.scheduleWishSequence?.(maxRarity);
    playSound('launch');
    const host = overlay.querySelector('.wish-three-scene');
    const reduceMotion = Boolean(getSettings()?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (!reduceMotion) void mountThreeScene(host, maxRarity, worldId);
    const revealDelay = reduceMotion ? 100 : 5000;
    fallbackTimer = window.setTimeout(() => {
      if (!activeReveal || activeReveal.summaryShown || !overlay.isConnected) return;
      overlay.classList.add('sky-complete');
      cinematicAudio?.stop?.();
      if (reduceMotion) cinematicAudio?.playWish?.('explosion', maxRarity);
      cinematicAudio?.playWish?.('impact', maxRarity);
      playSound('impact');
      revealNextWish({ keepImpact: true });
    }, revealDelay);
  }

  return { closeWishReveal, showWishSummary, revealNextWish, startWishReveal, getActiveWishReveal: () => activeReveal };
}
