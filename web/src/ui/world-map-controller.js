// Interactive 2D planetary roadmap. Progression authority remains core/worlds.js.
export function createWorldMapController({ target, worlds, getState, translate = value => value, getWorldProductionMultiplier, onTravel, onNodes }) {
  let selectedId = 'home';
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let pointer = null;
  let pointers = new Map();
  let pinchDistance = 0;
  const minZoom = 0.72, maxZoom = 1.65;
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const positions = { home:[145,225], candy:[470,125], cosmic:[785,235] };
  const requirementFor = (world, worldState) => {
    if (!world.requiredPrestige) return translate('Starting world');
    const current = Math.max(0,Math.floor(Number(worldState.prestigeCounts?.[world.requiredInWorld]) || 0));
    const source = worlds.find(item=>item.id===world.requiredInWorld);
    return translate('Requires {count} Prestige in {world}',{count:world.requiredPrestige,world:translate(source?.name || 'the previous world')}) + ' · ' + current + ' / ' + world.requiredPrestige;
  };
  function cameraLimits() {
    const viewport = target.querySelector('.world-map-viewport');
    const width = viewport?.clientWidth || 320, height = viewport?.clientHeight || 360;
    const contentWidth = 930 * zoom, contentHeight = 410 * zoom;
    return { minX:Math.min(24,width-contentWidth-24), maxX:24, minY:Math.min(24,height-contentHeight-24), maxY:24 };
  }
  function applyCamera() {
    const canvas = target.querySelector('.world-map-canvas');
    if (!canvas) return;
    const limits = cameraLimits();
    panX=clamp(panX,limits.minX,limits.maxX); panY=clamp(panY,limits.minY,limits.maxY);
    canvas.style.transform='translate('+panX+'px,'+panY+'px) scale('+zoom+')';
    const label=target.querySelector('[data-world-zoom-value]');
    if(label)label.textContent=Math.round(zoom*100)+'%';
  }
  function select(id) {
    if (!worlds.some(world=>world.id===id)) return;
    selectedId=id;
    renderDetails();
    target.querySelectorAll('[data-world-node]').forEach(node=>{
      const active=node.dataset.worldNode===id;
      node.classList.toggle('is-selected',active);
      node.setAttribute('aria-pressed',String(active));
    });
  }
  function renderDetails() {
    const state=getState(), worldState=state.worldState||{}, world=worlds.find(item=>item.id===selectedId)||worlds[0];
    const unlocked=worldState.unlocked?.includes(world.id), active=worldState.activeWorldId===world.id;
    const current=Math.max(0,Math.floor(Number(worldState.prestigeCounts?.[world.requiredInWorld])||0));
    const currentSaveRank=Math.max(1,Math.floor(Number(state.saveRank?.rank)||1));
    const prestigeRequirement=world.requiredPrestige?translate('Requires {count} Prestige in {world}',{count:world.requiredPrestige,world:translate(worlds.find(item=>item.id===world.requiredInWorld)?.name||'the previous world')})+' · '+current+' / '+world.requiredPrestige:translate('Starting world');
    const saveRankRequirement=world.requiredSaveRank?translate('Save Rank {rank}',{rank:currentSaveRank})+' / '+translate('Save Rank {rank}',{rank:world.requiredSaveRank}):'';
    const bonus=Math.round(((getWorldProductionMultiplier?.(state)||1)-1)*100);
    const targetPanel=target.querySelector('.world-map-details');
    if(!targetPanel)return;
    targetPanel.className='world-map-details '+(unlocked?'is-unlocked':'is-locked');
    targetPanel.innerHTML='<div class="world-map-detail-copy"><span class="kicker">'+(active?translate('CURRENT WORLD'):unlocked?translate('WORLD AVAILABLE'):translate('LOCKED'))+'</span><h2>'+escape(translate(world.name))+'</h2><p>'+escape(translate(world.description))+'</p><small class="world-map-requirement">'+escape(prestigeRequirement)+'</small>'+(saveRankRequirement?'<small class="world-map-requirement">'+escape(saveRankRequirement)+'</small>':'')+(unlocked?'<small class="world-map-economy">'+escape(world.currency.toUpperCase())+' · '+translate('GLOBAL PRESTIGE BONUS')+' +'+bonus+'%</small>':'')+'</div>'+(unlocked?'<button type="button" class="buy-button world-map-travel" data-world-travel="'+world.id+'" '+(active?'disabled':'')+'>'+(active?translate('CURRENT WORLD'):translate('TRAVEL TO WORLD'))+'</button>':'<span class="world-map-lock-note">🔒 '+translate('Reach the requirement to travel')+'</span>');
    const travel=targetPanel.querySelector('[data-world-travel]');
    travel?.addEventListener('click',()=>{if(!travel.disabled)void onTravel?.(world.id);});
  }
  function buildNodeModel() {
    const state=getState(), worldState=state.worldState||{};
    return worlds.map(world=>{
      const [x,y]=positions[world.id]||[460,200],unlocked=worldState.unlocked?.includes(world.id),active=worldState.activeWorldId===world.id;
      const prestigeRequirement=world.requiredPrestige?translate('PRESTIGE')+' '+world.requiredPrestige:'';
      const saveRankRequirement=world.requiredSaveRank?'SR '+world.requiredSaveRank:'';
      const requirements=[prestigeRequirement,saveRankRequirement].filter(Boolean).join(' · ');
      return { id:world.id, name:translate(world.name), x, y, unlocked, active, selected:selectedId===world.id,
        status:active?translate('CURRENT'):unlocked?translate('UNLOCKED'):translate('LOCKED')+' · '+requirements };
    });
  }
  function render() {
    const state=getState(), worldState=state.worldState||{};
    selectedId=worldState.activeWorldId||selectedId||'home';
    target.innerHTML='<div class="world-map-toolbar"><div><span class="kicker">'+translate('PLANETARY NETWORK')+'</span><p>'+translate('Explore unlocked worlds and preview what lies beyond.')+'</p></div><div class="world-map-controls"><button type="button" data-world-map-zoom="-1" aria-label="'+translate('Zoom out')+'">−</button><span data-world-zoom-value>100%</span><button type="button" data-world-map-zoom="1" aria-label="'+translate('Zoom in')+'">+</button><button type="button" data-world-map-reset aria-label="'+translate('Recenter map')+'">◎</button></div></div><div class="world-map-viewport" aria-label="'+translate('Zoomable planetary roadmap')+'"><div class="world-map-canvas"><svg class="world-map-route" viewBox="0 0 930 410" aria-hidden="true"><defs><linearGradient id="world-route-gradient"><stop stop-color="#72dfe0"/><stop offset="1" stop-color="#b69cff"/></linearGradient></defs><path d="M145 225 Q300 15 470 125 T785 235" fill="none" stroke="url(#world-route-gradient)" stroke-width="3" stroke-dasharray="8 12" opacity=".55"/></svg><div class="world-map-nodes"></div></div></div><section class="world-map-details" aria-live="polite"></section><p class="world-map-hint">'+translate('Drag to explore · pinch or use + / − to zoom')+'</p>';
    onNodes?.(buildNodeModel());
    if(target.dataset.worldNodesBound!=='true'){
      target.dataset.worldNodesBound='true';
      target.addEventListener('click',event=>{const node=event.target?.closest?.('[data-world-node]');if(node&&target.contains(node))select(node.dataset.worldNode);});
    }
    target.querySelectorAll('[data-world-map-zoom]').forEach(button=>button.addEventListener('click',()=>zoomAt(zoom+Number(button.dataset.worldMapZoom)*.16)));
    target.querySelector('[data-world-map-reset]')?.addEventListener('click',()=>{zoom=1;const p=positions[selectedId]||positions.home,v=target.querySelector('.world-map-viewport');panX=(v?.clientWidth||320)/2-p[0];panY=(v?.clientHeight||360)/2-p[1];applyCamera();});
    const viewport=target.querySelector('.world-map-viewport');
    viewport?.addEventListener('wheel',event=>{event.preventDefault();zoomAt(zoom+(event.deltaY<0?.08:-.08));},{passive:false});
    viewport?.addEventListener('pointerdown',event=>{
      if(event.target.closest('button'))return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(pointers.size===1){pointer={id:event.pointerId,x:event.clientX,y:event.clientY,panX,panY};viewport.setPointerCapture?.(event.pointerId);}
      if(pointers.size===2){const values=[...pointers.values()];pinchDistance=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);pointer=null;}
    });
    viewport?.addEventListener('pointermove',event=>{
      if(!pointers.has(event.pointerId))return;
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(pointers.size===2){const values=[...pointers.values()],distance=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);if(pinchDistance>0)zoomAt(zoom*(distance/pinchDistance));pinchDistance=distance;return;}
      if(pointer?.id===event.pointerId){panX=pointer.panX+(event.clientX-pointer.x);panY=pointer.panY+(event.clientY-pointer.y);applyCamera();}
    });
    const endPointer=event=>{pointers.delete(event.pointerId);if(pointer?.id===event.pointerId)pointer=null;if(pointers.size<2)pinchDistance=0;};
    viewport?.addEventListener('pointerup',endPointer);viewport?.addEventListener('pointercancel',endPointer);viewport?.addEventListener('lostpointercapture',endPointer);
    window.removeEventListener('resize',applyCamera);window.addEventListener('resize',applyCamera,{passive:true});
    const selectedPosition=positions[selectedId]||positions.home;
    const viewportSize=target.querySelector('.world-map-viewport');
    panX=(viewportSize?.clientWidth||320)/2-selectedPosition[0]*zoom;
    panY=(viewportSize?.clientHeight||360)/2-selectedPosition[1]*zoom;
    applyCamera();renderDetails();
  }
  function zoomAt(next){zoom=clamp(next,minZoom,maxZoom);applyCamera();}
  return { render, select, reset(){zoom=1;const p=positions[selectedId]||positions.home,v=target.querySelector('.world-map-viewport');panX=(v?.clientWidth||320)/2-p[0];panY=(v?.clientHeight||360)/2-p[1];applyCamera();}, get camera(){return {zoom,x:panX,y:panY,minZoom,maxZoom};} };
}
