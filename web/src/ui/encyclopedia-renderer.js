import { ENCYCLOPEDIA_ARTICLES } from '../data/encyclopedia.js';
export function createEncyclopediaRenderer({root,search,t=value=>value}){
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let query='';
 const render=()=>{
  if(!root)return;
  const q=query.trim().toLocaleLowerCase();
  const categories=[...new Set(ENCYCLOPEDIA_ARTICLES.map(a=>a.category))];
  root.innerHTML=categories.map(category=>{
   const entries=ENCYCLOPEDIA_ARTICLES.filter(a=>a.category===category&&(!q||[a.title,a.summary,...a.body].join(' ').toLocaleLowerCase().includes(q)));
   if(!entries.length)return '';
   return '<section class="encyclopedia-category"><div class="encyclopedia-category-heading"><h2>'+esc(t(category))+'</h2><span>'+entries.length+'</span></div><div class="encyclopedia-article-grid">'+entries.map(a=>'<details class="encyclopedia-article"><summary><span class="encyclopedia-article-mark" aria-hidden="true">✦</span><span class="encyclopedia-article-heading"><strong>'+esc(t(a.title))+'</strong><small>'+esc(t(a.summary))+'</small></span><span class="encyclopedia-article-chevron" aria-hidden="true">⌄</span></summary><div class="encyclopedia-article-body">'+a.body.map(p=>'<p>'+esc(t(p))+'</p>').join('')+'</div></details>').join('')+'</div></section>';
  }).join('')||'<p class="encyclopedia-empty">'+esc(t('No encyclopedia entries match your search.'))+'</p>';
  const count=root.parentElement?.querySelector('#encyclopedia-count');
  if(count)count.textContent=ENCYCLOPEDIA_ARTICLES.filter(a=>!q||[a.title,a.summary,...a.body].join(' ').toLocaleLowerCase().includes(q)).length+' '+t('ENTRIES');
 };
 search?.addEventListener('input',()=>{query=search.value||'';render();});
 render();
 return{render,getArticleCount:()=>ENCYCLOPEDIA_ARTICLES.length};
}