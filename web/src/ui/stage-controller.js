// Pixi stage lifecycle and drawing live outside the main game controller.
import { Application, Container, Graphics, Sprite } from 'pixi.js';
export function createStageController({ $, window, document=window.document, getSettings, getPixi, setPixi, getProcessorTexture, getTapPulse, setTapPulse, getCoreVisual, setCoreVisual }) {
  let ringRoot,idleTimer=0,pixiRef=null,activityAttached=false,particleNodes=[];
  const armIdlePause=()=>{window.clearTimeout(idleTimer);idleTimer=window.setTimeout(()=>pixiRef?.ticker.stop(),12000);};
  const noteActivity=()=>{if(document.hidden)return;window.clearTimeout(idleTimer);if(!getSettings().reducedMotion)pixiRef?.ticker.start();armIdlePause();};
  async function setupStage() {
    const pixi = new Application();
    setPixi(pixi);pixiRef=pixi;
    await pixi.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,resizeTo:$('#pixi-stage')});
    $('#pixi-stage').appendChild(pixi.canvas);pixi.canvas.setAttribute('aria-hidden','true');drawStage();
    pixi.ticker.maxFPS=30;
    if(!activityAttached){activityAttached=true;for(const event of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(event,noteActivity,{passive:true,capture:true});document.addEventListener('visibilitychange',()=>{if(document.hidden){window.clearTimeout(idleTimer);pixi.ticker.stop();}else pixi.ticker.stop();});}
    pixi.ticker.add(ticker=>{
      const settings=getSettings();
      if(!settings.reducedMotion&&ringRoot)ringRoot.rotation+=ticker.deltaTime*0.0008;
      if(!settings.reducedMotion&&particleNodes.length)for(const particle of particleNodes){particle.angle+=particle.speed*ticker.deltaTime;const drift=Math.sin(particle.angle*1.65+particle.phase)*particle.drift;particle.graphic.position.set(Math.cos(particle.angle)*(particle.radius+drift),Math.sin(particle.angle)*(particle.radius+drift));particle.graphic.alpha=particle.baseAlpha*(.68+.32*Math.sin(particle.angle*2.2+particle.phase));}
      if(!settings.reducedMotion&&getCoreVisual()&&getTapPulse()>0){
        const tapPulse=Math.max(0,getTapPulse()-ticker.deltaMS/180);
        setTapPulse(tapPulse);
        const scale=1-Math.sin((1-tapPulse)*Math.PI)*.075;
        getCoreVisual().scale.set(scale);
        if(tapPulse===0)getCoreVisual().scale.set(1);
      }
    });
    if(getSettings().reducedMotion)pixi.ticker.stop();else{pixi.ticker.start();armIdlePause();}
  }
  function drawStage() {
    const pixi=getPixi(), settings=getSettings();
    if(!pixi)return;
    pixi.stage.removeChildren();
    const w=$('#pixi-stage').clientWidth,h=$('#pixi-stage').clientHeight;
    // A hidden Home screen reports 0x0. Keep the previous valid scene until visible.
    if(w<2||h<2)return;
    const cx=w/2,cy=h/2,radius=Math.min(w,h);
    setTapPulse(0);
    particleNodes=[];
    ringRoot=new Container();ringRoot.position.set(cx,cy);pixi.stage.addChild(ringRoot);
    const ring=new Graphics().circle(0,0,radius*.37).stroke({color:0x3a9d91,width:1.5,alpha:.45});
    const inner=new Graphics().circle(0,0,radius*.29).stroke({color:0x4ed2bf,width:1,alpha:.22});
    ringRoot.addChild(ring,inner);
    if(settings.particles!==false&&!settings.reducedMotion){const count=Math.min(28,Math.max(18,Math.round(radius/13)));for(let i=0;i<count;i++){const angle=(i/count)*Math.PI*2+(i%3)*.12,orbit=radius*(.405+(i%4)*.026),size=i%7===0?2.6:i%3===0?1.9:1.35,alpha=i%5===0?.78:.52;const graphic=new Graphics().circle(0,0,size).fill({color:i%6===0?0xa7f5e8:0x75dfcf,alpha});graphic.position.set(Math.cos(angle)*orbit,Math.sin(angle)*orbit);ringRoot.addChild(graphic);particleNodes.push({graphic,angle,radius:orbit,speed:.006+(i%5)*.0011,phase:i*.73,drift:radius*.012,baseAlpha:alpha});}}
    const coreVisual=new Container();coreVisual.position.set(cx,cy);coreVisual.scale.set(1);pixi.stage.addChild(coreVisual);setCoreVisual(coreVisual);
    const processorTexture=getProcessorTexture();
    if(processorTexture){
      const sprite=new Sprite(processorTexture);sprite.anchor.set(.5);sprite.position.set(0,0);sprite.width=100;sprite.height=100;coreVisual.addChild(sprite);
    }else{
      const core=new Graphics().roundRect(-47,-47,94,94,22).fill({color:0x173a3a}).stroke({color:0x62d7c4,width:2,alpha:.9});
      core.roundRect(-34,-34,68,68,15).stroke({color:0x8ce8d9,width:1,alpha:.4});
      core.moveTo(-16,0).lineTo(16,0).stroke({color:0x8ce8d9,width:2});
      core.moveTo(0,-16).lineTo(0,16).stroke({color:0x8ce8d9,width:2});
      coreVisual.addChild(core);
    }
    // With reduced motion the ticker is paused, so render each explicit scene
    // update directly. This keeps Pixi visuals responsive without a background loop.
    if (settings.reducedMotion) pixi.renderer.render(pixi.stage);
  }
  return { setupStage, drawStage };
}
