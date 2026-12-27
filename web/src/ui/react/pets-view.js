import { createElement as h, useState } from 'react';
import { useTranslation } from 'react-i18next';

// Pet cards deliberately use the Teams card primitives so both screens share
// the same card geometry, portrait, typography, perk panel and action layout.
function PetTeamCard({item,collection=false,reaction,onPet,onEquip,onUnequip,onFeed,model,t}) {
  const bonus=t(item.bonus==='tap'?'Tap power':'Production')+' +'+Math.round(item.value*(1+item.level*.08)*100)+'%';
  return h('article',{className:'team-card pet-team-card'+(item.equipped?' is-equipped':'')+(collection?' pet-team-card-collection':''),key:item.id},
    h('div',{className:'team-card-top'},
      h('button',{type:'button',className:'team-portrait violet pet-card-pet','aria-label':t('Pet')+' '+item.name,onClick:collection?undefined:()=>onPet(item.id)},
        h('span',{className:'pet-card-emoji','aria-hidden':'true'},item.emoji)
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
      h('button',{type:'button',className:'team-rest-button',disabled:item.level>=20,onClick:()=>onFeed(item.id)},t('Feed')+' · '+(500*(item.level+1)*(item.level+1)).toLocaleString())
    )
  );
}

export function PetsCollectionView({model}) {
  const {t}=useTranslation();if(!model)return null;
  return h('div',{className:'team-grid pets-collection-grid'},...(model.owned||[]).map(item=>h(PetTeamCard,{item,collection:true,t})));
}

export function PetsView({model,onEquip,onUnequip,onFeed,onExpand,onWish,onBack}) {
  const {t}=useTranslation();
  const [reaction,setReaction]=useState({});
  if(!model)return null;
  const owned=model.owned||[];
  const reactLines=[t('Tiny high-five!'),t('Hehe! That tickles!'),t('I wonder what we will unlock next...')];
  const pet=item=>h(PetTeamCard,{
    item,t,model,reaction:reaction[item.id],
    onPet:id=>setReaction(current=>({...current,[id]:reactLines[Math.floor(Math.random()*reactLines.length)]})),
    onEquip,onUnequip,onFeed
  });
  return h('div',{className:'pets-hub'},
    h('div',{className:'pets-overview'},
      h('div',null,h('span',{className:'kicker'},t('Equipped')),h('strong',null,model.equippedCount+' / '+model.slots)),
      h('div',null,h('span',{className:'kicker'},t('Expansion capacity')),h('strong',null,String(model.capacity)))
    ),
    h('section',{className:'pets-section'},
      h('div',{className:'section-heading'},h('div',null,h('span',{className:'kicker'},t('Pets')),h('h2',null,t('Pets'))),h('span',{className:'status-pill'},owned.length+'')),
      owned.length?h('div',{className:'team-grid pets-grid'},...owned.map(pet)):h('p',{className:'team-footnote'},t('No pets yet. Make a Wish to find one.'))
    ),
    h('section',{className:'pets-section pet-limited-banner'},
      h('div',{className:'pet-limited-art','aria-hidden':'true'},'❄️ ✦ 🦌 ✦ ❄️'),
      h('span',{className:'kicker'},t('Limited-Time Pet Wish')),
      h('h2',null,t(model.limitedBanner?.name||'Winter Festival')),
      h('p',null,model.limitedBanner?t('Exclusive event pets'):t('The limited-time banner has ended.')),
      model.limitedBanner?h('div',{className:'pet-wish-actions'},
        h('button',{type:'button',className:'buy-button',onClick:()=>onWish('limited',1)},t('WISH ×1')+' · 160 ◆'),
        h('button',{type:'button',className:'buy-button',onClick:()=>onWish('limited',10)},t('WISH ×10')+' · 1,600 ◆')
      ):null
    ),
    h('section',{className:'pets-expansion'},
      h('div',null,h('span',{className:'kicker'},t('Expansion capacity'))),
      h('button',{type:'button',className:'buy-button',disabled:!Number.isFinite(model.expansionCost),onClick:onExpand},t('Expand slots')+' · '+(Number.isFinite(model.expansionCost)?model.expansionCost.toLocaleString()+' ◆':t('Max capacity')))
    ),
    model.lastResults?.length?h('p',{className:'pet-wish-result'},t('A new friend? Tell me who you found!')+' '+model.lastResults.map(item=>item.name).join(' · ')):null
  );
}
