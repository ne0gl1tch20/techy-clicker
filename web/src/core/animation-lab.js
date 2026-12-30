export const ANIMATION_CATALOG = [
  { id:'slot-level-up', category:'Progression', title:'Save Rank level-up', description:'A queued rank reveal with permanent milestone rewards.', className:'preview-level-up' },
  { id:'save-rank-up', category:'Progression', title:'Save Rank reveal', description:'Rank badge and progress celebration.', className:'preview-rank-up' },
  { id:'prestige', category:'Progression', title:'Prestige reset', description:'Reset confirmation and permanent reward reveal.', className:'preview-prestige' },
  { id:'achievement', category:'Rewards', title:'Achievement unlock', description:'Milestone unlock and claim-ready state.', className:'preview-achievement' },
  { id:'reward-claim', category:'Rewards', title:'Reward claim', description:'Gem and Save Rank EXP reward feedback.', className:'preview-reward' },
  { id:'wish-pull', category:'Collection', title:'Wish result', description:'Character rarity and result reveal.', className:'preview-wish' },
  { id:'character-equip', category:'Collection', title:'Character equip', description:'Active character selection feedback.', className:'preview-equip' },
  { id:'tap-feedback', category:'Gameplay', title:'Tap feedback', description:'Tap response and floating Tech Points.', className:'preview-tap' },
  { id:'currency', category:'Gameplay', title:'Currency gain', description:'Wallet receive feedback.', className:'preview-currency' },
  { id:'purchase', category:'Gameplay', title:'Purchase success', description:'Upgrade and purchase confirmation.', className:'preview-purchase' },
  { id:'generator', category:'Gameplay', title:'Generator pulse', description:'Production stage activity.', className:'preview-generator' },
  { id:'screen-transition', category:'Navigation', title:'Screen transition', description:'Page arrival and exit motion.', className:'preview-screen' },
  { id:'menu-panel', category:'Navigation', title:'Menu panel', description:'Panel open, close and focus behavior.', className:'preview-panel' },
  { id:'notification', category:'System', title:'Notification arrival', description:'Inbox arrival and unread indicator.', className:'preview-notification' },
  { id:'loading', category:'System', title:'Loading progress', description:'Determinate and indeterminate progress.', className:'preview-loading' },
  { id:'minigame-win', category:'Minigames', title:'Minigame success', description:'Round completion and score feedback.', className:'preview-minigame-win' },
  { id:'minigame-fail', category:'Minigames', title:'Minigame failure', description:'Failure feedback without reward mutation.', className:'preview-minigame-fail' },
  { id:'event', category:'Events', title:'Seasonal event', description:'Event decoration and reward preview.', className:'preview-event' },
  { id:'empty-state', category:'States', title:'Empty state', description:'First-use and no-content presentation.', className:'preview-empty' },
  { id:'error-state', category:'States', title:'Error state', description:'Recoverable error feedback.', className:'preview-error' }
];

export function getAnimationPreview(id, { reducedMotion = false } = {}) {
  const item = ANIMATION_CATALOG.find(entry => entry.id === id);
  if (!item) return null;
  return { ...item, reducedMotion: Boolean(reducedMotion), durationMs: reducedMotion ? 0 : 720, testOnly: true };
}

