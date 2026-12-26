// Adaptive visual workload controller. Browser APIs are hints, not hardware truth.
// Android native metrics are optional; unavailable sensors never block gameplay.
export const PERFORMANCE_PROFILES = Object.freeze({
  economy: Object.freeze({ tier:'economy', stageFPS:20, stageResolution:1, ambientPixelRatio:.75, ambientFPS:20, particleRatio:.25 }),
  balanced: Object.freeze({ tier:'balanced', stageFPS:30, stageResolution:1.25, ambientPixelRatio:1, ambientFPS:30, particleRatio:.65 }),
  high: Object.freeze({ tier:'high', stageFPS:30, stageResolution:1.5, ambientPixelRatio:1.25, ambientFPS:30, particleRatio:1 })
});

export function choosePerformanceTier({ hardware={}, native={}, batteryLevel=null, longTaskMs=0, fps=null }={}) {
  const cores=Number(hardware.cores)||0, memory=Number(hardware.memory)||0;
  const thermal=Number(native.thermalStatus);
  const batteryTemp=Number(native.batteryTemperatureC);
  const cpu=Number(native.appCpuPercent);
  const lowBattery=Number.isFinite(batteryLevel)&&batteryLevel<=.15&&!native.charging;
  const hot=Number.isFinite(batteryTemp)&&batteryTemp>=42;
  const memoryLow=native.lowMemory===true||(Number.isFinite(native.memoryAvailablePercent)&&native.memoryAvailablePercent<=8);
  const warm=Number.isFinite(batteryTemp)&&batteryTemp>=39;
  if(native.powerSaveMode||native.thermalStatus>=3||hot||lowBattery||memoryLow||cpu>=65||longTaskMs>=120||(fps&&fps<20))return 'economy';
  if(native.thermalStatus>=2||warm||cpu>=40||longTaskMs>=65||(fps&&fps<26)||(Number.isFinite(native.memoryAvailablePercent)&&native.memoryAvailablePercent<=15)||memory>0&&memory<=3||cores>0&&cores<=4)return 'balanced';
  // Unknown hardware is deliberately balanced, never assumed flagship.
  if(!cores&&!memory)return 'balanced';
  if(cores>=8&&memory>=8&&native.thermalStatus>=0&&cpu>=0&&native.thermalStatus<2&&cpu<30)return 'high';
  return 'balanced';
}

export function createPerformanceManager({ window, document, getSettings=()=>({}), getNativeMetrics=null, intervalMs=15000 }={}) {
  let timer=0, observer=null, battery=null, nativeMetrics={}, batteryLevel=null, longTaskWindow=0, longTaskTotal=0, measuredFps=null, profile=PERFORMANCE_PROFILES.balanced, destroyed=false;
  const hardware={ cores:Number(window?.navigator?.hardwareConcurrency)||0, memory:Number(window?.navigator?.deviceMemory)||0 };
  const getBattery=async()=>{
    try{
      if(!battery&&window?.navigator?.getBattery) battery=await window.navigator.getBattery();
      batteryLevel=Number.isFinite(battery?.level)?battery.level:null;
    }catch{batteryLevel=null;}
  };
  const apply=()=>{
    if(destroyed)return profile;
    const pressure=longTaskWindow?longTaskTotal/longTaskWindow:0;
    const tier=getSettings()?.adaptivePerformance===false?'balanced':choosePerformanceTier({hardware,native:nativeMetrics,batteryLevel,longTaskMs:pressure});
    const next=PERFORMANCE_PROFILES[tier];
    if(next.tier!==profile.tier){
      profile=next;
      if(document?.documentElement)document.documentElement.dataset.performanceTier=tier;
      window?.dispatchEvent?.(new window.CustomEvent('techy-performance-profile',{detail:{...profile,metrics:getSnapshot()}}));
    }
    return profile;
  };
  const getSnapshot=()=>({
    tier:profile.tier, estimatedFps:measuredFps, hardware:{...hardware}, appCpuPercent:Number.isFinite(nativeMetrics.appCpuPercent)?nativeMetrics.appCpuPercent:null,
    thermalStatus:Number.isFinite(nativeMetrics.thermalStatus)?nativeMetrics.thermalStatus:null,
    batteryTemperatureC:Number.isFinite(nativeMetrics.batteryTemperatureC)?nativeMetrics.batteryTemperatureC:null,
    batteryLevel, powerSaveMode:!!nativeMetrics.powerSaveMode,
    memoryAvailablePercent:Number.isFinite(nativeMetrics.memoryAvailablePercent)?nativeMetrics.memoryAvailablePercent:null,
    longTaskAverageMs:longTaskWindow?Math.round(longTaskTotal/longTaskWindow):0,
    sensors:{native:!!getNativeMetrics,battery:!!battery, longTasks:!!observer}
  });
  const sampleFramePacing=()=>new Promise(resolve=>{
    if(!window?.requestAnimationFrame){resolve(null);return;}
    let first=0,last=0,count=0,settled=false;
    const timeout=window.setTimeout(()=>{if(!settled){settled=true;resolve(null);}},750);
    const step=now=>{if(settled)return;if(!first)first=now;last=now;count++;if(count>=12){settled=true;window.clearTimeout(timeout);const span=last-first;resolve(span>0?(count-1)*1000/span:null);}else window.requestAnimationFrame(step);};
    window.requestAnimationFrame(step);
  });
  const poll=async()=>{
    if(destroyed||document?.hidden)return;
    measuredFps=await sampleFramePacing();
    await getBattery();
    if(getNativeMetrics){
      try{const result=await getNativeMetrics();if(result&&typeof result==='object'){nativeMetrics=result;if(!Number.isFinite(batteryLevel)&&Number.isFinite(result.batteryLevel))batteryLevel=result.batteryLevel;}}catch{}
    }
    apply();
    window?.dispatchEvent?.(new window.CustomEvent('techy-performance-metrics',{detail:getSnapshot()}));
    longTaskWindow=0;longTaskTotal=0;
  };
  try{
    if(window?.PerformanceObserver&&window?.performance?.getEntriesByType){
      observer=new window.PerformanceObserver(list=>{
        for(const entry of list.getEntries()){longTaskWindow++;longTaskTotal+=Math.max(0,entry.duration||0);}
      });
      observer.observe({entryTypes:['longtask']});
    }
  }catch{observer=null;}
  const onVisibility=()=>{if(document?.hidden){window.clearInterval(timer);timer=0;}else{void poll();if(!timer)timer=window.setInterval(poll,intervalMs);}};
  document?.addEventListener?.('visibilitychange',onVisibility);
  void poll();
  timer=!document?.hidden?(window?.setInterval?.(poll,intervalMs)||0):0;
  apply();
  return {
    getProfile:()=>profile,
    getSnapshot,
    refresh:poll,
    setAdaptiveEnabled(enabled){const current=getSettings()||{};current.adaptivePerformance=!!enabled;apply();},
    destroy(){destroyed=true;if(timer)window.clearInterval(timer);observer?.disconnect();document?.removeEventListener?.('visibilitychange',onVisibility);}
  };
}
