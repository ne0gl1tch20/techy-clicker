import { ENCYCLOPEDIA_ARTICLES } from '../data/encyclopedia.js';
import { CHARACTERS } from '../core/wishes.js';
import { WORLDS } from '../core/worlds.js';

export function createEncyclopediaRenderer({root,search,t=value=>value}){
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let query='';
 const perkLabel=character=>{
  const amount=Math.round(Number(character.bonus||0)*100);
  if(character.perk==='tap')return 'Tap power +'+amount+'%';
  if(character.perk==='income')return 'Passive production +'+amount+'%';
  if(character.perk==='discount')return 'Generator costs -'+amount+'%';
  return 'Automatic tapping +'+amount+'%';
 };
 const render=()=>{
  if(!root)return;
  const q=query.trim().toLocaleLowerCase();
  const categories=[...new Set(ENCYCLOPEDIA_ARTICLES.map(a=>a.category))];
  const groups=categories.map(category=>{
   const entries=ENCYCLOPEDIA_ARTICLES.filter(a=>a.category===category&&(!q||[t(a.category),t(a.title),t(a.summary),...a.body.map(p=>t(p))].join(' ').toLocaleLowerCase().includes(q)));
   if(!entries.length)return '';
   return '<section class="encyclopedia-category"><div class="encyclopedia-category-heading"><h2>'+esc(t(category))+'</h2><span>'+entries.length+'</span></div><div class="encyclopedia-article-grid">'+entries.map(a=>'<details class="encyclopedia-article"><summary><span class="encyclopedia-article-mark" aria-hidden="true">✦</span><span class="encyclopedia-article-heading"><strong>'+esc(t(a.title))+'</strong><small>'+esc(t(a.summary))+'</small></span><span class="encyclopedia-article-chevron" aria-hidden="true">⌄</span></summary><div class="encyclopedia-article-body">'+a.body.map(p=>'<p>'+esc(t(p))+'</p>').join('')+'</div></details>').join('')+'</div></section>';
  }).join('');
  const characterResults=CHARACTERS.filter(character=>{
   const world=WORLDS.find(item=>item.id===character.world);
   return !q||[character.name,t(character.role),t(character.description),world?t(world.name):character.world,t(perkLabel(character))].join(' ').toLocaleLowerCase().includes(q);
  });
  const characterSection=characterResults.length?'<details class="encyclopedia-category encyclopedia-character-index" '+(q?'open':'')+'><summary class="encyclopedia-category-heading"><div><h2>'+esc(t('Characters'))+'</h2><p>'+esc(t('Collect through Wishes or the Starter Character Pack.'))+'</p></div><span>'+characterResults.length+' / '+CHARACTERS.length+'　⌄</span></summary><div class="encyclopedia-article-grid">'+characterResults.map(character=>{
   const world=WORLDS.find(item=>item.id===character.world);
   const meta=character.rarity+'★ · '+(world?t(world.name):character.world)+' · '+t(character.role);
   return '<details class="encyclopedia-article"><summary><span class="encyclopedia-article-mark" aria-hidden="true">'+esc(character.portrait||'✦')+'</span><span class="encyclopedia-article-heading"><strong>'+esc(character.name)+'</strong><small>'+esc(meta)+'</small></span><span class="encyclopedia-article-chevron" aria-hidden="true">⌄</span></summary><div class="encyclopedia-article-body"><p>'+esc(t(character.description))+'</p><p><strong>'+esc(t('Specialty'))+':</strong> '+esc(t(perkLabel(character)))+'</p></div></details>';
  }).join('')+'</div></details>':'';
  root.innerHTML=groups+characterSection||'<p class="encyclopedia-empty">'+esc(t('No encyclopedia entries match your search.'))+'</p>';
  const count=root.parentElement?.querySelector('#encyclopedia-count');
  if(count)count.textContent=(ENCYCLOPEDIA_ARTICLES.filter(a=>!q||[t(a.category),t(a.title),t(a.summary),...a.body.map(p=>t(p))].join(' ').toLocaleLowerCase().includes(q)).length+characterResults.length)+' '+t('ENTRIES');
 };
 search?.addEventListener('input',()=>{query=search.value||'';render();});
 render();
 return{render,getArticleCount:()=>ENCYCLOPEDIA_ARTICLES.length,getCharacterCount:()=>CHARACTERS.length};
}