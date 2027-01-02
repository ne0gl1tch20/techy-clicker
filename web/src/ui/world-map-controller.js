// Interactive 2D planetary roadmap. Progression authority remains core/worlds.js.
export function createWorldMapController({ target, worlds, getState, translate = value => value, getWorldProductionMultiplier, onTravel, onNodes }) {
  let selectedId = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let pointer = null;
  let pointers = new Map();
  let pinchDistance = 0;
  const minZoom = 0.72, maxZoom = 1.65;
  const dragThreshold = 7;
  let suppressClickUntil = 0;
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const positionFor = (world, index = 0) => {
    const position = world?.mapPosition || {};
    return [Number(position.x) || 145 + index * 205, Number(position.y) || (index % 2 ? 125 : 225)];
  };
  const comingSoonPosition = () => {
    const last = positionFor(worlds[worlds.length - 1], Math.max(0, worlds.length - 1));
    return [last[0] + 205, 125];
  };
  const mapWidth = () => Math.max(1220, comingSoonPosition()[0] + 140);
  function cameraLimits() {
    const viewport = target.querySelector('.world-map-viewport');
    const width = viewport?.clientWidth || 320, height = viewport?.clientHeight || 360;
    // Bound the camera by the actual outer planet hit areas, not the empty
    // 1220px canvas edge. This lets the first planet move both ways instead of
    // pinning the camera at +24px and making rightward drags feel stuck.
    const worldPoints = worlds.map((world, index) => positionFor(world, index));
    const points = [...worldPoints, comingSoonPosition()];
    const bounds = {
      left: Math.min(...points.map(point => point[0])) - 80,
      right: Math.max(...points.map(point => point[0])) + 80,
      top: Math.min(...points.map(point => point[1])) - 100,
      bottom: Math.max(...points.map(point => point[1])) + 100
    };
    return {
      minX:width/2-bounds.right*zoom,
      maxX:width/2-bounds.left*zoom,
      minY:height/2-bounds.bottom*zoom,
      maxY:height/2-bounds.top*zoom
    };
  }
  function applyCamera() {
    const canvas = target.querySelector('.world-map-canvas');
    if (!canvas) return;
    const limits = cameraLimits();
    panX=clamp(panX,limits.minX,limits.maxX); panY=clamp(panY,limits.minY,limits.maxY);
    // Apply the pointer delta directly. No easing/auto-follow: the map stays
    // attached to the user's finger instead of trailing behind it.
    canvas.style.transform='translate3d('+panX+'px,'+panY+'px,0) scale('+zoom+')';
    const label=target.querySelector('[data-world-zoom-value]');
    if(label)label.textContent=Math.round(zoom*100)+'%';
  }
  function select(id) {
    if (id === 'coming-soon') {
      selectedId = id;
      renderDetails();
      onNodes?.(buildNodeModel());
      return;
    }
    if (!worlds.some(world => world.id === id)) return;
    selectedId = id;
    renderDetails();
    onNodes?.(buildNodeModel());
  }
  function renderDetails() {
    const targetPanel = target.querySelector('.world-map-details');
    if (!targetPanel) return;
    if (selectedId === 'coming-soon') {
      targetPanel.className = 'world-map-details is-coming-soon';
      targetPanel.innerHTML = '<div class="world-map-detail-copy"><span class="kicker">' + translate('COMING SOON') + '</span><h2>' + translate('Coming soon') + '</h2><p>' + translate('Stay tuned for updates!') + '</p></div><span class="world-map-lock-note">✦ ' + translate('COMING SOON') + '</span>';
      return;
    }
    const state=getState(), worldState=state.worldState||{}, world=worlds.find(item=>item.id===selectedId)||worlds[0];
    const unlocked=worldState.unlocked?.includes(world.id), active=worldState.activeWorldId===world.id;
    const currentSaveRank=Math.max(1,Math.floor(Number(state.saveRank?.rank)||1));
    const requirements=(world.requiredPrestiges|| (world.requiredPrestige?[{worldId:world.requiredInWorld,required:world.requiredPrestige}]:[])).map(item=>{
      const current=Math.max(0,Math.floor(Number(worldState.prestigeCounts?.[item.worldId])||0));
      const source=worlds.find(entry=>entry.id===item.worldId);
      const complete=current>=item.required;
      return '<li class="'+(complete?'is-met':'is-needed')+'"><span aria-hidden="true">'+(complete?'✓':'○')+'</span><span>'+escape(translate('Requires {count} Prestige in {world}',{count:item.required,world:translate(source?.name||item.worldId)}))+'</span><b>'+current+' / '+item.required+'</b></li>';
    }).join('');
    const rankComplete=!world.requiredSaveRank||currentSaveRank>=world.requiredSaveRank;
    const saveRankRequirement=world.requiredSaveRank?'<li class="'+(rankComplete?'is-met':'is-needed')+'"><span aria-hidden="true">'+(rankComplete?'✓':'○')+'</span><span>'+escape(translate('Save Rank {rank}',{rank:world.requiredSaveRank}))+'</span><b>'+currentSaveRank+' / '+world.requiredSaveRank+'</b></li>':'';
    const bonus=Math.round(((getWorldProductionMultiplier?.(state)||1)-1)*100);
    targetPanel.className='world-map-details '+(unlocked?'is-unlocked':'is-locked');
    targetPanel.innerHTML='<div class="world-map-detail-copy"><span class="kicker">'+(active?translate('CURRENT WORLD'):unlocked?translate('WORLD AVAILABLE'):translate('LOCKED'))+'</span><h2>'+escape(translate(world.name))+'</h2><p>'+escape(translate(world.description))+'</p>'+(unlocked?'<small class="world-map-economy">'+escape(world.currency.toUpperCase())+' · '+translate('GLOBAL PRESTIGE BONUS')+' +'+bonus+'%</small>':'<ul class="world-map-requirements">'+requirements+saveRankRequirement+'</ul>')+'</div>'+(unlocked?'<button type="button" class="buy-button world-map-travel" data-world-travel="'+world.id+'" '+(active?'disabled':'')+'>'+(active?translate('CURRENT WORLD'):translate('TRAVEL TO WORLD'))+'</button>':'<span class="world-map-lock-note">🔒 '+translate('Reach the requirement to travel')+'</span>');
    const travel=targetPanel.querySelector('[data-world-travel]');
    travel?.addEventListener('click',()=>{if(!travel.disabled)void onTravel?.(world.id);});
  }
  function buildNodeModel() {
    const state=getState(), worldState=state.worldState||{};
    const worldNodes=worlds.map((world,index)=>{
      const [x,y]=positionFor(world,index),unlocked=worldState.unlocked?.includes(world.id),active=worldState.activeWorldId===world.id;
      return { id:world.id, name:translate(world.name), x, y, unlocked, active, selected:selectedId===world.id,
        status:active?translate('CURRENT'):unlocked?translate('UNLOCKED'):translate('LOCKED') };
    });
    const [comingX,comingY]=comingSoonPosition();
    worldNodes.push({id:'coming-soon',name:translate('Coming soon'),x:comingX,y:comingY,unlocked:false,active:false,selected:selectedId==='coming-soon',comingSoon:true,status:translate('Stay tuned for updates!')});
    return worldNodes;
  }
  function render() {
    const state=getState(), worldState=state.worldState||{};
    if (!selectedId || (selectedId !== 'coming-soon' && !worlds.some(world => world.id === selectedId))) {
      selectedId = worldState.activeWorldId || 'home';
    }
    const points=worlds.map((world,index)=>positionFor(world,index)).concat([comingSoonPosition()]);
    const routePath=points.map((point,index)=>(index?'L':'M')+point[0]+' '+point[1]).join(' ');
    const width=mapWidth();
    target.innerHTML='<div class="world-map-toolbar"><div><span class="kicker">'+translate('PLANETARY NETWORK')+'</span><p>'+translate('Explore unlocked worlds and preview what lies beyond.')+'</p></div><div class="world-map-controls"><button type="button" data-world-map-zoom="-1" aria-label="'+translate('Zoom out')+'">−</button><span data-world-zoom-value>100%</span><button type="button" data-world-map-zoom="1" aria-label="'+translate('Zoom in')+'">+</button><button type="button" data-world-map-reset aria-label="'+translate('Recenter map')+'">◎</button></div></div><div class="world-map-viewport" aria-label="'+translate('Zoomable planetary roadmap')+'"><div class="world-map-canvas"><svg class="world-map-route" viewBox="0 0 '+width+' 410" aria-hidden="true"><defs><linearGradient id="world-route-gradient"><stop stop-color="#72dfe0"/><stop offset="1" stop-color="#b69cff"/></linearGradient></defs><path d="'+routePath+'" fill="none" stroke="url(#world-route-gradient)" stroke-width="3" stroke-dasharray="8 12" opacity=".55"/></svg><div class="world-map-nodes"></div></div></div><section class="world-map-details" aria-live="polite"></section><p class="world-map-hint">'+translate('Drag to explore · pinch or use + / − to zoom')+'</p>';
    const canvas=target.querySelector('.world-map-canvas'),route=target.querySelector('.world-map-route');
    if(canvas)canvas.style.width=width+'px';
    if(route)route.style.width=width+'px';
    onNodes?.(buildNodeModel());
    if(target.dataset.worldNodesBound!=='true'){
      target.dataset.worldNodesBound='true';
      target.addEventListener('click',event=>{if(Date.now()<suppressClickUntil)return;const node=event.target?.closest?.('[data-world-node]');if(node&&target.contains(node))select(node.dataset.worldNode);});
    }
    target.querySelectorAll('[data-world-map-zoom]').forEach(button=>button.addEventListener('click',()=>zoomAt(zoom+Number(button.dataset.worldMapZoom)*.16)));
    target.querySelector('[data-world-map-reset]')?.addEventListener('click',()=>{zoom=1;const selectedIndex=worlds.findIndex(world=>world.id===selectedId),p=selectedId==='coming-soon'?comingSoonPosition():positionFor(worlds[selectedIndex]||worlds[0],Math.max(0,selectedIndex)),v=target.querySelector('.world-map-viewport');panX=(v?.clientWidth||320)/2-p[0];panY=(v?.clientHeight||360)/2-p[1];applyCamera();});
    const viewport=target.querySelector('.world-map-viewport');
    viewport?.addEventListener('wheel',event=>{event.preventDefault();zoomAt(zoom+(event.deltaY<0?.08:-.08));},{passive:false});
    viewport?.addEventListener('pointerdown',event=>{
      // Planet nodes are draggable map surface too. Only the toolbar controls
      // are excluded; capturing on the viewport keeps moves flowing even when
      // the pointer starts on a planet and then leaves its hit area.
      if(event.target.closest('[data-world-map-zoom],[data-world-map-reset]'))return;
      if(event.pointerType==='mouse'&&event.button!==0)return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const captureTarget=event.target.closest?.('[data-world-node]')||viewport;
      try{captureTarget.setPointerCapture?.(event.pointerId);}catch{}
      if(pointers.size===1){pointer={id:event.pointerId,x:event.clientX,y:event.clientY,panX,panY,dragging:false};}
      if(pointers.size===2){const values=[...pointers.values()];pinchDistance=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);pointer=null;}
    });
    viewport?.addEventListener('pointermove',event=>{
      if(!pointers.has(event.pointerId))return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(pointers.size===2){const values=[...pointers.values()],distance=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);if(pinchDistance>0)zoomAt(zoom*(distance/pinchDistance));pinchDistance=distance;return;}
      if(pointer?.id===event.pointerId){const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;if(!pointer.dragging&&Math.hypot(dx,dy)<dragThreshold)return;if(!pointer.dragging){pointer.dragging=true;viewport.setPointerCapture?.(event.pointerId);suppressClickUntil=Date.now()+260;}panX=pointer.panX+dx;panY=pointer.panY+dy;applyCamera();}
    });
    const endPointer=event=>{
      pointers.delete(event.pointerId);
      if(pointers.size===1){
        const [id,remaining]=[...pointers.entries()][0];
        // After a pinch, let the remaining finger continue as a one-finger pan.
        pointer={id,x:remaining.x,y:remaining.y,panX,panY,dragging:false};
        pinchDistance=0;
      }else{
        if(pointer?.id===event.pointerId)pointer=null;
        if(pointers.size===0)pinchDistance=0;
      }
    };
    viewport?.addEventListener('pointerup',endPointer);viewport?.addEventListener('pointercancel',endPointer);viewport?.addEventListener('lostpointercapture',endPointer);
    window.removeEventListener('resize',applyCamera);window.addEventListener('resize',applyCamera,{passive:true});
    const selectedIndex=worlds.findIndex(world=>world.id===selectedId);
    const selectedPosition=selectedId==='coming-soon'?comingSoonPosition():positionFor(worlds[selectedIndex]||worlds[0],Math.max(0,selectedIndex));
    const viewportSize=target.querySelector('.world-map-viewport');
    panX=(viewportSize?.clientWidth||320)/2-selectedPosition[0]*zoom;
    panY=(viewportSize?.clientHeight||360)/2-selectedPosition[1]*zoom;
    applyCamera();renderDetails();
  }
  function zoomAt(next){zoom=clamp(next,minZoom,maxZoom);applyCamera();}
  return { render, select, reset(){zoom=1;const selectedIndex=worlds.findIndex(world=>world.id===selectedId),p=selectedId==='coming-soon'?comingSoonPosition():positionFor(worlds[selectedIndex]||worlds[0],Math.max(0,selectedIndex)),v=target.querySelector('.world-map-viewport');panX=(v?.clientWidth||320)/2-p[0];panY=(v?.clientHeight||360)/2-p[1];applyCamera();}, get camera(){return {zoom,x:panX,y:panY,minZoom,maxZoom};} };
}
