// Seasonal and beta event page renderer.
export function createEventRenderer({ $, getState, getEventView, setLocalizedText, getVisibleEventContent, hasUnreadEventContent, markEventContentRead, persist, renderAttentionIndicators, translate = value => value }) {
  const eventsRoot = $('.events-screen');
  eventsRoot?.addEventListener('click', event => {
    const acknowledge = event.target.closest('#acknowledge-events');
    if (!acknowledge) return;
    const state = getState();
    const items = getVisibleEventContent();
    let changed = false;
    for (const item of items) {
      if (!hasUnreadEventContent(state, [item])) continue;
      changed = markEventContentRead(state, item.id, item.contentVersion) || changed;
    }
    if (!changed) return;
    void persist();
    renderEventsPage();
  });

  const renderEventsPage = () => {
    const state = getState();
    const view=getEventView(state), disabled=$('#events-disabled-card'), seasonal=$('#seasonal-event-card'), beta=$('#beta-event-card');
      disabled?.classList.toggle('hidden',view.enabled);seasonal?.classList.toggle('hidden',!view.enabled||!view.seasonal);beta?.classList.toggle('hidden',!view.enabled);
      const acknowledge = $('#acknowledge-events');
      const visibleContent = getVisibleEventContent();
      if (acknowledge) {
        acknowledge.hidden = !view.enabled || !hasUnreadEventContent(state, visibleContent);
        acknowledge.setAttribute('aria-label', translate('Events, new content unread'));
        acknowledge.title = translate('Events, new content unread');
      }
      if(!view.enabled){ renderAttentionIndicators(); return; }
      if(view.seasonal){$('#seasonal-event-icon').textContent=view.seasonal.icon;$('#seasonal-event-name').textContent=view.seasonal.name;$('#seasonal-event-dates').textContent=view.seasonal.dates;$('#seasonal-event-description').textContent=view.seasonal.subtitle;}
      const claimed=view.tasks.filter(task=>task.claimed).reduce((sum,task)=>sum+task.reward,0);
      setLocalizedText($('#beta-event-summary'), '{claimed} / {total} rewards claimed · {remaining} Gems remaining', { claimed: view.claimedCount, total: view.tasks.length, remaining: view.betaRewardTotal-claimed });
      const list=$('#beta-task-list');if(!list)return;
      list.innerHTML=view.tasks.map(task=>'<article class="beta-task '+(task.complete&&!task.claimed?'event-reward-ready':'')+'" data-event-task-ready="'+(task.complete&&!task.claimed?'true':'false')+'" data-event-task-id="'+task.id+'"><div class="beta-task-top"><div><strong>'+task.title+'</strong><p>'+task.description+'</p></div><span class="beta-task-reward">+'+task.reward+' ◆</span></div><div class="beta-task-progress"><span style="width:'+task.percent+'%"></span></div><div class="beta-task-bottom"><small>'+(task.metric==='playSeconds'?Math.floor(task.progress/60)+' / 5 min':Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString())+'</small><button class="buy-button" data-claim-beta="'+task.id+'" '+(!task.complete||task.claimed?'disabled':'')+'>'+(task.claimed?'CLAIMED':task.complete?'CLAIM REWARD':'IN PROGRESS')+'</button></div></article>').join('');
      const readyTask = list.querySelector('.beta-task.event-reward-ready');
      if (readyTask) {
        const cue = document.createElement('div');
        cue.className = 'event-attention-cue';
        cue.textContent = '↓ REWARD READY · CLAIM YOUR EVENT REWARD';
        readyTask.classList.add('event-guided-target');
        readyTask.prepend(cue);
      }
      renderAttentionIndicators();
  };
  return { renderEventsPage };
}
