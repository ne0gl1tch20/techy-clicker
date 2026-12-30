import { canGrantGems, grantGems } from './currency.js';
import { addCurrencyValue, compareCurrency, currencyStateValue, subtractCurrencyValue, toCurrencyBigInt } from './bigint-currency.js';
import { ANIMATION_CATALOG, createAnimationPreview } from './animation-lab.js';
// Developer console commands and local save JSON editor.
export function createDeveloperTools({
  $, document, getState, setState, getSettings, format, awardSaveRankExp,
  saveRankThreshold, render, persist, toast, addNotification,
  renderNotificationCenter, renderAttentionIndicators,
  performWishes, startWishReveal, createMinigameDevSuite, setMinigameDevLaunch,
  setPage, createUiTestLab, ARCADE_GAME_IDS, animateGemsToWallet, travelToWorld,
  renderDailyPopup, GENERATORS, recalculateRate,
  translate = value => value, syncAndroidNotificationDelivery,
  getAndroidNotificationDiagnostics, scheduleAndroidTestNotification
}) {
function runDevCommand(raw) {
  const state = getState();
  const settings = getSettings();
  const [command='', ...args] = raw.trim().split(/\s+/);
  const name = command.toLowerCase();
  const output = $('#dev-command-output');
  const report = message => { if(output) output.textContent = message; };
  if (!name) { report('Type a command. Try help.'); return; }
  if (name === 'help') {
    report('Commands: cheat <unlimited-gems|all-world-points> · money <amount> · give gems <amount> · take gems <amount> · addsr <amount> · unlockworld <home|candy|cosmic> · gems · daily · daily reset · testmail [reward|event|system|reminder] · testui · testminigames · testminigame <id> [stage] · notifications · syncnotifications · testnotification · help');
    return;
  }
  if (name === 'cheat') {
    const code = (args[0] || '').toLowerCase();
    if (args.length !== 1 || !['unlimited-gems', 'all-world-points'].includes(code)) {
      report('Usage: cheat <unlimited-gems|all-world-points>');
      return;
    }
    // BigInt-backed currency supports arbitrary-size decimal strings. This
    // 1,000-digit balance behaves as unlimited in normal gameplay without
    // overflowing JavaScript Number precision.
    const unlimited = '1' + '0'.repeat(1000);
    if (code === 'unlimited-gems') {
      state.gems = unlimited;
      render(); persist();
      report('Unlimited Gems enabled. Your Gem wallet now holds 10^1000 Gems. Lifetime earnings were left unchanged.');
      toast('Unlimited Gems enabled');
      return;
    }
    const worldIds = ['home', 'candy', 'cosmic'];
    state.worldState ||= { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 0, candy: 0, cosmic: 0 }, economies: {} };
    state.worldState.economies ||= {};
    for (const worldId of worldIds) {
      state.worldState.economies[worldId] ||= {};
      state.worldState.economies[worldId].points = unlimited;
    }
    state.points = unlimited;
    render(); persist();
    report('All-world points enabled. Techy World, Candy World and Cosmic World each now hold 10^1000 points. World unlocks and lifetime stats were left unchanged.');
    toast('All worlds maxed');
    return;
  }
  if (name === 'unlockworld') {
    const worldId = (args[0] || '').toLowerCase();
    const worlds = ['home', 'candy', 'cosmic'];
    if (args.length !== 1 || !worlds.includes(worldId)) {
      report('Usage: unlockworld <home|candy|cosmic>');
      return;
    }
    state.worldState ||= { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 0, candy: 0, cosmic: 0 }, economies: {} };
    state.worldState.unlocked = [...new Set([...(state.worldState.unlocked || ['home']), worldId])];
    state.worldState.prestigeCounts ||= { home: 0, candy: 0, cosmic: 0 };
    persist(); render();
    report('Unlocked ' + ({ home: 'Techy World', candy: 'Candy World', cosmic: 'Cosmic World' }[worldId]) + '. This developer override does not grant Prestige.');
    return;
  }
  if (name === 'addsr') {
    const amount = Number(args[0]);
    if (args.length !== 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) {
      report('Usage: addsr <positive Save Rank EXP amount up to 1e9>');
      return;
    }
    const result = awardSaveRankExp(state, 'developer', { amount: Math.floor(amount), bypassDailyCap: true });
    if (!result.ok) { report('Save Rank EXP could not be added.'); return; }
    render(); persist();
    report('Added '+format(result.awarded)+' Save Rank EXP. SR '+state.saveRank.rank+' · '+format(state.saveRank.exp)+' / '+format(saveRankThreshold(state.saveRank.rank))+' EXP'+(result.rankUps.length?' · Rank up: '+result.rankUps.join(', '):'')+'.');
    if(result.rankUps.length) toast('Save Rank increased to SR '+state.saveRank.rank);
    return;
  }
  if (name === 'notifications') {
    if (args.length) { report('Usage: notifications'); return; }
    report(translate('Notification diagnostics') + '…');
    void getAndroidNotificationDiagnostics?.().then(result => report([
      translate('Android permission: {status}', { status: result.permission?.display || 'unknown' }),
      translate('Pending Android notifications: {count}', { count: result.pendingCount || 0 }),
      translate('Scheduled Android notifications: {count}', { count: result.scheduledCount || 0 })
    ].join('\n'))).catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'syncnotifications') {
    if (args.length) { report('Usage: syncnotifications'); return; }
    report(translate('Checking…'));
    void syncAndroidNotificationDelivery?.().then(result => report(translate('Notification reconciliation completed: {scheduled} scheduled, {cancelled} cancelled.', {
      scheduled: result?.scheduled || 0, cancelled: result?.cancelled || 0
    }))).catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'testnotification') {
    if (args.length) { report('Usage: testnotification'); return; }
    report(translate('Checking…'));
    void scheduleAndroidTestNotification?.({
      title: translate('Techy Clicker notification test'),
      body: translate('Your Android notification delivery is working.'),
      translate
    }).then(result => report(result?.ok
      ? translate('Test notification scheduled.')
      : translate('Notification test could not be scheduled: {reason}', { reason: result?.reason || 'unavailable' })))
      .catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'testmail') {
    const kind = (args[0] || 'reward').toLowerCase();
    if (args.length > 1 || !['reward','event','system','reminder'].includes(kind)) {
      report('Usage: testmail [reward|event|system|reminder]'); return;
    }
    const reward = kind === 'reward';
    const result = addNotification(state, {
      type: kind,
      title: reward ? 'Test delivery · Core supply crate' : 'Test delivery · ' + kind.toUpperCase(),
      body: reward ? 'A developer test letter with claimable attachments. Claiming it changes only this local save.' : 'This is a test letter sent by the developer mailbox command.',
      id: 'test-mail-' + Date.now().toString(36),
      priority: 'high',
      dedupeKey: null,
      rewards: reward ? { gems: 125, saveRankExp: 5 } : null,
      action: { page: 'wishes' }
    }, { preferences: { enabled: true, maxPerDay: 10 }, now: Date.now() });
    if (!result.ok) { report('Test letter could not be delivered: ' + result.reason); return; }
    renderNotificationCenter(); renderAttentionIndicators(); persist();
    report('Delivered test letter: ' + result.notification.title + (reward ? ' · +125 Gems · +5 Save Rank EXP' : '') + '. Open More → Mailbox.');
    return;
  }

  if (name === 'testanimation') {
    const action=(args[0]||'list').toLowerCase();
    if(action==='list'&&args.length===1){report('Available testanimation previews:\\n'+['gem_gain','confetti','tap','purchase','level_up','screen_shake','floating_text','sparkle_burst','coin_rain',...ANIMATION_CATALOG.map(item=>item.id)].map(id=>'• '+id).join('\\n'));return;}
    if(action==='gem_gain'&&args.length===1){animateGemsToWallet?.(250,null);report('Triggered Gem gain particles. No Gems were added.');return;}
    if(action==='confetti'&&args.length===1){
      const layer=document.createElement('div');Object.assign(layer.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'13000',overflow:'hidden'});
      const style=document.createElement('style');style.textContent='@keyframes tc-test-confetti{to{transform:translate3d(var(--drift),110vh,0) rotate(900deg)}}.tc-test-confetti{position:absolute;top:-15px;width:8px;height:13px;animation:tc-test-confetti var(--duration) linear forwards}';layer.append(style);
      for(let i=0;i<90;i++){const piece=document.createElement('i');piece.className='tc-test-confetti';piece.style.left=(Math.random()*100)+'%';piece.style.background=['#f7c948','#62d6b5','#9b8cff','#ff7d9d','#fff'][i%5];piece.style.setProperty('--drift',(Math.random()*240-120)+'px');piece.style.setProperty('--duration',(2.2+Math.random()*2.2)+'s');layer.append(piece);}
      document.body.append(layer);window.setTimeout(()=>layer.remove(),6000);report('Confetti animation started.');return;
    }
    if(['tap','purchase','level_up','screen_shake','floating_text','sparkle_burst','coin_rain'].includes(action)&&args.length===1){
      const layer=document.createElement('div');layer.className='tc-dev-animation-preview';Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'13010',pointerEvents:'none',display:'grid',placeItems:'center',overflow:'hidden'});
      const style=document.createElement('style');style.textContent='@keyframes tc-dev-pop{0%{opacity:0;transform:translateY(18px) scale(.45)}55%{opacity:1;transform:translateY(-5px) scale(1.12)}100%{opacity:0;transform:translateY(-42px) scale(.9)}}@keyframes tc-dev-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}@keyframes tc-dev-spark{0%{opacity:0;transform:scale(.2) rotate(0)}45%{opacity:1;transform:scale(1.25) rotate(90deg)}100%{opacity:0;transform:scale(.4) rotate(180deg)}}@keyframes tc-dev-rain{to{transform:translateY(110vh) rotate(720deg)}}.tc-dev-fx{font-weight:900;text-shadow:0 4px 18px #0008;animation:tc-dev-pop 1.15s ease-out both}.tc-dev-particle{position:absolute;top:-30px;font-size:24px;animation:tc-dev-rain 2.8s linear forwards}.tc-dev-spark{position:absolute;font-size:30px;animation:tc-dev-spark 1s ease-out both}';layer.append(style);
      const reduced=Boolean(settings?.reducedMotion);
      if(action==='screen_shake'){const target=document.querySelector('#app')||document.body;if(!reduced){target.animate([{transform:'translateX(0)'},{transform:'translateX(-7px)'},{transform:'translateX(7px)'},{transform:'translateX(-4px)'},{transform:'translateX(0)'}],{duration:420});}}
      else if(action==='coin_rain'){for(let i=0;i<32;i++){const p=document.createElement('span');p.className='tc-dev-particle';p.textContent='💎';p.style.left=(Math.random()*100)+'%';p.style.animationDelay=(Math.random()*.8)+'s';layer.append(p);}}
      else if(action==='sparkle_burst'){for(let i=0;i<18;i++){const p=document.createElement('span');p.className='tc-dev-spark';p.textContent='✦';p.style.left=(15+Math.random()*70)+'%';p.style.top=(15+Math.random()*70)+'%';p.style.animationDelay=(Math.random()*.35)+'s';layer.append(p);}}
      else {const label=document.createElement('div');label.className='tc-dev-fx';label.textContent=({tap:'＋1 TP',purchase:'PURCHASED!',level_up:'LEVEL UP!',floating_text:'+250 Gems'}[action]||'✨');label.style.fontSize='clamp(28px,7vw,54px)';label.style.color=action==='purchase'?'#f7c948':action==='level_up'?'#62d6b5':'white';if(reduced){label.style.animation='none';label.style.opacity='1';}layer.append(label);}
      document.body.append(layer);window.setTimeout(()=>layer.remove(),action==='coin_rain'?3600:1500);report('Played '+action+' animation preview. No gameplay values changed.');return;
    }
    if(ANIMATION_CATALOG.some(item=>item.id===action)&&args.length===1){document.body.append(createAnimationPreview(action,{document,reducedMotion:Boolean(settings?.reducedMotion)}));report('Opened animation preview: '+action+'.');return;}
    report('Usage: testanimation list | testanimation gem_gain | testanimation confetti | testanimation <animation-id>');return;
  }
  if (name === 'test' && (args[0]||'').toLowerCase()==='force_error' && args.length===1) {
    report('Scheduled a deliberate runtime error. Gameplay should continue after the global handler captures it.');
    window.setTimeout(()=>{throw new Error('Developer test: forced runtime error');},0);return;
  }
  if (name === 'testui') {
    const worlds = ['home', 'candy', 'cosmic'];
    const messages = [
      { id:'christmas', icon:'🎄', title:'Merry Christmas!', message:'May your progress get stronger, and may our family keep growing together. Thank you for being part of Techy Clicker!' },
      { id:'newyear', icon:'🎆', title:'Happy New Year!', message:'A fresh year, a fresh save of memories, and another chance to build something wonderful. Thank you for growing with Techy Clicker!' },
      { id:'valentine', icon:'💗', title:'Happy Valentine’s Day!', message:'A little reminder that the best things grow when we share them. Thanks for being part of this little corner of the internet!' },
      { id:'easter', icon:'🐣', title:'Happy Easter!', message:'Wishing you a bright day, a peaceful break, and a few lovely surprises along the way. Thanks for playing Techy Clicker!' },
      { id:'halloween', icon:'🎃', title:'Happy Halloween!', message:'May your night be full of cozy lights, silly scares, and treats worth collecting. Thanks for spending a little of your spooky season here!' },
      { id:'anniversary', icon:'🎂', title:'Happy Techy Clicker Anniversary!', message:'Another year of taps, ideas, fixes, and tiny victories. This project keeps growing because you are here. Thank you for being part of it!' }
    ];
    const list = () => report('Available testui previews:\n' + [
      'wish <home|candy|cosmic> <true|false>', 'travel_world <worldA> <worldB>', 'popup_confirm', 'popup_initial', 'popup_typedialog', 'popup_resourceupdate', 'popup_status <success|warning|error|info>', 'empty_state', 'loading', 'loading_error', 'toast_message <my message>',
      ...messages.map((item,index) => 'popup_messages' + (index + 1)),
      ...ANIMATION_CATALOG.map(item => item.id)
    ].map(item => '• ' + item).join('\n') + '\nAlias: testui animation <animation-id>');
    const openMessage = index => {
      const item=messages[index], overlay=document.createElement('div'), dialog=document.createElement('section');
      overlay.className='christmas-greeting-overlay'; overlay.setAttribute('role','presentation');
      dialog.className='christmas-greeting-card'; dialog.setAttribute('role','dialog'); dialog.setAttribute('aria-modal','true');
      const symbol=document.createElement('div'); symbol.className='christmas-greeting-icon'; symbol.textContent=item.icon;
      const eyebrow=document.createElement('p'); eyebrow.className='christmas-greeting-eyebrow'; eyebrow.textContent=translate('A LITTLE HOLIDAY MESSAGE');
      const title=document.createElement('h2'); title.textContent=translate(item.title);
      const message=document.createElement('p'); message.className='christmas-greeting-message'; message.textContent=translate(item.message);
      const close=document.createElement('button'); close.type='button'; close.className='christmas-greeting-continue'; close.textContent=translate('LET’S PLAY');
      const finish=()=>overlay.remove(); close.addEventListener('click',finish,{once:true});
      overlay.addEventListener('click',event=>{if(event.target===overlay)finish();});
      dialog.append(symbol,eyebrow,title,message,close); overlay.append(dialog); document.body.append(overlay); close.focus();
      report('Opened popup_messages'+(index+1)+' ('+item.id+').');
    };
    const type=(args[0]||'').toLowerCase();
    if(!type||type==='list'){if(args.length>1){report('Usage: testui list');return;}list();return;}
    if(type==='wish'){
      const worldId=(args[1]||'').toLowerCase(), force5=(args[2]||'').toLowerCase();
      if(args.length!==3||!worlds.includes(worldId)||!['true','false'].includes(force5)){report('Usage: testui wish <home|candy|cosmic> <true|false>');return;}
      const previewState=structuredClone(state);
      previewState.worldState ||= {unlocked:['home'],activeWorldId:'home',prestigeCounts:{home:0,candy:0,cosmic:0},economies:{}};
      previewState.worldState.activeWorldId=worldId;
      previewState.collection ||= {}; previewState.collection.wish ||= {}; previewState.collection.wish.byWorld ||= {};
      previewState.collection.wish.byWorld[worldId]={pity5:0,pity4:0};
      const result=performWishes(previewState,10,{rng:()=>force5==='true'?0:0.5,skipCost:true,skipRankAward:true});
      if(!result.ok){report('Wish preview failed: '+result.reason);return;}
      startWishReveal(result.results,10,{worldId});
      report('Opened isolated '+worldId+' Wish preview. Forced 5-star: '+force5+'. Save and Gems unchanged.');
      return;
    }

    if(type==='travel_world'){
      const from=(args[1]||'').toLowerCase(),to=(args[2]||'').toLowerCase();
      if(args.length!==3||!worlds.includes(from)||!worlds.includes(to)||from===to){report('Usage: testui travel_world <home|candy|cosmic> <home|candy|cosmic>');return;}
      if(!travelToWorld){report('World travel preview is unavailable.');return;}
      if((state.worldState?.activeWorldId||'home')!==from){report('Switch to '+from+' first, then run testui travel_world '+from+' '+to+'.');return;}
      travelToWorld(to);report('Started world travel cinematic: '+from+' → '+to+'.');return;
    }
    if(type==='toast_message'&&args.length>=2){toast(raw.trim().split(/\s+/).slice(2).join(' '));report('Displayed custom toast.');return;}
    if((type==='loading'||type==='loading_error')&&args.length===1){
      const cover=$('#startup-cover'),status=$('#startup-status'),spinner=$('#startup-spinner'),detail=$('#startup-error-detail'),retry=$('#startup-retry'),updates=$('#startup-check-updates');
      if(!cover||!status||!spinner||!detail){report('The shared startup screen is unavailable.');return;}
      if(cover.querySelector('.tc-startup-test-controls')){report('The startup screen preview is already open.');return;}
      const previous={className:cover.className,status:status.textContent,spinnerClass:spinner.className,detailText:detail.textContent,detailClass:detail.className,retryClass:retry?.className,updatesClass:updates?.className};
      const controls=document.createElement('div');controls.className='tc-startup-test-controls startup-error-actions';controls.style.cssText='display:flex;flex-direction:column;gap:10px;align-items:center;margin-top:18px;position:relative;z-index:2';
      const label=document.createElement('label');label.textContent='TEST MESSAGE';label.style.cssText='display:flex;flex-direction:column;gap:6px;align-items:center;font-size:12px;letter-spacing:.08em';
      const select=document.createElement('select');select.style.cssText='max-width:min(82vw,320px);padding:10px 12px;border-radius:10px';
      ['Preparing your game…','Loading resources…','Restoring your save…','Preparing your world…','Warming up the generators…','Connecting the stars…','Almost there…'].forEach(message=>{const option=document.createElement('option');option.value=message;option.textContent=message;select.append(option);});
      const exit=document.createElement('button');exit.type='button';exit.className='buy-button';exit.textContent='EXIT PREVIEW';
      const restore=()=>{cover.className=previous.className;status.textContent=previous.status;spinner.className=previous.spinnerClass;detail.textContent=previous.detailText;detail.className=previous.detailClass;if(retry&&previous.retryClass!==undefined)retry.className=previous.retryClass;if(updates&&previous.updatesClass!==undefined)updates.className=previous.updatesClass;controls.remove();};
      select.addEventListener('change',()=>{status.textContent=select.value;});
      exit.addEventListener('click',restore,{once:true});
      label.append(select);controls.append(label,exit);
      cover.classList.remove('is-hidden','has-error');status.textContent=type==='loading_error'?'Could not load local game engine':select.value;
      detail.classList.add('hidden');retry?.classList.add('hidden');updates?.classList.add('hidden');
      if(type==='loading_error'){cover.classList.add('has-error');spinner.classList.add('hidden');detail.textContent='[Developer preview] Simulated startup failure. Your save and game data are unchanged.';detail.classList.remove('hidden');}
      else {spinner.classList.remove('hidden');}
      cover.append(controls);report(type==='loading_error'?'Opened the real startup error screen in preview mode. EXIT PREVIEW restores the game.':'Opened the real startup loading screen. Choose a status message, then EXIT PREVIEW.');return;
    }
    if(type==='popup_status'&&args.length===2&&['success','warning','error','info'].includes((args[1]||'').toLowerCase())){
      const kind=args[1].toLowerCase(),content={success:['✓','All done!','The action completed successfully.'],warning:['⚠','Heads up','This is a warning-state preview.'],error:['✕','Something went wrong','This is an error-state preview.'],info:['ⓘ','For your information','This is an informational-state preview.']}[kind];
      const overlay=document.createElement('div');overlay.className='context-help-dialog';overlay.setAttribute('role','presentation');
      const panel=document.createElement('section');panel.className='context-help-sheet';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
      const heading=document.createElement('header');heading.className='context-help-heading';const title=document.createElement('h2');title.textContent=content[1];const close=document.createElement('button');close.type='button';close.className='context-help-close';close.textContent='×';close.setAttribute('aria-label','Close');
      const body=document.createElement('div');body.className='context-help-content';const icon=document.createElement('div');icon.textContent=content[0];icon.style.cssText='font-size:42px;text-align:center;margin:8px 0 16px';const message=document.createElement('p');message.textContent=content[2];const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='buy-button';dismiss.textContent='GOT IT';
      const finish=()=>overlay.remove();close.addEventListener('click',finish);dismiss.addEventListener('click',finish);overlay.addEventListener('click',event=>{if(event.target===overlay)finish();});heading.append(title,close);body.append(icon,message,dismiss);panel.append(heading,body);overlay.append(panel);document.body.append(overlay);dismiss.focus();report('Opened '+kind+' status popup preview.');return;
    }
    if(type==='empty_state'&&args.length===1){
      const overlay=document.createElement('div');overlay.className='context-help-dialog';overlay.setAttribute('role','presentation');
      const panel=document.createElement('section');panel.className='context-help-sheet';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
      panel.innerHTML='<header class="context-help-heading"><h2>Nothing here yet</h2><button type="button" class="context-help-close" aria-label="Close">×</button></header><div class="context-help-content" style="text-align:center;padding:28px 20px"><div style="font-size:46px">📭</div><p>Your collection is waiting for its first entry.</p><button type="button" class="buy-button" data-close>GOT IT</button></div>';
      const finish=()=>overlay.remove();overlay.querySelector('.context-help-close')?.addEventListener('click',finish);overlay.querySelector('[data-close]')?.addEventListener('click',finish);overlay.addEventListener('click',event=>{if(event.target===overlay)finish();});overlay.append(panel);document.body.append(overlay);report('Opened empty-state preview.');return;
    }
    if(type==='popup_resourceupdate'&&args.length===1){
      const overlay=document.createElement('div');overlay.className='animation-lab-backdrop';overlay.style.zIndex='13002';
      const panel=document.createElement('section');panel.className='animation-lab';panel.style.maxWidth='460px';
      panel.innerHTML='<header><div><span class="kicker">RESOURCE UPDATE</span><h2>Update available</h2><p>A new game-resource version is ready.</p></div><button class="text-button" data-close>CLOSE</button></header><div class="animation-lab-stage"><p data-status>Version 1.0.999 · Ready to download</p><button class="buy-button" data-confirm>CONFIRM DOWNLOAD</button><div hidden data-download><div style="height:9px;background:#26343a;border-radius:9px;overflow:hidden;margin:18px 0"><span data-bar style="display:block;width:0;height:100%;background:var(--mint)"></span></div><strong data-progress>0% · 0.0 MB</strong></div></div>';
      const close=()=>overlay.remove();panel.querySelector('[data-close]').addEventListener('click',close);panel.querySelector('[data-confirm]').addEventListener('click',()=>{panel.querySelector('[data-download]').hidden=false;panel.querySelector('[data-confirm]').disabled=true;const total=(24+Math.random()*86).toFixed(1);let percent=0;const timer=window.setInterval(()=>{if(!overlay.isConnected){window.clearInterval(timer);return;}percent=Math.min(100,percent+Math.random()*11+3);panel.querySelector('[data-bar]').style.width=percent+'%';panel.querySelector('[data-progress]').textContent=Math.round(percent)+'% · '+(Number(total)*percent/100).toFixed(1)+' / '+total+' MB';if(percent>=100){window.clearInterval(timer);panel.querySelector('[data-status]').textContent='Download complete · ready to restart';}},300);});
      overlay.addEventListener('click',event=>{if(event.target===overlay)close();});overlay.append(panel);document.body.append(overlay);report('Opened simulated resource-update prompt. No files are downloaded.');return;
    }
    if(type==='popup_confirm'&&args.length===1){
      const source=document.querySelector('#prestige-confirm-modal');
      if(!source){report('Confirmation popup template unavailable.');return;}
      const preview=source.cloneNode(true); preview.removeAttribute('id'); preview.classList.remove('hidden');
      preview.querySelectorAll('[id]').forEach(node=>{node.id='testui-'+node.id;});
      const title=preview.querySelector('h2');if(title)title.textContent='Confirm action?';
      const accept=preview.querySelector('.prestige-confirm-actions .buy-button');
      if(accept){accept.textContent='CONFIRM PREVIEW';accept.disabled=true;}
      const close=()=>preview.remove();
      preview.querySelector('.prestige-confirm-actions .text-button')?.addEventListener('click',close);
      preview.addEventListener('click',event=>{if(event.target===preview)close();});
      document.body.append(preview);report('Opened confirmation preview. Confirm action disabled.');return;
    }
    if(type==='popup_initial'&&args.length===1){document.body.append(createUiTestLab());report('Opened isolated first-launch preview.');return;}
    if(type==='popup_typedialog'&&args.length===1){
      const overlay=document.createElement('div');overlay.className='context-help-dialog';overlay.setAttribute('role','presentation');
      overlay.innerHTML='<section class="context-help-sheet" role="dialog" aria-modal="true"><header class="context-help-heading"><h2>Enter a value</h2><button type="button" class="context-help-close" aria-label="Close">×</button></header><div class="context-help-content"><p>Type-dialog preview. Nothing is submitted or saved.</p><label for="testui-type-input">Display name</label><input id="testui-type-input" type="text" value="Preview Player" maxlength="32"><div class="dialog-actions"><button type="button" class="text-button" data-cancel>CANCEL</button><button type="button" class="buy-button" data-submit>CONTINUE</button></div><p data-result role="status"></p></div></section>';
      const close=()=>overlay.remove();overlay.querySelector('.context-help-close').addEventListener('click',close);overlay.querySelector('[data-cancel]').addEventListener('click',close);
      overlay.querySelector('[data-submit]').addEventListener('click',()=>{overlay.querySelector('[data-result]').textContent='Preview input: '+overlay.querySelector('#testui-type-input').value;});
      overlay.addEventListener('click',event=>{if(event.target===overlay)close();});document.body.append(overlay);overlay.querySelector('#testui-type-input').focus();
      report('Opened type-dialog preview. Input is not saved.');return;
    }
    const messageMatch=type.match(/^popup_messages([0-9]+)$/);
    if(messageMatch&&args.length===1){const index=Number(messageMatch[1])-1;if(index<0||index>=messages.length){report('Use popup_messages1 through popup_messages6.');return;}openMessage(index);return;}
    const animationId=type==='animation'?(args[1]||'').toLowerCase():type;
    if((type==='animation'&&args.length===2)||(type!=='animation'&&args.length===1)){
      if(ANIMATION_CATALOG.some(item=>item.id===animationId)){document.body.append(createAnimationPreview(animationId,{document,reducedMotion:Boolean(settings?.reducedMotion)}));report('Opened animation preview: '+animationId+'.');return;}
    }
    report('Unknown testui preview. Use testui list.');
    return;
  }
  if (name === 'testminigames' || name === 'testminigame') {
    if (name === 'testminigame' && args.length) {
      const id = args[0].toLowerCase();
      const stage = args.length > 1 ? Number(args[1]) : 1;
      if (args.length > 2 || !ARCADE_GAME_IDS.includes(id) || !Number.isInteger(stage) || stage < 1 || stage > 20) {
        report('Usage: testminigame <game-id> [stage 1-20]. Use testminigames to browse all ten games.');
        return;
      }
      setMinigameDevLaunch({ id, stage });
      setPage('minigames');
      report('Launching isolated test run: ' + id + ' · stage ' + stage + '. No rewards or player records will be changed.');
      return;
    }
    if (args.length) { report('Usage: testminigames'); return; }
    document.body.append(createMinigameDevSuite({
      onLaunch: launch => {
        setMinigameDevLaunch(launch);
        setPage('minigames');
        const output = $('#dev-command-output');
        if (output) output.textContent = 'Test launch ready: ' + launch.id + ' · stage ' + launch.stage + '. Rewards and player records are disabled.';
      }
    }));
    report('Arcade developer suite opened. All ten games have isolated quick-launch controls.');
    return;
  }
  if (name === 'gems') {
    if(args.length){report('Usage: gems');return;}
    report('Gem balance: '+format(state.gems||0)+'.');
    return;
  }
  if ((name === 'give' && args[0]?.toLowerCase()==='gems') || name === 'gems+') {
    const amount = Number(args[name==='give'?1:0]);
    if ((name==='give'?args.length!==2:args.length!==1) || !Number.isFinite(amount) || amount<=0 || amount>1e12) { report('Usage: give gems <positive amount>'); return; }
    const value=Math.floor(amount), sourceRect=$('#dev-command-input')?.getBoundingClientRect?.()||null; if(!canGrantGems(state,value)){report('Gem wallet is full or the amount is invalid.');return;} const result=grantGems(state,value); if(!result.ok){report('Gem grant failed.');return;} render(); animateGemsToWallet(result.amount,sourceRect); persist();
    report('Added '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('+'+format(value)+' Gems'); return;
  }
  if (name === 'take' && args[0]?.toLowerCase()==='gems') {
    const amount=Number(args[1]);
    if(args.length!==2||!Number.isFinite(amount)||amount<=0||amount>1e12){report('Usage: take gems <positive amount>');return;}
    const value=Math.floor(amount); if(compareCurrency(state.gems,value)<0){report('Not enough Gems. Balance: '+format(state.gems||0)+'.');return;}
    state.gems=subtractCurrencyValue(state.gems,value); render(); persist(); report('Removed '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('-'+format(value)+' Gems'); return;
  }
  if (name === 'money' || name === 'give' || name === 'points') {
    const amount = name==='give' ? Number(args[0]) : (args.length ? Number(args[0]) : 1000);
    if (args.length > 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e15) {
      report('Usage: money <positive amount up to 1e15>');
      return;
    }
    const value = Math.floor(amount);
    state.points = addCurrencyValue(state.points,value);
    state.lifetimePoints = addCurrencyValue(state.lifetimePoints,value);
    render(); persist();
    report('Added ' + format(value) + ' Tech Points. Balance: ' + format(state.points) + '.');
    toast('+' + format(value) + ' Tech Points');
    return;
  }
  if (name === 'daily') {
    if (args.length === 1 && args[0].toLowerCase() === 'reset') {
      state.lastDailyClaim = 0;
      state.lastDailyDay = '';
      state.dailyStreak = 0;
      persist();
      renderDailyPopup();
      report('Daily reward state reset. Day 1 popup is ready.');
      return;
    }
    if (args.length) { report('Usage: daily or daily reset'); return; }
    renderDailyPopup(true);
    report('Daily reward popup opened in preview mode. No reward was claimed.');
    return;
  }
  report('Unknown command. Type help for available commands.');
}

function renderSaveEditor() {
  const state = getState();
  const field=$('#dev-save-json'); if(field)field.value=JSON.stringify(state,null,2);
  const status=$('#dev-save-status'); if(status)status.textContent='Local save · '+Object.keys(state).length+' fields';
}

async function applySaveEditor() {
  const state = getState();
  const status=$('#dev-save-status');
  try {
    const parsed=JSON.parse($('#dev-save-json').value);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Save must be a JSON object.');
    const bad=new Set(['__proto__','prototype','constructor']);
    const scan=v=>{if(!v||typeof v!=='object')return;for(const k of Object.keys(v)){if(bad.has(k))throw new Error('Unsafe property: '+k);scan(v[k]);}};
    scan(parsed);
    const currencyKeys=['points','gems','lifetimePoints','lifetimeGemsEarned','perClick','upgradeCost'];
    for(const key of currencyKeys)if(parsed[key]!==undefined&&!((typeof parsed[key]==='string'&&/^\d+$/.test(parsed[key]))||(typeof parsed[key]==='number'&&Number.isFinite(parsed[key])&&Number.isInteger(parsed[key])&&parsed[key]>=0)))throw new Error(key+' must be a non-negative whole-number balance or decimal string.');
    const numeric=['perSecond','passiveProgress','upgradeLevel','prestige','prestigeCost','prestigeMultiplier','cores','permanentClickLevel','permanentIncomeLevel','permanentDiscountLevel' ,'totalClicks','lastDailyClaim','dailyStreak'];
    for(const key of numeric)if(parsed[key]!==undefined&&(!Number.isFinite(Number(parsed[key]))||Number(parsed[key])<0))throw new Error(key+' must be a non-negative number.');
    if(parsed.generatorCounts!==undefined&&(!Array.isArray(parsed.generatorCounts)||parsed.generatorCounts.length>GENERATORS.length||parsed.generatorCounts.some(v=>!Number.isFinite(Number(v))||Number(v)<0)))throw new Error('Invalid generatorCounts array.');
    if(parsed.achievements!==undefined&&(!Array.isArray(parsed.achievements)||parsed.achievements.some(v=>typeof v!=='string')))throw new Error('Invalid achievements array.');
    if(parsed.gemUpgrades!==undefined&&(!parsed.gemUpgrades||typeof parsed.gemUpgrades!=='object'||Array.isArray(parsed.gemUpgrades)||Object.entries(parsed.gemUpgrades).some(([k,v])=>!['tap','income','discount'].includes(k)||!Number.isInteger(Number(v))||Number(v)<0||Number(v)>5)))throw new Error('gemUpgrades must contain valid tap, income and discount levels from 0 to 5.');
    // The editor JSON is a gameplay-data payload, not an authority for the storage revision.
    // Keep the live revision so applying an older editor snapshot cannot impersonate an external write.
    const next={...state,...parsed,version:4,saveRevision:state.saveRevision};
    next.generatorCounts=Array.from({length:GENERATORS.length},(_,i)=>Math.floor(Number(next.generatorCounts?.[i])||0));
    for(const key of numeric)next[key]=Math.max(0,Number(next[key])||0);
    for(const key of currencyKeys)if(next[key]!==undefined)next[key]=currencyStateValue(toCurrencyBigInt(next[key]));
    next.gemUpgrades={tap:0,income:0,discount:0,...(next.gemUpgrades||{})};
    for(const key of ['tap','income','discount'])next.gemUpgrades[key]=Math.max(0,Math.min(5,Math.floor(Number(next.gemUpgrades[key])||0)));
    next.achievements=Array.isArray(next.achievements)?next.achievements:[];
    recalculateRate(next); setState(next); await persist(); render(); renderSaveEditor();
    if(status)status.textContent='JSON applied and saved locally.';
    toast('Save data updated');
  } catch(error) { if(status)status.textContent='Not applied · '+(error.message||String(error)); }
}

  return { runDevCommand, renderSaveEditor, applySaveEditor };
}