export function createAnimationLab({ reducedMotion = false, onClose = () => {}, onLaunch = () => {} } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'animation-lab-backdrop';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Animation test catalogue');
  overlay.innerHTML = `
    <section class="animation-lab">
      <header><div><span class="kicker">DEVELOPER PREVIEW</span><h2>Developer test lab</h2><p>Isolated previews only. No save data, rewards or timers are changed.</p></div><button type="button" class="text-button" data-lab-close aria-label="Close developer test lab">CLOSE</button></header>
      <div class="animation-lab-controls"><button type="button" class="text-button" data-lab-launch="wish">TEST WISH REVEAL</button><button type="button" class="text-button" data-lab-launch="arcade">ARCADE TEST SUITE</button><button type="button" class="text-button" data-lab-launch="setup">FIRST-LAUNCH UI</button><label>Category <select data-lab-category><option value="all">All categories</option></select></label><label class="animation-lab-motion"><input type="checkbox" data-lab-reduced ${reducedMotion ? 'checked' : ''}> Reduced motion</label><button type="button" class="text-button" data-lab-pause>PAUSE</button><button type="button" class="text-button" data-lab-step>STEP</button><label>Speed <select data-lab-speed><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label><button type="button" class="text-button" data-lab-replay>REPLAY</button></div>
      <div class="animation-lab-layout"><nav class="animation-lab-list" aria-label="Animation previews"></nav><div class="animation-lab-stage" aria-live="polite"><span class="kicker">PREVIEW STAGE</span><div class="animation-lab-demo" data-lab-demo><strong>Select an animation</strong><small>Choose a preview from the catalogue.</small></div><p data-lab-description></p><small class="animation-lab-safety">Preview mode · gameplay state is untouched</small></div></div>
    </section>`;
  const list = overlay.querySelector('.animation-lab-list');
  const demo = overlay.querySelector('[data-lab-demo]');
  const description = overlay.querySelector('[data-lab-description]');
  const category = overlay.querySelector('[data-lab-category]');
  const categories = [...new Set(ANIMATION_CATALOG.map(item => item.category))];
  for (const value of categories) { const option=document.createElement('option'); option.value=value; option.textContent=value; category.append(option); }
  let selected = ANIMATION_CATALOG[0].id;
  let replayToken = 0;
  let activeAnimation = null;
  let paused = false;
  const renderList = () => {
    list.replaceChildren();
    for (const item of ANIMATION_CATALOG.filter(entry => category.value === 'all' || entry.category === category.value)) {
      const button=document.createElement('button'); button.type='button'; button.className='animation-lab-item'+(item.id===selected?' is-selected':''); button.dataset.animationId=item.id;
      const title=document.createElement('strong'); title.textContent=item.title;
      const meta=document.createElement('small'); meta.textContent=item.category;
      button.append(title,meta); list.append(button);
    }
  };
  const preview = () => {
    const item=getAnimationPreview(selected,{reducedMotion:overlay.querySelector('[data-lab-reduced]').checked});
    if(!item)return;
    const token=++replayToken;
    activeAnimation?.cancel(); activeAnimation=null; paused=false;
    overlay.querySelector('[data-lab-pause]').textContent='PAUSE';
    demo.className='animation-lab-demo '+item.className+(item.reducedMotion?' is-reduced':'');
    demo.replaceChildren();
    const symbol=document.createElement('span'); symbol.className='animation-lab-symbol'; symbol.textContent=item.reducedMotion?'■':'✦';
    const title=document.createElement('strong'); title.textContent=item.title;
    const note=document.createElement('small'); note.textContent=item.reducedMotion?'Reduced-motion preview':'Preview animation';
    demo.append(symbol,title,note); description.textContent=item.description;
    if(!item.reducedMotion && typeof demo.animate==='function'){
      activeAnimation=demo.animate([{opacity:.55,transform:'translateY(12px) scale(.94)'},{opacity:1,transform:'translateY(0) scale(1.04)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:item.durationMs,iterations:1,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
      activeAnimation.playbackRate=Number(overlay.querySelector('[data-lab-speed]').value)||1;
      activeAnimation.onfinish=()=>{if(token===replayToken)activeAnimation=null;};
    }
  };
  const close = () => { replayToken++; activeAnimation?.cancel(); activeAnimation=null; overlay.remove(); document.removeEventListener('keydown', onKey); onClose(); };
  const onKey = event => { if(event.key==='Escape')close(); };
  category.addEventListener('change',renderList);
  list.addEventListener('click',event=>{const button=event.target.closest('[data-animation-id]');if(!button)return;selected=button.dataset.animationId;renderList();preview();});
  overlay.querySelector('[data-lab-replay]').addEventListener('click',preview);
  overlay.querySelectorAll('[data-lab-launch]').forEach(button=>button.addEventListener('click',()=>{const target=button.dataset.labLaunch;close();onLaunch(target);}));
  overlay.querySelector('[data-lab-pause]').addEventListener('click',()=>{if(!activeAnimation)return;if(paused){activeAnimation.play();paused=false;overlay.querySelector('[data-lab-pause]').textContent='PAUSE';}else{activeAnimation.pause();paused=true;overlay.querySelector('[data-lab-pause]').textContent='RESUME';}});
  overlay.querySelector('[data-lab-speed]').addEventListener('change',event=>{if(activeAnimation)activeAnimation.playbackRate=Number(event.target.value)||1;});
  overlay.querySelector('[data-lab-step]').addEventListener('click',()=>{if(!activeAnimation)return;activeAnimation.pause();paused=true;activeAnimation.currentTime=Math.min(Number(activeAnimation.effect?.getTiming().duration)||720,(Number(activeAnimation.currentTime)||0)+90);overlay.querySelector('[data-lab-pause]').textContent='RESUME';});
  overlay.querySelector('[data-lab-reduced]').addEventListener('change',preview);
  overlay.querySelector('[data-lab-close]').addEventListener('click',close);
  overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
  document.addEventListener('keydown',onKey);
  renderList(); preview();
  return overlay;
}


export function createAnimationPreview(id, { document = globalThis.document, reducedMotion = false } = {}) {
  const item=getAnimationPreview(id,{reducedMotion});
  if(!item) throw new Error('Unknown animation preview: '+id);
  const overlay=document.createElement('div');
  overlay.className='animation-lab-backdrop';
  overlay.setAttribute('role','presentation');
  const panel=document.createElement('section');
  panel.className='animation-lab';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.innerHTML='<header><div><span class="kicker">DIRECT UI PREVIEW</span><h2></h2><p></p></div><button type="button" class="text-button" data-preview-close>CLOSE</button></header><div class="animation-lab-stage"><span class="kicker">PREVIEW STAGE</span><div class="animation-lab-demo"></div><p></p><small class="animation-lab-safety">Preview only · gameplay state is untouched</small></div>';
  panel.querySelector('h2').textContent=item.title;
  panel.querySelector('header p').textContent=item.category+' · isolated animation preview';
  const demo=panel.querySelector('.animation-lab-demo');
  demo.className+=' '+item.className+(item.reducedMotion?' is-reduced':'');
  const symbol=document.createElement('span');symbol.className='animation-lab-symbol';symbol.textContent=item.reducedMotion?'■':'✦';
  const title=document.createElement('strong');title.textContent=item.title;
  const note=document.createElement('small');note.textContent=item.reducedMotion?'Reduced-motion preview':'Preview animation';
  demo.append(symbol,title,note);
  panel.querySelector('.animation-lab-stage > p').textContent=item.description;
  const close=()=>{overlay.remove();document.removeEventListener('keydown',onKey);};
  const onKey=event=>{if(event.key==='Escape')close();};
  panel.querySelector('[data-preview-close]').addEventListener('click',close);
  overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
  document.addEventListener('keydown',onKey);
  overlay.append(panel);
  if(!item.reducedMotion&&typeof demo.animate==='function')demo.animate([{opacity:.55,transform:'translateY(12px) scale(.94)'},{opacity:1,transform:'translateY(0) scale(1.04)'},{opacity:1,transform:'translateY(0) scale(1)}],{duration:item.durationMs,iterations:1,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
  return overlay;
}
