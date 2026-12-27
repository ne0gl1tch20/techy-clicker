import { compareCurrency } from '../core/bigint-currency.js';
import { getEmployeePerkLabel, getTeamHireGemCost, getTeamSlotCapacityForRank } from '../core/team.js';
function escapeHtml(value){return String(value??'').replace(/[&<>\"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[char]));}
// Team roster presentation. Hiring, leveling and rest actions remain in the game controller.
export function createTeamRenderer({
  $, getState, normalizeTeamState, getTeamBonuses, getTeamRoster,
  getTeamChillRoster, getTeamCandidates, getTeamPresets, renderPersonPortrait, format, nextSlotCost, translate = value => value, renderMarkup
}) {
  const writeMarkup = (target, markup) => { if (renderMarkup) renderMarkup(target, markup); else target.innerHTML = markup; };
  let teamLayoutMode = 'grid';
  let activeTeamTab = 'hired';
  const teamExpandedSections = new Set();
  function renderTeam() {
    const state = getState();
  const team=normalizeTeamState(state), bonuses=getTeamBonuses(state);
  const capacity=$('#team-capacity'), power=$('#team-power'), count=$('#team-roster-count'), chillCount=$('#team-chill-count');
  if(capacity)capacity.textContent=team.employees.length+' / '+team.slots+' HIRED';
  if(power)power.textContent='+'+Math.round((bonuses.tapMultiplier-1)*100)+'% TAP';
  if(count)count.textContent=team.employees.length+' / '+team.slots+' HIRED';
  if(chillCount)chillCount.textContent=team.resting.length+' RESTING';
  const hiredTabCount=$('#team-tab-hired-count'), chillTabCount=$('#team-tab-chill-count');
  if(hiredTabCount)hiredTabCount.textContent=team.employees.length+' / '+team.slots;
  if(chillTabCount)chillTabCount.textContent=team.resting.length+' resting';
  document.querySelectorAll('[data-team-tab]').forEach(button=>{const active=button.dataset.teamTab===activeTeamTab;button.classList.toggle('is-active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
  document.querySelectorAll('[data-team-panel]').forEach(panel=>{panel.hidden=panel.dataset.teamPanel!==activeTeamTab;});
  document.querySelectorAll('[data-team-layout]').forEach(button=>{
    const active=button.dataset.teamLayout===teamLayoutMode;
    button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
  });
  const roster=$('#team-roster'), chill=$('#team-chill'), candidates=$('#team-candidates'), hired=getTeamRoster(state);
  const layoutClass=teamLayoutMode==='list'?'team-grid team-list':'team-grid';
  [roster,chill,candidates].forEach(target=>{if(target)target.className=layoutClass;});
  const cardTop=item=>'<div class="team-card-top"><div class="team-portrait '+(item.color||'violet')+'">'+renderPersonPortrait(item)+'</div><div class="team-card-title"><strong>'+item.name+'</strong><small>'+item.role+'</small>'+(item.essential?'<span class="team-essential">ESSENTIAL PERSONNEL</span>':item.isCharacter?'<span class="team-essential">'+item.rarity+'★ WISH CHARACTER</span>':'')+'</div></div>';
  const renderPeople=(items,section,renderCard)=>items.slice(0,teamExpandedSections.has(section)?items.length:8).map(renderCard).join('')+(items.length>8?'<button type="button" class="team-expand-toggle" data-team-expand-section="'+section+'" aria-expanded="'+teamExpandedSections.has(section)+'">'+(teamExpandedSections.has(section)?'SHOW LESS':'SHOW ALL · '+(items.length-8)+' MORE')+'</button>':'');
  if(roster)writeMarkup(roster,Array.from({length:team.slots},(_,slotIndex)=>{
    const item=hired[slotIndex];
    if(!item)return '<button type="button" class="team-empty-slot" data-team-empty-slot="'+slotIndex+'" aria-label="'+escapeHtml(translate('Candidates'))+' · '+(slotIndex+1)+'"><span class="team-empty-slot-plus" aria-hidden="true">+</span><small>'+(slotIndex+1)+'</small></button>';
    const level=team.levels[item.id]||0,cost=Math.floor(500*Math.pow(level+1,2)*(1+item.cost/12000));
    return '<article class="team-card team-slot-card" data-team-slot="'+slotIndex+'">'+cardTop(item)+'<p class="team-card-description">'+item.description+'</p><div class="team-perk">'+getEmployeePerkLabel(item,level)+'</div><div class="team-card-actions"><button class="buy-button" data-level-employee="'+item.id+'" '+(level>=20||compareCurrency(state.points,cost)<0?'disabled':'')+'><b>'+(level>=20?'MAX LEVEL':format(cost)+' TP')+'</b><small>'+(level>=20?'MAXED':'PROMOTE')+'</small></button><button class="team-rest-button" data-rest-employee="'+item.id+'" aria-label="Send '+item.name+' to the Chill slots">☕ Take a break</button></div></article>';
  }).join(''));
  const resting=getTeamChillRoster(state);
  if(chill)writeMarkup(chill,resting.length?renderPeople(resting,'break',item=>{
    const level=team.levels[item.id]||0;
    // Rehiring only needs an open team slot; returning teammates are free.
    return '<article class="team-card team-resting-card">'+cardTop(item)+'<p class="team-card-description">Taking a well-earned break. Level and progress are preserved.</p><span class="team-resting-label">ON BREAK · LVL '+(level+1)+'</span><button class="buy-button" data-hire-employee="'+item.id+'" '+(team.employees.length>=team.slots?'disabled':'')+'><b>FREE</b><small>'+(team.employees.length>=team.slots?'NO OPEN SLOT':'REHIRE')+'</small></button></article>';
  }):'<p class="team-footnote">No one is on break right now. Send a teammate here whenever they need time off.</p>');
  const available=getTeamCandidates(state);
  if(candidates)writeMarkup(candidates,available.length?renderPeople(available,'inventory',item=>{
    const full=team.employees.length>=team.slots,gemCost=getTeamHireGemCost(item);
    return '<article class="team-card">'+cardTop(item)+'<p class="team-card-description">'+item.description+'</p><div class="team-perk">'+item.perk+'</div><button class="buy-button" data-hire-employee="'+item.id+'" '+(full||compareCurrency(state.gems,gemCost)<0?'disabled':'')+'><b>'+format(gemCost)+' '+escapeHtml(translate('Gems'))+'</b><small>'+(full?'NO OPEN SLOT':'HIRE')+'</small></button></article>';
  }):'<p class="team-footnote">Every available specialist has joined your company or is taking a break.</p>');
  const presetHost=$('#team-presets');
  if(presetHost){
    const presets=getTeamPresets(state);
    writeMarkup(presetHost,presets.length?presets.map(preset=>{
      const previewState=structuredClone(state);
      previewState.team={...structuredClone(team),employees:[...preset.employees],resting:[...preset.resting]};
      if(Object.hasOwn(preset,'activeCharacterId')){const worldId=state.worldState?.activeWorldId||'home';previewState.collection={...state.collection,activeCharacterId:preset.activeCharacterId,activeCharacterIds:{...(state.collection?.activeCharacterIds||{}),[worldId]:preset.activeCharacterId}};}
      const preview=getTeamBonuses(previewState);
      const active=preset.employees.length===team.employees.length&&preset.employees.every(id=>team.employees.includes(id))&&preset.resting.length===team.resting.length&&preset.resting.every(id=>team.resting.includes(id))&&(!Object.hasOwn(preset,'activeCharacterId')||preset.activeCharacterId===(state.collection?.activeCharacterId||null));
      return '<article class="team-preset-card"><div><strong>'+escapeHtml(preset.name)+'</strong><small>'+preset.employees.length+' active · '+preset.resting.length+' resting · +'+Math.round((preview.tapMultiplier-1)*100)+'% tap · +'+Math.round((preview.incomeMultiplier-1)*100)+'% production · '+(preset.activeCharacterId?escapeHtml(translate('Active character'))+': '+escapeHtml(preset.activeCharacterId):escapeHtml(translate('No active character')))+'</small></div><div class="team-preset-actions"><button type="button" data-team-preset-load="'+escapeHtml(preset.id)+'" '+(active?'disabled':'')+'>'+(active?'ACTIVE':'APPLY')+'</button><button type="button" data-team-preset-rename="'+escapeHtml(preset.id)+'">RENAME</button><button type="button" data-team-preset-update="'+escapeHtml(preset.id)+'">UPDATE</button><button type="button" data-team-preset-delete="'+escapeHtml(preset.id)+'">DELETE</button></div></article>';
    }).join(''):'<p class="team-footnote">No saved setups yet. Save your current roster to build your first preset.</p>');
  }
  const expand=$('#team-expand'),cost=nextSlotCost(state),slotLimit=getTeamSlotCapacityForRank(state.saveRank?.rank);
  if(expand){
    expand.hidden=team.slots>=slotLimit;
    expand.disabled=compareCurrency(state.gems,cost)<0;
    expand.innerHTML='<b>'+escapeHtml(translate('Expand hiring capacity'))+'</b><small>'+escapeHtml(format(cost))+' '+escapeHtml(translate('Gems'))+' · '+team.slots+'/'+slotLimit+'</small>';
    expand.setAttribute('aria-label',translate('Expand hiring capacity')+' · '+format(cost)+' '+translate('Gems'));
  }
  }
  function setLayoutMode(mode) { teamLayoutMode = mode === 'list' ? 'list' : 'grid'; }
  function setTeamTab(tab) { activeTeamTab = ['hired','chill','candidates','presets'].includes(tab) ? tab : 'hired'; }
  function toggleExpandedSection(section) {
    if (teamExpandedSections.has(section)) teamExpandedSections.delete(section);
    else teamExpandedSections.add(section);
  }
  return { renderTeam, setLayoutMode, setTeamTab, toggleExpandedSection };
}
