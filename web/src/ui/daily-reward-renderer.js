import { t } from '../core/i18n.js';
// Daily reward modal renderer. Reward eligibility and claiming stay in core.
export function createDailyRewardRenderer({ $, getDailyInfo, format, dailyRewards }) {
  const renderDailyPopup = force => {
    const info=getDailyInfo(), modal=$('#daily-reward-modal');
      if(!modal)return;
      $('#daily-reward-amount').textContent='+'+format(info.reward);
      const currency=$('#daily-reward-currency'); if(currency)currency.textContent=t('GEMS');
      const title=$('#daily-reward-title'); if(title)title.textContent=t('Daily Gem Reward');
      $('#daily-reward-streak').textContent=t('Day {day} streak', { day: info.day });
      const schedule=$('#daily-reward-schedule');
      if(schedule){
        schedule.replaceChildren();
        for(let day=1;day<=7;day++){
          const item=document.createElement('div');
          item.className='daily-reward-day'+(day===7?' daily-reward-day-gift':'')+(day===info.day?' is-current':'');
          const label=document.createElement('span'); label.textContent=t('DAY {day}', { day });
          const amount=document.createElement('strong'); amount.textContent=(day===7?'✦ ':'+')+format(dailyRewards[day-1]);
          const currency=document.createElement('small'); currency.textContent=t('GEMS');
          item.append(label,amount,currency); schedule.append(item);
        }
      }
      modal.classList.toggle('hidden',info.claimed && !force);
      modal.setAttribute('aria-hidden',String(info.claimed && !force));
  };
  return { renderDailyPopup };
}
