import { createElement as h, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { renderPetPortrait } from '../team-portraits.js';

// Pet cards deliberately use the Teams card primitives so both screens share
// the same card geometry, portrait, typography, perk panel and action layout.
function PetTeamCard({item,collection=false,reaction,onPet,onEquip,onUnequip,onFeed,model,t}) {
  const bonus=t(item.bonus==='tap'?'Tap power':'Production')+' +'+Math.round(item.value*(1+item.level*.08)*100)+'%';
  return h('article',{className:'team-card pet-team-card'+(item.equipped?' is-equipped':'')+(collection?' pet-team-card-collection':''),key:item.id},
    h('div',{className:'team-card-top'},
      h('button',{type:'button',className:'team-portrait violet pet-card-pet','aria-label':t('Pet')+' '+item.name,onClick:collection?undefined:()=>onPet(item.id)},
        h('span',{className:'pet-card-svg',dangerouslySetInnerHTML:{__html:renderPetPortrait(item)}})
      ),
      h('div',{className:'team-card-title'},
        h('strong',null,item.name),
        h('small',null,t('Pet level')+' '+item.level),
        h('span',{className:'team-essential pet-team-rarity'},'★'.repeat(item.rarity))
      )
    ),
    h('div',{className:'team-perk'},bonus),
    collection?null:h('div',{className:'team-card-description pet-team-reaction','aria-live':'polite'},reaction||t('A loyal companion with a small passive bonus.')),
    collection?null:h('div',{className:'team-card-actions pet-team-actions'},
      item.equipped
        ?h('button',{type:'button',className:'team-rest-button',onClick:()=>onUnequip(item.id)},t('Unequip'))
        :h('button',{type:'button',className:'buy-button',disabled:model.equippedCount>=model.slots||!item.availableInWorld,onClick:()=>onEquip(item.id)},t('Equip')),
      h('button',{type:'button',className:'team-rest-button',disabled:item.level>=20,onClick:()=>onFeed(item.id)},t('Feed')+' · '+(500*(item.level+1)*(item.level+1)).toLocaleString()+' '+t('Gems'))
    )
  );
}

export function PetsCollectionView({model}) {
  const {t}=useTranslation();
  if(!model)return null;
  return h('div',{className:'team-grid pets-collection-grid'},...(model.owned||[]).map(item=>h(PetTeamCard,{item,collection:true,t})));
}

function PetTabIcon({kind}) {
  const common={viewBox:'0 0 24 24',width:'19',height:'19',fill:'none',stroke:'currentColor',strokeWidth:'1.8',strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true'};
  return kind==='equipped'
    ?h('svg',common,h('path',{d:'M12 3 19 6v5c0 4.5-3 7.5-7 10-4-2.5-7-5.5-7-10V6l7-3Z'}),h('path',{d:'m8.5 12 2.2 2.2 4.8-5'}))
    :h('svg',common,h('path',{d:'M12 3c-2.2 0-3.3 2.2-4.4 3.2C5.3 5.7 3.5 7.4 3.5 10c0 4.8 3.6 8 8.5 8s8.5-3.2 8.5-8c0-2.6-1.8-4.3-4.1-3.8C15.3 5.2 14.2 3 12 3Z'}),h('circle',{cx:'8.5',cy:'10',r:'1'}),h('circle',{cx:'15.5',cy:'10',r:'1'}),h('path',{d:'M10 14q2 2 4 0'}));
}

export function PetsView({model,onEquip,onUnequip,onFeed,onExpand,onBack}) {
  const {t}=useTranslation();
  const [reaction,setReaction]=useState({});
  const [activeTab,setActiveTab]=useState('unequipped');
  if(!model)return null;
  const owned=model.owned||[];
  const equipped=owned.filter(item=>item.equipped);
  const unequipped=owned.filter(item=>!item.equipped);
  const reactLines=[t('Tiny high-five!'),t('Hehe! That tickles!'),t('I wonder what we will unlock next...')];
  const renderPetCard=item=>h(PetTeamCard,{
    item,t,model,reaction:reaction[item.id],
    onPet:id=>setReaction(current=>({...current,[id]:reactLines[Math.floor(Math.random()*reactLines.length)]})),
    onEquip,onUnequip,onFeed
  });
  const renderPanel=(kind,items)=>h('div',{
    className:'pets-tab-panel',id:'pets-panel-'+kind,role:'tabpanel',
    'aria-labelledby':'pets-tab-'+kind,hidden:activeTab!==kind
  },items.length
    ?h('div',{className:'team-grid pets-grid'},...items.map(renderPetCard))
    :h('p',{className:'team-footnote'},t('No pets yet. Make a Wish to find one.'))
  );
  const tab=(kind,label,count)=>h('button',{
    type:'button',role:'tab',id:'pets-tab-'+kind,'aria-selected':String(activeTab===kind),
    'aria-controls':'pets-panel-'+kind,className:'pets-tab'+(activeTab===kind?' is-active':''),
    onClick:()=>setActiveTab(kind)
  },h(PetTabIcon,{kind}),h('span',{className:'pets-tab-label'},t(label)),h('span',{className:'pets-tab-count'},String(count)));
  const equippedPanel=h('div',{
    className:'pets-tab-panel',id:'pets-panel-equipped',role:'tabpanel',
    'aria-labelledby':'pets-tab-equipped',hidden:activeTab!=='equipped'
  },h('div',{
    className:'team-grid pets-grid pets-equipped-grid'
  },
    ...equipped.map(renderPetCard),
    ...Array.from({length:Math.max(0,model.slots-equipped.length)},(_,index)=>h('button',{
      type:'button',className:'team-empty-slot pet-empty-slot',key:'empty-pet-slot-'+index,
      'aria-label':t('Equip')+' · '+(equipped.length+index+1),
      onClick:()=>setActiveTab('unequipped')
    },h('span',{className:'team-empty-slot-plus','aria-hidden':'true'},'+'),h('small',null,String(equipped.length+index+1))))
  ));
  return h('div',{className:'pets-hub'},
    h('div',{className:'pets-overview'},
      h('div',null,h('span',{className:'kicker'},t('Equipped')),h('strong',null,equipped.length+' / '+model.slots)),
      h('div',null,h('span',{className:'kicker'},t('Expansion capacity')),h('strong',null,String(model.capacity)))
    ),
    h('section',{className:'pets-section'},
      h('div',{className:'section-heading'},
        h('div',null,h('span',{className:'kicker'},t('Pets')),h('h2',null,t('Pets'))),
        h('span',{className:'status-pill'},owned.length+'')
      ),
      h('div',{className:'pets-tabs',role:'tablist','aria-label':t('Pets')},
        tab('unequipped','Equip',unequipped.length),
        tab('equipped','Equipped',equipped.length)
      ),
      renderPanel('unequipped',unequipped),
      equippedPanel
    ),
    h('section',{className:'pets-expansion'},
      h('div',null,h('span',{className:'kicker'},t('Expansion capacity'))),
      h('button',{
        type:'button',className:'buy-button',disabled:!Number.isFinite(model.expansionCost),onClick:onExpand
      },t('Expand slots')+' · '+(Number.isFinite(model.expansionCost)?model.expansionCost.toLocaleString()+' ◆':t('Max capacity')))
    ),
    model.lastResults?.length
      ?h('p',{className:'pet-wish-result'},t('A new friend? Tell me who you found!')+' '+model.lastResults.map(item=>item.name).join(' · '))
      :null
  );
}
