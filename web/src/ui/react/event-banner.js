import { createElement as h, useEffect, useRef } from 'react';
import { Application, Container, Graphics, Text } from 'pixi.js';

const THEMES = {
  winter:['#102b4b','#75d9e8','#effcff'],halloween:['#30133f','#ff914d','#ffd7a0'],
  summer:['#174d70','#ffd36b','#fff1b5'],newyear:['#24194f','#c5a5ff','#fff2ce'],
  spring:['#194d45','#8fe1a6','#ffe5f3'],autumn:['#56301f','#e7a05b','#ffe0a0'],
  valentine:['#55213f','#ff83b5','#ffe0eb'],easter:['#315342','#b5e98c','#ffe8a8'],
  anniversary:['#29245c','#a7a0ff','#ffe59a'],lunarnewyear:['#681e27','#f2b84b','#ffe8ad'],
  earthday:['#174b42','#7ecb83','#d8f1bd'],worldmusic:['#25265e','#6ad5e8','#f4c9ff'],
  friendship:['#713d46','#ffb16b','#ffe3bd'],beta:['#102e39','#55e0c0','#e5fff7']
};

export function EventBanner({ eventId='spring', label='' }) {
  const host = useRef(null);
  useEffect(() => {
    const root = host.current;
    if (!root) return undefined;
    let disposed = false, app = null, resizeObserver = null, tick = null;
    const reducedMotion = document.documentElement.classList.contains('reduced-motion') ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const palette = THEMES[eventId] || THEMES.spring;
    const width = 720, height = 190;
    const seeded = n => { const v=Math.sin((n+1)*127.1+19.19)*43758.5453; return v-Math.floor(v); };
    (async () => {
      try {
        app = new Application();
        await app.init({ width, height, backgroundAlpha:0, antialias:true, autoDensity:true,
          resolution:Math.min(window.devicePixelRatio || 1,1.5), preference:'webgl', powerPreference:'low-power' });
        if (disposed) { app.destroy(true,{children:true,texture:true,textureSource:true}); return; }
        app.canvas.className='event-banner-canvas';
        app.canvas.setAttribute('aria-hidden','true');
        root.appendChild(app.canvas);
        const scene = new Container();
        app.stage.addChild(scene);
        const bg = new Graphics().roundRect(0,0,width,height,18).fill({color:palette[0]});
        scene.addChild(bg);
        const glow = new Graphics().circle(545,60,120).fill({color:palette[2],alpha:.14});
        scene.addChild(glow);
        const hills = new Graphics()
          .moveTo(0,145).bezierCurveTo(120,70,210,175,340,125).bezierCurveTo(470,78,570,145,720,95)
          .lineTo(720,190).lineTo(0,190).closePath().fill({color:palette[1],alpha:.26});
        scene.addChild(hills);
        const ridge = new Graphics().moveTo(0,174).bezierCurveTo(150,112,250,195,400,150).bezierCurveTo(520,118,615,175,720,138)
          .lineTo(720,190).lineTo(0,190).closePath().fill({color:palette[0],alpha:.8});
        scene.addChild(ridge);
        for(let i=0;i<24;i++){
          const star=new Graphics().circle(22+seeded(i+3)*676,12+seeded(i+40)*145,1+seeded(i+80)*2.3).fill({color:palette[2],alpha:.35+seeded(i+100)*.55});
          scene.addChild(star);
        }
        const symbolMap={winter:['❄','✦','❅'],halloween:['☾','✦','♢'],summer:['☀','○','✦'],newyear:['✦','✧','✴'],spring:['✿','✧','❀'],autumn:['🍂','✦','❧'],valentine:['♥','♡','✦'],easter:['✿','○','✧'],anniversary:['✦','★','✧'],lunarnewyear:['✦','🏮','✧'],earthday:['✿','♧','✦'],worldmusic:['♫','♪','✦'],friendship:['♥','✦','∞'],beta:['⌁','✦','◇']};
        const symbols=symbolMap[eventId]||symbolMap.spring;
        const particles=[];
        for(let i=0;i<13;i++){
          const particle=new Graphics().star(0,0,4,4+seeded(i+15)*4,2).fill({color:i%3===0?palette[2]:palette[1],alpha:.55+seeded(i+30)*.35});
          particle.x=24+seeded(i+50)*672; particle.y=20+seeded(i+70)*145;
          particle.alpha=.25+seeded(i+90)*.6; scene.addChild(particle);
          particles.push({node:particle,speed:.12+seeded(i+110)*.28,phase:seeded(i+130)*6.28,baseX:particle.x});
        }
        const title = new Text({text:String(label || 'EVENT').toUpperCase(),style:{fontFamily:'Arial',fontSize:12,fontWeight:'bold',letterSpacing:2,fill:palette[2]}});
        title.x=26;title.y=22;title.alpha=.9;scene.addChild(title);
        const motif = new Text({text:symbols.join('   '),style:{fontFamily:'Arial',fontSize:28,fill:palette[2]}});
        motif.anchor.set(1,0);motif.x=680;motif.y=66;motif.alpha=.88;scene.addChild(motif);
        const resize=()=>{const w=Math.max(1,root.clientWidth);app.renderer.resize(w,Math.max(100,Math.round(w*height/width)));};
        resize();
        if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(root);}
        if(!reducedMotion){
          tick=delta=>{for(const p of particles){p.node.y+=p.speed*delta.deltaTime;if(p.node.y>height+5)p.node.y=-5;p.node.x=p.baseX+Math.sin(app.ticker.lastTime*.0007+p.phase)*7;}glow.alpha=.78+Math.sin(app.ticker.lastTime*.0012)*.16;};
          app.ticker.add(tick);
        } else app.ticker.stop();
      } catch(error) {
        root.classList.add('event-banner-fallback');
        root.dataset.bannerError=String(error?.message || error);
      }
    })();
    return () => {
      disposed=true; resizeObserver?.disconnect();
      if(app){if(tick)app.ticker.remove(tick);app.destroy(true,{children:true,texture:true,textureSource:true});}
      root.replaceChildren();
    };
  },[eventId,label]);
  return h('div',{className:'event-banner-art event-banner-art--'+eventId,ref:host,'aria-label':label+' animated event banner',role:'img'});
}
