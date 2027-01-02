function applyStageWeather(weather,config) {
  const stage=document.querySelector('.stage-wrap');
  if(!stage)return;
  let layer=stage.querySelector('#weather-stage-effects');
  if(!layer){layer=document.createElement('div');layer.id='weather-stage-effects';layer.setAttribute('aria-hidden','true');stage.append(layer);}
  const enabled=config.effectsEnabled!==false;
  layer.className='weather-stage-effects'+(enabled?' is-active':'')+' weather-effect-'+weather.id;
  layer.style.setProperty('--weather-intensity',String(config.intensity||1));
  stage.dataset.weather=weather.id;
}
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function createWeatherRenderer({document,root,getState,getWeatherSystem,worlds,translate=value=>value,onChange=()=>{}}) {
  if(!root)return {render(){}};
  const t=translate;
  let selectedWorldId=null;
  const render=()=>{
    const system=getWeatherSystem();
    const activeId=getState()?.worldState?.activeWorldId||'home';
    if(!selectedWorldId||!worlds.some(world=>world.id===selectedWorldId))selectedWorldId=activeId;
    const selectedWorld=worlds.find(world=>world.id===selectedWorldId)||worlds[0];
    const current=system.getWeather(selectedWorld.id);
    const forecast=system.getForecast(selectedWorld.id,5);
    const config=system.getConfig();
    const options=system.getOptions(selectedWorld.id);
    const worldOptions=worlds.map(world=>'<option value="'+escape(world.id)+'" '+(world.id===selectedWorld.id?'selected':'')+'>'+escape(t(world.name))+'</option>').join('');
    const weatherOptions=options.map(item=>'<option value="'+item.id+'" '+(current.mode==='manual'&&current.id===item.id?'selected':'')+'>'+item.icon+' '+escape(t(item.name))+'</option>').join('');
    const forecastCards=forecast.map((item,index)=>'<article class="weather-forecast-card '+(index===0?'is-today':'')+'"><small>'+(index===0?escape(t('Today')):escape(item.date.toLocaleDateString(undefined,{weekday:'short'})))+'</small><span>'+item.icon+'</span><b>'+escape(t(item.name))+'</b><em>'+escape(t(item.season))+'</em></article>').join('');
    root.innerHTML='<div class="weather-dashboard">'+
      '<section class="weather-hero weather-tone-'+current.id+'"><div class="weather-hero-copy"><span class="weather-eyebrow">'+escape(t('LIVE WORLD CONDITIONS'))+' · '+escape(t(selectedWorld.name))+'</span><h2>'+current.icon+' '+escape(t(current.name))+'</h2><p>'+escape(t(current.description))+'</p><div class="weather-hero-meta"><span>'+escape(t(current.season))+'</span><span>'+escape(t(current.mode==='manual'?'Manual override':'Seeded daily weather'))+'</span></div></div><div class="weather-orbit" aria-hidden="true"><i></i><b></b><span>'+current.icon+'</span></div></section>'+
      '<div class="weather-world-row"><label><span>'+escape(t('WORLD'))+'</span><select id="weather-world-select">'+worldOptions+'</select></label><div class="weather-seed-chip"><small>'+escape(t('GLOBAL WEATHER SEED'))+'</small><code>'+escape(system.getSeed().slice(0,12).toUpperCase())+'</code></div></div>'+
      '<section class="weather-panel"><div class="weather-panel-heading"><div><span class="weather-kicker">'+escape(t('NEXT FEW DAYS'))+'</span><h3>'+escape(t('Forecast'))+'</h3></div><span class="weather-panel-icon">◷</span></div><div class="weather-forecast-grid">'+forecastCards+'</div></section>'+
      '<section class="weather-panel"><div class="weather-panel-heading"><div><span class="weather-kicker">'+escape(t('YOUR ATMOSPHERE'))+'</span><h3>'+escape(t('Weather controls'))+'</h3><p>'+escape(t('Choose automatic weather or set a condition for this world only.'))+'</p></div><span class="weather-panel-icon">⚙</span></div>'+
      '<div class="weather-control-grid"><label class="weather-control-card"><span><b>'+escape(t('Weather mode'))+'</b><small>'+escape(t('Automatic follows the seeded forecast.'))+'</small></span><select id="weather-mode-select"><option value="auto" '+(current.mode==='auto'?'selected':'')+'>'+escape(t('Automatic'))+'</option><option value="manual" '+(current.mode==='manual'?'selected':'')+'>'+escape(t('Manual'))+'</option></select></label>'+
      '<label class="weather-control-card"><span><b>'+escape(t('Current condition'))+'</b><small>'+escape(t('Only affects the selected world.'))+'</small></span><select id="weather-condition-select" '+(current.mode==='auto'?'disabled':'')+'><option value="auto">'+escape(t('Use seeded weather'))+'</option>'+weatherOptions+'</select></label>'+
      '<label class="weather-control-card weather-range-card"><span><b>'+escape(t('Effect intensity'))+'</b><small>'+escape(t('Tune the visual strength of weather effects.'))+'</small></span><input id="weather-intensity" type="range" min="25" max="150" step="5" value="'+Math.round(config.intensity*100)+'"><output id="weather-intensity-value">'+Math.round(config.intensity*100)+'%</output></label>'+
      '<label class="weather-control-card weather-toggle-card"><span><b>'+escape(t('Weather effects'))+'</b><small>'+escape(t('Keep conditions active while reducing visual effects when disabled.'))+'</small></span><input id="weather-effects-enabled" type="checkbox" '+(config.effectsEnabled?'checked':'')+'></label></div>'+
      '<p class="weather-footnote">'+escape(t('Weather is cosmetic. Each world has its own climate, derived from one installation-wide seed.'))+'</p></section></div>';
    const activeWeather=system.getWeather(activeId);
    document.body.dataset.weather=activeWeather.id;
    document.body.style.setProperty('--weather-tint','#'+activeWeather.tint.toString(16).padStart(6,'0'));
    applyStageWeather(activeWeather,config);
    root.querySelector('#weather-world-select')?.addEventListener('change',event=>{selectedWorldId=event.target.value;render();onChange();});
    root.querySelector('#weather-mode-select')?.addEventListener('change',event=>{system.setOverride(selectedWorld.id,event.target.value==='auto'?'auto':(current.mode==='manual'?current.id:options[0]?.id||'clear'));render();onChange();});
    root.querySelector('#weather-condition-select')?.addEventListener('change',event=>{system.setOverride(selectedWorld.id,event.target.value);render();onChange();});
    root.querySelector('#weather-intensity')?.addEventListener('input',event=>{const value=Number(event.target.value)/100;system.setPreferences({intensity:value});applyStageWeather(system.getWeather(selectedWorld.id),system.getConfig());const output=root.querySelector('#weather-intensity-value');if(output)output.textContent=event.target.value+'%';onChange();});
    root.querySelector('#weather-effects-enabled')?.addEventListener('change',event=>{system.setPreferences({effectsEnabled:event.target.checked});applyStageWeather(system.getWeather(selectedWorld.id),system.getConfig());onChange();});
  };
  return {render};
}
