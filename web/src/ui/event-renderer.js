// Seasonal and beta event page renderer.
export function createEventRenderer({ $, getState, getEventView, getCompletedEventArchive, setLocalizedText, getVisibleEventContent, hasUnreadEventContent, markEventContentRead, persist, renderAttentionIndicators, translate = value => value }) {
  const renderEventsPage = () => {
    const state = getState();
    const view=getEventView(state), disabled=$('#events-disabled-card'), seasonal=$('#seasonal-event-card'), beta=$('#beta-event-card');
      renderEventArchive();
      disabled?.classList.toggle('hidden',view.enabled);seasonal?.classList.toggle('hidden',!view.enabled||!view.seasonal);beta?.classList.toggle('hidden',!view.enabled);
      // Opening the Events page is the acknowledgement. Mark only the content
      // currently visible for this event configuration, and persist once.
      const visibleContent = view.enabled ? getVisibleEventContent() : [];
      let readStateChanged = false;
      for (const item of visibleContent) {
        if (!hasUnreadEventContent(state, [item])) continue;
        readStateChanged = markEventContentRead(state, item.id, item.contentVersion) || readStateChanged;
      }
      if (readStateChanged) void persist();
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
  const escape = value => String(value ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const renderEventArchive = () => {
    const target = $('#event-archive-list'); if (!target) return;
    const items = getCompletedEventArchive();
    target.innerHTML = items.length ? items.map(item => {\n      const rewards=Array.isArray(item.rewards)?item.rewards:[];\n      const rewardRows=rewards.map(reward=>'<li class="event-archive-reward event-archive-reward-'+escape(reward.status)+'"><span>'+escape(translate(reward.title))+'</span><b>'+escape(translate(reward.status==='claimed'?'CLAIMED':reward.status==='earned'?'EARNED · NOT CLAIMED':'MISSED'))+'</b><small>'+Number(reward.progress||0).toLocaleString()+' / '+Number(reward.target||0).toLocaleString()+' · +'+Number(reward.reward||0)+' Gems</small></li>').join('');\n      return '<article class="event-archive-entry event-archive-'+escape(item.theme||'seasonal')+'"><span class="event-archive-icon">'+escape(item.icon)+'</span><div><span class="kicker">'+escape(translate('COMPLETED EVENT'))+'</span><h2>'+escape(translate(item.name))+'</h2><p>'+escape(translate(item.subtitle))+'</p><small>'+escape(translate(item.dates))+' · '+escape(translate('Archived'))+' '+escape(new Date(item.completedAt).toLocaleDateString())+'</small><div class="event-archive-badges"><span>'+escape(translate('EVENT BADGE'))+'</span><span>'+escape(translate('DECORATION'))+' · '+escape(translate(item.theme||'seasonal'))+'</span></div><h3>'+escape(translate('REWARD HISTORY'))+'</h3><ul class="event-archive-rewards">'+(rewardRows||'<li>'+escape(translate('No reward records were available for this event.'))+'</li>')+'</ul></div></article>';\n    }).join('') : '<div class="event-archive-empty"><span>▣</span><h2>'+escape(translate('No completed events yet'))+'</h2><p>'+escape(translate('When a seasonal event ends or changes, it will be saved here for you to revisit.'))+'</p></div>';
  };
  return { renderEventsPage, renderEventArchive };
}
