import * as THREE from 'three';

export function getNewYearCountdownSchedule(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const inNewYearSeason = (month === 11 && day >= 26) || (month === 0 && day <= 5);
  const startImmediately = month === 0 && day <= 5;
  return {
    startImmediately,
    targetTime: startImmediately ? now.getTime() : new Date(now.getFullYear()+1,0,1,0,0,0,0).getTime(),
    seasonEndTime: inNewYearSeason ? new Date(startImmediately ? year : year + 1, 0, 6, 0, 0, 0, 0).getTime() : 0
  };
}

export function createNewYearCountdown({ document, window, translate = value => value, getReducedMotion = () => false }) {
  let overlay = null, renderer = null, scene = null, camera = null, frame = 0, targetTime = 0, seasonEndTime = 0, audioContext = null, fired = false, resizeHandler = null, lastBeepSecond = -1;
  const fireworks = [];
  const celebrationTimers = [];
  const random = (min,max) => min + Math.random() * (max-min);
  const createAudio = () => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audioContext ||= new AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume();
    return audioContext;
  };
  const launchSound = (delay = 0) => {
    const ctx = createAudio();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const master = ctx.createGain();
    master.gain.setValueAtTime(.0001,start);
    master.gain.exponentialRampToValueAtTime(.18,start+.035);
    master.gain.exponentialRampToValueAtTime(.0001,start+1.8);
    master.connect(ctx.destination);
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(170,start); osc.frequency.exponentialRampToValueAtTime(720,start+.34);
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(1800,start); filter.frequency.exponentialRampToValueAtTime(420,start+1.7);
    osc.connect(filter); filter.connect(master); osc.start(start); osc.stop(start+1.85);
    const buffer = ctx.createBuffer(1,Math.floor(ctx.sampleRate*.9),ctx.sampleRate), data = buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.2);
    const noise = ctx.createBufferSource(), noiseFilter = ctx.createBiquadFilter(), noiseGain = ctx.createGain();
    noise.buffer=buffer; noiseFilter.type='lowpass'; noiseFilter.frequency.value=2600;
    noiseGain.gain.setValueAtTime(.0001,start+.28); noiseGain.gain.exponentialRampToValueAtTime(.34,start+.36); noiseGain.gain.exponentialRampToValueAtTime(.0001,start+1.18);
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(master); noise.start(start+.28); noise.stop(start+1.2);
  };
  const countdownBeep = (finalBeep = false) => {
    const ctx = createAudio();
    if (!ctx) return;
    const start = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(finalBeep ? 1320 : 880, start);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(.14, start + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, start + .13);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + .14);
  };
  const format = seconds => {
    const value=Math.max(0,Math.ceil(seconds));
    return [Math.floor(value/3600),Math.floor(value%3600/60),value%60].map(v=>String(v).padStart(2,'0')).join(':');
  };
  function burst() {
    if(!scene||getReducedMotion()) return;
    const count=150, positions=new Float32Array(count*3), velocities=[];
    for(let i=0;i<count;i++){
      const theta=Math.random()*Math.PI*2, phi=Math.acos(random(-1,1)), speed=random(1.5,5.4);
      positions[i*3]=0;positions[i*3+1]=0;positions[i*3+2]=0;
      velocities.push(new THREE.Vector3(Math.sin(phi)*Math.cos(theta)*speed,Math.cos(phi)*speed,Math.sin(phi)*Math.sin(theta)*speed));
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const color=new THREE.Color().setHSL(Math.random(),.92,.62);
    const material=new THREE.PointsMaterial({color,size:random(.045,.085),transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false});
    const points=new THREE.Points(geometry,material);points.position.set(random(-6,6),random(1,5),random(-2,2));scene.add(points);
    fireworks.push({points,velocities,age:0,life:random(1.5,2.5)});
  }
  function celebrate() {
    if(fired)return;fired=true;
    const title=overlay.querySelector('.tc-newyear-title'), message=overlay.querySelector('.tc-newyear-message'), clock=overlay.querySelector('.tc-newyear-clock');
    clock.hidden=true;title.textContent=translate('Happy New Year!')+' 🎆';
    message.textContent=translate('A fresh year, a fresh save of memories, and another chance to build something wonderful. Thank you for growing with Techy Clicker!');
    overlay.classList.add('is-celebrating');
    // Keep fireworks running throughout the New Year event, then dismiss the overlay at its local end.
    for(let i=0;i<24;i++){
      const timer=window.setTimeout(()=>{
        if(!overlay)return;
        burst();
        if(i%4===0)launchSound();
      },i*650);
      celebrationTimers.push(timer);
    }
    if(seasonEndTime>Date.now()) celebrationTimers.push(window.setTimeout(close,seasonEndTime-Date.now()));
  }
  function close() {
    if(frame)window.cancelAnimationFrame(frame);frame=0;
    celebrationTimers.forEach(timer=>window.clearTimeout(timer));celebrationTimers.length=0;
    lastBeepSecond=-1;seasonEndTime=0;
    if(resizeHandler){window.removeEventListener('resize',resizeHandler);resizeHandler=null;}
    if(renderer){renderer.dispose();renderer.domElement.remove();renderer=null;}
    scene?.traverse(object=>{object.geometry?.dispose?.();if(object.material){if(Array.isArray(object.material))object.material.forEach(m=>m.dispose());else object.material.dispose();}});
    scene=null;camera=null;fireworks.length=0;overlay?.remove();overlay=null;fired=false;
  }
  function renderFrame(now) {
    if(!overlay||!renderer)return;
    const remaining=(targetTime-Date.now())/1000;
    if(!fired) overlay.querySelector('.tc-newyear-clock').textContent=format(remaining);
    const countdownSecond=Math.ceil(remaining);
    if(!fired&&countdownSecond>0&&countdownSecond<=10&&countdownSecond!==lastBeepSecond){
      lastBeepSecond=countdownSecond;
      countdownBeep(countdownSecond===1);
    }
    if(remaining<=0){if(!fired)celebrate();}
    if(scene){
      const dt=Math.min(.05,Math.max(.001,(now-(renderFrame.last||now))/1000));renderFrame.last=now;
      for(let i=fireworks.length-1;i>=0;i--){
        const item=fireworks[i];item.age+=dt;const attr=item.points.geometry.attributes.position;
        for(let j=0;j<item.velocities.length;j++){const v=item.velocities[j];v.y-=2.2*dt;attr.array[j*3]+=v.x*dt;attr.array[j*3+1]+=v.y*dt;attr.array[j*3+2]+=v.z*dt;}
        attr.needsUpdate=true;item.points.material.opacity=Math.max(0,1-item.age/item.life);
        if(item.age>=item.life){scene.remove(item.points);item.points.geometry.dispose();item.points.material.dispose();fireworks.splice(i,1);}
      }
      renderer.render(scene,camera);
      if(fired&&fireworks.length<3&&!getReducedMotion()&&Math.random()<.12)burst();
    }
    frame=window.requestAnimationFrame(renderFrame);
  }
  function open(durationSeconds=null) {
    close();fired=false;
    const now=new Date();
    const schedule=getNewYearCountdownSchedule(now);
    const alreadyNewYear=durationSeconds===null&&schedule.startImmediately;
    targetTime=durationSeconds===null?schedule.targetTime:Date.now()+Math.max(1,durationSeconds)*1000;
    seasonEndTime=durationSeconds===null?schedule.seasonEndTime:0;
    overlay=document.createElement('section');overlay.className='tc-newyear-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',translate('Happy New Year!'));
    const canvasHost=document.createElement('div');canvasHost.className='tc-newyear-canvas';
    const content=document.createElement('div');content.className='tc-newyear-content';
    const kicker=document.createElement('p');kicker.className='tc-newyear-kicker';kicker.textContent=translate('A LITTLE HOLIDAY MESSAGE');
    const title=document.createElement('h1');title.className='tc-newyear-title';title.textContent=translate('New Year Countdown');
    const clock=document.createElement('div');clock.className='tc-newyear-clock';clock.textContent=format((targetTime-Date.now())/1000);
    const message=document.createElement('p');message.className='tc-newyear-message';message.textContent=translate('A fresh year, a fresh save of memories, and another chance to build something wonderful. Thank you for growing with Techy Clicker!');
    const closeButton=document.createElement('button');closeButton.type='button';closeButton.className='tc-newyear-close';closeButton.textContent=translate('LET’S PLAY');closeButton.addEventListener('click',close);
    content.append(kicker,title,clock,message,closeButton);overlay.append(canvasHost,content);document.body.append(overlay);
    try{
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(window.innerWidth,window.innerHeight);canvasHost.append(renderer.domElement);
      scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x050a19,.035);camera=new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,.1,100);camera.position.set(0,1.5,17);
      scene.add(new THREE.AmbientLight(0x8baaff,1.1));
      const starPositions=new Float32Array(900*3);for(let i=0;i<900;i++){starPositions[i*3]=random(-22,22);starPositions[i*3+1]=random(-12,12);starPositions[i*3+2]=random(-18,8);}
      const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
      scene.add(new THREE.Points(starGeometry,new THREE.PointsMaterial({color:0xbddaff,size:.035,transparent:true,opacity:.8})));
      resizeHandler=()=>{if(!renderer||!camera)return;renderer.setSize(window.innerWidth,window.innerHeight);camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();};
      window.addEventListener('resize',resizeHandler);
    }catch(error){canvasHost.textContent='';console.warn('New Year 3D scene unavailable',error);}
    createAudio();
    if(durationSeconds===null&&targetTime-Date.now()>86400000)clock.textContent='24:00:00';
    if(alreadyNewYear) celebrate();
    frame=window.requestAnimationFrame(renderFrame);closeButton.focus();
  }
  document.getElementById('newyear-countdown-launcher')?.addEventListener('click',()=>open());
  window.addEventListener('newyear-countdown-test',()=>open(10));
  return { open, openTest:seconds=>open(Number.isFinite(seconds)?seconds:10), close };
}
