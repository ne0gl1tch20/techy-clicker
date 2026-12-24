// Shared layered audio for short 3D cinematics. Uses the user's existing SFX volume.
export function createCinematicAudio({window,getVolume=()=>.55}){
 let context=null,master=null;const timers=new Set(),active=new Set(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const volume=()=>{try{return clamp(Number(getVolume())||0,0,1);}catch{return 0;}};
 function audio(){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext||volume()<=0)return null;context||=new AudioContext();if(!master){master=context.createGain();master.gain.value=.72;master.connect(context.destination);}if(context.state==='suspended')void context.resume();return context;}
 function tone(frequency,delay,duration,level,endFrequency=frequency,pan=0,wave='sine'){
  const ctx=audio();if(!ctx)return;const start=ctx.currentTime+delay,end=start+duration,oscillator=ctx.createOscillator(),envelope=ctx.createGain(),filter=ctx.createBiquadFilter(),panner=ctx.createStereoPanner();
  oscillator.type=wave;oscillator.frequency.setValueAtTime(Math.max(35,frequency),start);if(endFrequency!==frequency)oscillator.frequency.exponentialRampToValueAtTime(Math.max(35,endFrequency),end);
  filter.type='lowpass';filter.frequency.setValueAtTime(Math.min(9000,Math.max(500,frequency*7)),start);envelope.gain.setValueAtTime(.0001,start);envelope.gain.linearRampToValueAtTime(level*volume(),start+Math.min(.09,duration*.22));envelope.gain.exponentialRampToValueAtTime(.0001,end);panner.pan.value=clamp(pan,-1,1);
  oscillator.connect(filter);filter.connect(envelope);envelope.connect(panner);panner.connect(master);oscillator.start(start);oscillator.stop(end+.03);
  const node={oscillator,envelope,filter,panner};active.add(node);oscillator.onended=()=>{active.delete(node);try{filter.disconnect();envelope.disconnect();panner.disconnect();}catch{}};
 }
 function later(fn,delay){const id=window.setTimeout(()=>{timers.delete(id);fn();},delay);timers.add(id);}
 function stop(){for(const id of timers)window.clearTimeout(id);timers.clear();if(!context)return;const now=context.currentTime;for(const node of active){try{node.envelope.gain.cancelScheduledValues(now);node.envelope.gain.setTargetAtTime(.0001,now,.025);node.oscillator.stop(now+.14);}catch{}}}
 function playTravel(phase){
  if(phase==='launch'){tone(62,0,.9,.12,112,0);tone(118,0,.72,.07,210,-.1,'triangle');tone(440,.08,.35,.035,660,.2);tone(880,.22,.45,.018,1320,.35);tone(72,.42,.85,.075,145,0);tone(523,.58,.32,.025,784,-.2);}
  else if(phase==='cruise'){tone(92,0,2.5,.045,104,-.12);tone(184,.1,2.1,.025,196,.12);tone(660,.24,.42,.012,990,.7);tone(740,1.18,.38,.012,1110,-.7);tone(392,1.62,.8,.014,494,0);}
  else if(phase==='approach'){tone(330,0,.95,.035,220,0);tone(660,.08,.72,.018,440,.25);tone(880,.28,.6,.012,587,-.25);tone(110,.2,1,.055,68,0);}
  else if(phase==='arrival'){[523,659,784,1047].forEach((hz,i)=>tone(hz,i*.075,.48,.035,hz*1.006,(i-1.5)*.18));tone(196,0,.72,.035,294,0);}
 }
 function playWish(phase,rarity=3){
  const star=rarity>=5;
  if(phase==='charge'){[196,247,294,392,494].forEach((hz,i)=>tone(hz,i*.13,.72,.025,hz*1.08,(i-2)*.18));tone(82,0,1.25,.05,164,0);}
  else if(phase==='portal'){[330,415,523,659,830,1047].forEach((hz,i)=>tone(hz,i*.065,.58,.026,hz*1.015,(i-2.5)*.13));tone(110,0,.95,.045,220,0);}
  else if(phase==='approach'){tone(740,0,.62,.018,1175,.45);tone(587,.12,.68,.02,880,-.4);tone(147,0,.78,.035,98,0);}
  else if(phase==='explosion'){tone(42,0,.95,.16,35,0,'sawtooth');tone(58,.015,.78,.12,38,0,'triangle');tone(92,.035,.62,.075,48,-.12,'square');tone(760,0,.09,.045,180,.18,'sawtooth');tone(1450,.025,.18,.022,220,.32,'triangle');}
  else if(phase==='impact'){tone(star?98:130,0,.62,.075,star?55:72,0);tone(392,.04,.5,.035,523,-.25);tone(784,.12,.65,.025,1175,.3);[1175,1480,1760].forEach((hz,i)=>tone(hz,.16+i*.055,.34,.012,hz*1.02,(i-1)*.35));}
  else if(phase==='reveal'){const notes=star?[392,494,587,784,988,1175,1480]:rarity>=4?[330,415,494,659,830]:[294,370,494,587];notes.forEach((hz,i)=>tone(hz,i*.085,.52,star?.032:.022,hz*1.008,(i-(notes.length-1)/2)*.16));tone(147,0,.72,.035,220,0);}
  else if(phase==='summary'){[392,494,587,784,988].forEach((hz,i)=>tone(hz,i*.09,.58,.024,hz*1.004,(i-2)*.16));if(star)tone(1568,.36,.78,.02,1760,.2);}
 }
 function scheduleWishSequence(rarity=3){playWish('charge',rarity);later(()=>playWish('portal',rarity),1350);later(()=>playWish('approach',rarity),3250);later(()=>playWish('explosion',rarity),3820);}
 return {playTravel,playWish,scheduleWishSequence,stop};
}
