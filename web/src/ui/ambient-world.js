import * as THREE from 'three';

const PALETTES = { winter:0xa9dfff,halloween:0xc39aff,summer:0xffd58b,spring:0xf2a9d0,autumn:0xe6a06c,newyear:0xffd98c,none:0x8bd9d2 };
const WORLD_SCENES = Object.freeze({
  home: { top:0x173d59, bottom:0x071522, accent:0x62d9df, particle:0x9be8f2 },
  candy: { top:0x8d4e86, bottom:0x281b49, accent:0xffb7d5, particle:0xffd5eb },
  cosmic: { top:0x443d91, bottom:0x090d2b, accent:0x9b9aff, particle:0xd1d0ff }
});
const PAGE_SCENES = Object.freeze({
  home:'sky', shop:'shop', team:'team', worlds:'portal',
  achievements:'showcase', stats:'dashboard', 'save-rank':'showcase',
  wishes:'portal', events:'showcase', notifications:'dashboard',
  more:'dashboard', settings:'dashboard', profile:'dashboard',
  slots:'dashboard', music:'studio', minigames:'studio',
  changelog:'dashboard', about:'dashboard', licenses:'dashboard',
  developer:'studio'
});
export function resolveAmbientScene(worldId='home', page='home') {
  return { ...(WORLD_SCENES[worldId] || WORLD_SCENES.home), mode:PAGE_SCENES[page] || 'dashboard' };
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function clockOf(settings) {
  if(settings?.ambientTimeMode==='manual') {
    const m=String(settings.ambientManualTime||'').match(/^([01][0-9]|2[0-3]):([0-5][0-9])$/);
    if(m)return Number(m[1])+Number(m[2])/60;
  }
  const d=new Date();
  return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
}
function daylightAt(hour){return clamp((Math.cos((hour-12)*Math.PI/12)+1)/2,0,1);}
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{
      uDay:{value:.5},uSeason:{value:new THREE.Color(PALETTES.none)},
      uWorldTop:{value:new THREE.Color(WORLD_SCENES.home.top)},
      uWorldBottom:{value:new THREE.Color(WORLD_SCENES.home.bottom)}
    },
    vertexShader:`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float uDay;uniform vec3 uSeason;uniform vec3 uWorldTop;uniform vec3 uWorldBottom;varying vec3 vDir;void main(){float h=clamp(normalize(vDir).y*.5+.5,0.0,1.0);vec3 night=mix(uWorldBottom,uWorldBottom*.62,h);vec3 day=mix(uWorldBottom,uWorldTop,h);vec3 c=mix(night,day,uDay);float glow=pow(1.0-abs(h-.48)*2.0,3.0);c=mix(c,uSeason,glow*(.08+.08*(1.0-uDay)));gl_FragColor=vec4(c,1.0);}`
  });
}
function buildPageLandmarks(scene) {
  const group=new THREE.Group();
  const material=(color,opacity=.7)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.22,metalness:.28,roughness:.5,transparent:opacity<1,opacity});
  const add=(geometry,mat,position,rotation,mode)=>{
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.position.set(...position);
    if(rotation)mesh.rotation.set(...rotation);
    mesh.userData.scene=mode;
    group.add(mesh);
  };
  for(let i=0;i<5;i++){
    const x=(i-2)*2.25;
    add(new THREE.BoxGeometry(1.25,2.2+(i%3)*.65,.38),material(0x62d9df,.48),[x,-1.9,-12-Math.abs(i-2)*.7],[0,0,i%2?.08:-.08],'shop');
  }
  for(let i=0;i<3;i++){
    add(new THREE.IcosahedronGeometry(.62+i*.12,1),material(0xffb7d5),[(i-1)*2.3,.2+i*.45,-11],[.2*i,.35*i,0],'team');
  }
  add(new THREE.TorusGeometry(2.45,.11,8,72),material(0x9b9aff,.8),[0,.1,-12],null,'portal');
  for(let i=0;i<4;i++){
    add(new THREE.BoxGeometry(1.05,.7+i*.48,.55),material(0xffd58b),[(i-1.5)*1.35,-2.2+i*.05,-12],null,'showcase');
  }
  for(let i=0;i<4;i++){
    add(new THREE.BoxGeometry(.08,1.1,.08),material(0x9b9aff,.58),[(i-1.5)*1.3,.2,-13],[0,0,i%2?.14:-.14],'dashboard');
  }
  for(let i=0;i<3;i++){
    add(new THREE.TorusGeometry(.9+i*.48,.025,5,64),material(0x62d9df,.5),[0,0,-13-i],[.9,.4*i,0],'studio');
  }
  scene.add(group);
  return group;
}
function buildWorld() {
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,1,.1,100);
  camera.position.set(0,0,7);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(42,32,20),skyMaterial()));
  const starsGeo=new THREE.BufferGeometry(),starPos=new Float32Array(360*3);
  for(let i=0;i<360;i++){
    const y=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.sqrt(1-y*y)*34;
    starPos[i*3]=Math.cos(a)*r;starPos[i*3+1]=y*34;starPos[i*3+2]=Math.sin(a)*r-12;
  }
  starsGeo.setAttribute('position',new THREE.BufferAttribute(starPos,3));
  const stars=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xd7e8ff,size:.1,transparent:true,opacity:.76}));
  scene.add(stars);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(.62,24,16),new THREE.MeshBasicMaterial({color:0xffdfaa}));
  const moon=new THREE.Mesh(new THREE.SphereGeometry(.43,24,16),new THREE.MeshBasicMaterial({color:0xc9ddff}));
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.9,.018,5,80),new THREE.MeshBasicMaterial({color:0x9bc9ee,transparent:true,opacity:.22}));
  scene.add(sun,moon,halo);
  const orbit=new THREE.Group();
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.3+i*.43,.009,4,100),new THREE.MeshBasicMaterial({color:0x8cb8d0,transparent:true,opacity:.11}));
    ring.rotation.set(.78+i*.12,i*.4,0);orbit.add(ring);
  }
  scene.add(orbit);
  const pos=new Float32Array(84*3),seeds=[];
  for(let i=0;i<84;i++){
    pos[i*3]=(Math.random()-.5)*15;pos[i*3+1]=(Math.random()-.5)*9;pos[i*3+2]=-2-Math.random()*18;
    seeds.push({speed:.12+Math.random()*.25,drift:(Math.random()-.5)*.2,phase:Math.random()*6.28});
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const particles=new THREE.Points(geo,new THREE.PointsMaterial({color:PALETTES.none,size:.075,transparent:true,opacity:.5,depthWrite:false}));
  scene.add(particles);
  const pageProps=buildPageLandmarks(scene);
  const hemi=new THREE.HemisphereLight(0x9bc8ec,0x101522,1),key=new THREE.DirectionalLight(0xffe4bd,1.2);
  key.position.set(-4,5,3);scene.add(hemi,key);
  return{scene,camera,stars,sun,moon,halo,orbit,particles,geo,pos,seeds,hemi,key,pageProps};
}
export function createAmbientWorld({document,window,getSettings,getSeasonalEvent,getWorldId=()=> 'home',getPage=()=> 'home'}) {
  let renderer=null,world=null,frame=0,started=false,elapsed=0,lastFrame=0,timer=0,lastSeason='',preview=null;
  const reduced=()=>!!(getSettings()?.reducedMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const update=()=>{
    if(!world)return;
    const settings=getSettings()||{},hour=clockOf(settings),day=daylightAt(hour),season=getSeasonalEvent?.()?.id||'none';
    const color=new THREE.Color(PALETTES[season]||PALETTES.none);
    const scene=resolveAmbientScene(preview?.worldId||getWorldId(),preview?.page||getPage());
    const sky=world.scene.children[0].material;
    sky.uniforms.uDay.value=day;sky.uniforms.uSeason.value.copy(color);
    sky.uniforms.uWorldTop.value.setHex(scene.top);sky.uniforms.uWorldBottom.value.setHex(scene.bottom);
    world.pageProps.children.forEach(item=>{
      item.visible=item.userData.scene===scene.mode;
      if(item.material?.color){item.material.color.setHex(scene.accent);item.material.emissive.setHex(scene.accent);}
    });
    world.stars.visible=scene.mode==='sky'||scene.mode==='portal';
    world.sun.visible=scene.mode==='sky'&&day>.08;
    world.moon.visible=scene.mode==='sky'&&day<.72;
    world.halo.visible=scene.mode==='sky'&&day>.12;
    world.orbit.visible=scene.mode==='portal'||scene.mode==='sky';
    world.sun.position.set(Math.cos((hour-6)/24*Math.PI*2)*14,Math.sin((hour-6)/24*Math.PI*2)*5.5,-24);
    world.moon.position.set(-world.sun.position.x,-world.sun.position.y,-23);
    world.halo.position.copy(world.sun.position);
    world.hemi.intensity=.4+day*.9;world.key.intensity=.25+day*1.2;
    world.key.color.set(day>.45?0xffe5c2:0x9dbdff);
    world.particles.material.color.setHex(scene.particle);
    world.particles.material.opacity=season==='none'?.22:.58;
    if(lastSeason!==season){lastSeason=season;document.body.dataset.ambientSeason=season;}
    document.body.classList.toggle('ambient-world-disabled',settings.ambientEnabled===false&&!preview);
  };
  const resize=()=>{
    if(!renderer||!world)return;
    renderer.setSize(Math.max(1,window.innerWidth),Math.max(1,window.innerHeight),false);
    world.camera.aspect=window.innerWidth/Math.max(1,window.innerHeight);
    world.camera.updateProjectionMatrix();
  };
  const draw=now=>{
    frame=0;
    if(!renderer||!world||document.hidden||(getSettings()?.ambientEnabled===false&&!preview))return;
    const dt=Math.min(.05,Math.max(0,(now-(lastFrame||now))/1000));lastFrame=now;
    if(!reduced())elapsed+=dt;
    world.orbit.rotation.y=elapsed*.018;world.stars.rotation.y=elapsed*.0015;
    if(!reduced()){
      const attr=world.geo.attributes.position;
      for(let i=0;i<world.seeds.length;i++){
        const seed=world.seeds[i],p=i*3;
        world.pos[p+1]-=seed.speed*dt;
        world.pos[p]+=Math.sin(elapsed*.28+seed.phase)*seed.drift*dt;
        if(world.pos[p+1]<-5)world.pos[p+1]=5;
      }
      attr.needsUpdate=true;
    }
    renderer.render(world.scene,world.camera);
    if(!reduced())frame=window.requestAnimationFrame(draw);
  };
  const start=()=>{
    if(started||(getSettings()?.ambientEnabled===false&&!preview))return;
    started=true;
    try{
      const canvas=document.createElement('canvas'),veil=document.createElement('div');
      canvas.className='ambient-world-canvas';canvas.setAttribute('aria-hidden','true');
      veil.className='ambient-world-vignette';veil.setAttribute('aria-hidden','true');
      document.body.prepend(canvas);document.body.insertBefore(veil,canvas.nextSibling);
      renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));renderer.setClearColor(0,0);
      world=buildWorld();resize();update();
      if(reduced())renderer.render(world.scene,world.camera);
      else frame=window.requestAnimationFrame(draw);
      window.addEventListener('resize',resize,{passive:true});
      timer=window.setInterval(update,60000);
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden){window.cancelAnimationFrame(frame);frame=0;}
        else{lastFrame=0;update();if(reduced())renderer.render(world.scene,world.camera);else frame=window.requestAnimationFrame(draw);}
      });
    }catch(error){
      console.warn('Ambient background unavailable; keeping the existing interface.',error);
      renderer?.dispose();renderer=null;started=false;
      document.querySelectorAll('.ambient-world-canvas,.ambient-world-vignette').forEach(node=>node.remove());
    }
  };
  const refresh=()=>{
    if(getSettings()?.ambientEnabled===false&&!preview){
      document.body.classList.add('ambient-world-disabled');window.cancelAnimationFrame(frame);frame=0;return;
    }
    start();update();resize();
    if(renderer&&world){if(reduced())renderer.render(world.scene,world.camera);else if(!frame&&!document.hidden)frame=window.requestAnimationFrame(draw);}
  };
  const renderNow=()=>{
    if(!renderer||!world)return;
    update();
    if(reduced())renderer.render(world.scene,world.camera);
    else if(!frame&&!document.hidden)frame=window.requestAnimationFrame(draw);
  };
  return{
    start,refresh,
    setPreview(value){
      preview=value&&typeof value==='object'?{worldId:value.worldId||'home',page:value.page||'home'}:null;
      if(preview)start();
      renderNow();
    },
    clearPreview(){preview=null;renderNow();},
    dispose(){
      window.cancelAnimationFrame(frame);window.clearInterval(timer);
      if(world)world.scene.traverse(node=>{
        node.geometry?.dispose();
        if(Array.isArray(node.material))node.material.forEach(material=>material.dispose());
        else node.material?.dispose();
      });
      renderer?.dispose();renderer=null;world=null;started=false;
      document.querySelectorAll('.ambient-world-canvas,.ambient-world-vignette').forEach(node=>node.remove());
    }
  };
}
