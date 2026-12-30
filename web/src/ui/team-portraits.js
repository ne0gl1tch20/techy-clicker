let petPortraitRenderSequence = 0;

function hash(value) {
  let result = 2166136261;
  for (const character of String(value || 'character')) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function escapeMarkup(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[character]);
}

export function renderCharacterPortrait(item) {
  const palettes = {
    home: { background:'#173c55', accent:'#8edfff', outfit:['#4b9db4','#244e75','#79c9c4','#d19a68','#526c9d'] },
    candy: { background:'#63345f', accent:'#ffb6dc', outfit:['#e78db7','#b86d9d','#f0b879','#8b83c9','#d76f80'] },
    cosmic: { background:'#30265e', accent:'#c6a5ff', outfit:['#7865b5','#455b91','#9b76c7','#456f89','#a58acb'] }
  };
  const theme = palettes[item?.world] || palettes.home;
  const seed = hash(item?.id || item?.name);
  const pick = (values, offset = 0) => values[(seed + offset * 17) % values.length];
  const skin = pick(['#f4c9a8','#e7b18e','#c98c68','#9d654c','#f0d1b2','#b97858','#dba17d']);
  const hair = pick(['#241d2b','#49302a','#75452f','#171b2c','#a86c42','#d6b16e','#5b536d','#302c36']);
  const eye = pick(['#263d53','#3d5c46','#624633','#4c456f','#28717a']);
  const outfit = pick(theme.outfit, 2);
  const hairStyles = [
    {back:'M18 39 Q13 8 40 8 Q68 8 62 43 L58 61 22 61Z',front:'M19 34 Q20 9 40 11 Q60 9 61 35 Q53 24 45 23 Q33 29 19 34Z'},
    {back:'M18 38 Q15 8 40 9 Q66 9 62 38 L66 63 55 59 51 38 28 38 25 61 14 64Z',front:'M18 35 Q18 10 40 10 Q61 10 62 35 Q54 27 48 20 Q35 31 18 35Z'},
    {back:'M17 42 Q12 10 40 8 Q68 10 63 42 L60 59 20 59Z',front:'M17 34 Q18 8 40 10 Q62 8 63 34 L53 27 Q45 32 38 25 Q28 34 17 34Z'},
    {back:'M19 39 Q16 8 40 8 Q64 8 61 39 L58 58 22 58Z',front:'M19 31 Q20 10 40 10 Q60 10 61 31 Q54 22 48 24 Q39 18 30 25Z'},
    {back:'M15 40 Q14 7 40 8 Q67 7 65 40 L62 65 18 65Z',front:'M15 34 Q18 9 40 10 Q63 9 65 34 Q57 29 51 19 Q39 28 29 20 Q23 29 15 34Z'},
    {back:'M19 39 Q16 9 40 8 Q64 9 61 39 L56 59 24 59Z',front:'M19 33 Q18 11 40 10 Q62 11 61 33 Q51 27 45 20 Q31 29 19 33Z'}
  ];
  const style = pick(hairStyles, 1);
  const faceShape = pick(['M40 19 Q56 19 56 39 Q56 55 40 60 Q24 55 24 39 Q24 19 40 19Z','M40 18 Q57 18 55 40 Q53 57 40 60 Q27 57 25 40 Q23 18 40 18Z'], 3);
  const fringe = seed % 4;
  const accessory = seed % 6;
  const accessoryMarkup = [
    '<path d="M17 34 Q12 30 16 25 Q20 22 23 28" fill="none" stroke="'+theme.accent+'" stroke-width="3"/>',
    '<path d="M57 28 Q65 24 65 32" fill="none" stroke="'+theme.accent+'" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="22" cy="46" r="3" fill="'+theme.accent+'"/><circle cx="58" cy="46" r="3" fill="'+theme.accent+'"/>',
    '<path d="M27 13 Q40 4 53 13" fill="none" stroke="'+theme.accent+'" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="57" cy="19" r="4" fill="'+theme.accent+'"/>',
    '<path d="M17 27 22 21 27 27" fill="none" stroke="'+theme.accent+'" stroke-width="2.5"/>'
  ][accessory];
  const fringeMarkup = [
    '<path d="M20 34 Q30 26 37 27 Q46 27 60 34 Q52 21 43 20 Q29 19 20 34Z" fill="'+hair+'"/>',
    '<path d="M19 32 Q29 18 40 23 Q49 18 61 33 Q48 28 42 31 Q30 26 19 32Z" fill="'+hair+'"/>',
    '<path d="M20 35 Q25 24 34 25 Q47 17 60 34 Q49 30 43 35 Q31 29 20 35Z" fill="'+hair+'"/>',
    '<path d="M20 31 Q31 21 42 25 Q51 20 60 31 L56 36 Q43 28 34 34 L23 37Z" fill="'+hair+'"/>'
  ][fringe];
  const id = 'portrait-' + String(item?.id || seed).replace(/[^a-zA-Z0-9_-]/g, '');
  const label = escapeMarkup(item?.name || 'Character');
  return '<svg class="character-avatar-svg" viewBox="0 0 80 80" role="img" aria-label="'+label+' portrait" xmlns="http://www.w3.org/2000/svg">'+
    '<defs><linearGradient id="'+id+'-bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+theme.accent+'" stop-opacity=".48"/><stop offset="1" stop-color="'+theme.background+'"/></linearGradient><linearGradient id="'+id+'-cloth" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+outfit+'"/><stop offset="1" stop-color="'+theme.background+'"/></linearGradient></defs>'+
    '<rect x="1" y="1" width="78" height="78" rx="22" fill="url(#'+id+'-bg)" stroke="'+theme.accent+'" stroke-opacity=".65"/>'+
    '<circle cx="65" cy="15" r="2" fill="'+theme.accent+'" opacity=".8"/><circle cx="13" cy="57" r="2" fill="'+theme.accent+'" opacity=".55"/>'+
    '<path d="M9 80 Q11 55 27 52 L53 52 Q69 55 71 80Z" fill="url(#'+id+'-cloth)"/>'+
    '<path d="M31 49 31 58 Q40 66 49 58 L49 49Z" fill="'+skin+'"/>'+
    '<path d="M25 58 40 68 55 58 61 80 19 80Z" fill="'+outfit+'"/>'+
    '<path d="M35 64 40 70 45 64" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>'+
    '<path d="'+style.back+'" fill="'+hair+'"/>'+
    '<path d="'+faceShape+'" fill="'+skin+'"/>'+
    '<path d="M23 37 Q18 35 22 43 Q24 47 26 43 M57 37 Q62 35 58 43 Q56 47 54 43" fill="'+skin+'" stroke="'+skin+'" stroke-width="2"/>'+
    '<path d="M30 37 Q34 34 37 37 M43 37 Q47 34 50 37" fill="none" stroke="'+hair+'" stroke-width="2" stroke-linecap="round"/>'+
    '<ellipse cx="34" cy="40" rx="2" ry="2.5" fill="'+eye+'"/><ellipse cx="46" cy="40" rx="2" ry="2.5" fill="'+eye+'"/>'+
    '<circle cx="34.6" cy="39.4" r=".7" fill="#fff"/><circle cx="46.6" cy="39.4" r=".7" fill="#fff"/>'+
    '<path d="M40 41 38.5 47 41.5 47" fill="none" stroke="#a56e59" stroke-width="1.2" stroke-linecap="round"/>'+
    '<path d="M35 51 Q40 54 45 51" fill="none" stroke="#995b59" stroke-width="1.5" stroke-linecap="round"/>'+
    '<path d="'+style.front+'" fill="'+hair+'"/>'+fringeMarkup+
    '<path d="M26 47 Q29 50 32 48 M48 48 Q51 50 54 47" fill="none" stroke="#d98b83" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>'+
    accessoryMarkup+
    '<path d="M27 58 Q40 64 53 58" fill="none" stroke="'+theme.accent+'" stroke-opacity=".7" stroke-width="1.5"/>'+
    '</svg>';
}

export function renderPersonPortrait(item) {
  // Every team member uses the same human-style portrait system. Wish
  // characters retain their own world palette; regular starters use Techy.
  return renderCharacterPortrait({ ...item, world: item?.world || 'home' });
}

function escapePetLabel(value) {
  return String(value??'Pet').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
}

export function renderPetPortrait(item) {
  const palettes={
    home:{background:'#173c55',accent:'#8edfff',fur:['#8ed9d1','#a9c6ff','#e3b7ff','#e8c18d','#9ed6f0']},
    candy:{background:'#63345f',accent:'#ffb6dc',fur:['#f2a8c8','#f6cf9b','#c9a8f0','#f49caa','#b8d7ff']},
    cosmic:{background:'#30265e',accent:'#c6a5ff',fur:['#a99be8','#83b7d9','#c7a4ec','#8bd2c5','#d1b4ff']}
  };
  const theme=palettes[item?.world]||palettes.home;
  const seed=hash(item?.id||item?.name);
  const id='pet-'+String(item?.id||seed).replace(/[^a-zA-Z0-9_-]/g,'')+'-'+(++petPortraitRenderSequence);
  const pick=(values,offset=0)=>values[(seed+offset*19)%values.length];
  const fur=pick(theme.fur,1),deep=pick(['#25324a','#3c3159','#294b58','#59405a','#4a3b32'],2);
  const inner=pick(['#f4a5b7','#e8a4bd','#f3c1a0','#d8a9f4','#9fd6df'],3);
  const earShapes=[
    '<path d="M23 35 Q8 5 18 9 Q34 14 36 31Z" fill="url(#'+ 'FUR' +')"/><path d="M57 35 Q72 5 62 9 Q46 14 44 31Z" fill="url(#'+ 'FUR' +')"/>',
    '<path d="M23 34 17 8 Q31 12 37 30Z" fill="url(#'+ 'FUR' +')"/><path d="M57 34 63 8 Q49 12 43 30Z" fill="url(#'+ 'FUR' +')"/>',
    '<path d="M23 35 Q12 12 27 15 Q38 17 37 32Z" fill="url(#'+ 'FUR' +')"/><path d="M57 35 Q68 12 53 15 Q42 17 43 32Z" fill="url(#'+ 'FUR' +')"/>',
    '<path d="M24 31 Q11 13 18 8 Q35 13 37 31Z" fill="url(#'+ 'FUR' +')"/><path d="M56 31 Q69 13 62 8 Q45 13 43 31Z" fill="url(#'+ 'FUR' +')"/>'
  ];
  const ear=pick(earShapes,1).replaceAll('FUR',id+'-fur');
  const mark=seed%4;
  const marking=[
    '<path d="M40 20 34 34 40 31 46 34Z" fill="'+theme.accent+'" opacity=".9"/>',
    '<path d="M24 43 Q29 35 34 42" fill="none" stroke="'+theme.accent+'" stroke-width="3" stroke-linecap="round"/><path d="M46 42 Q51 35 56 43" fill="none" stroke="'+theme.accent+'" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="40" cy="25" r="5" fill="'+theme.accent+'" opacity=".8"/>',
    '<path d="M28 29 Q40 21 52 29" fill="none" stroke="'+theme.accent+'" stroke-width="3" stroke-linecap="round"/>'
  ][mark];
  const label=escapePetLabel(item?.name||'Pet');
  return '<svg class="pet-avatar-svg" viewBox="0 0 80 80" width="100%" height="100%" role="img" aria-label="'+label+' portrait" xmlns="http://www.w3.org/2000/svg">'+
    '<defs><linearGradient id="'+id+'-bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+theme.accent+'" stop-opacity=".48"/><stop offset="1" stop-color="'+theme.background+'"/></linearGradient><linearGradient id="'+id+'-fur" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+fur+'"/><stop offset="1" stop-color="'+deep+'"/></linearGradient><linearGradient id="'+id+'-body" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+fur+'"/><stop offset="1" stop-color="'+deep+'"/></linearGradient></defs>'+
    '<rect x="1" y="1" width="78" height="78" rx="22" fill="url(#'+id+'-bg)" stroke="'+theme.accent+'" stroke-opacity=".65"/>'+
    '<circle cx="13" cy="18" r="2" fill="'+theme.accent+'" opacity=".8"/><circle cx="67" cy="59" r="2" fill="'+theme.accent+'" opacity=".65"/>'+
    '<path d="M12 80 Q14 55 29 54 L51 54 Q66 55 68 80Z" fill="url(#'+id+'-body)"/>'+
    '<path d="M30 61 Q40 53 50 61 L55 80 25 80Z" fill="'+inner+'" opacity=".8"/>'+
    ear+
    '<path d="M19 42 Q18 20 40 20 Q62 20 61 42 Q61 63 40 65 Q19 63 19 42Z" fill="url(#'+id+'-fur)" stroke="'+theme.accent+'" stroke-opacity=".42" stroke-width="1.2"/>'+
    marking+
    '<ellipse cx="31" cy="43" rx="3" ry="4" fill="'+deep+'"/><ellipse cx="49" cy="43" rx="3" ry="4" fill="'+deep+'"/>'+
    '<circle cx="32" cy="42" r="1" fill="#fff"/><circle cx="50" cy="42" r="1" fill="#fff"/>'+
    '<ellipse cx="40" cy="51" rx="8" ry="6" fill="'+inner+'" opacity=".95"/><path d="M37 49 Q40 46 43 49 Q40 53 37 49Z" fill="'+deep+'"/>'+
    '<path d="M40 52 Q36 57 32 54 M40 52 Q44 57 48 54" fill="none" stroke="'+deep+'" stroke-width="1.5" stroke-linecap="round"/>'+
    '<circle cx="26" cy="51" r="3" fill="#ff9eae" opacity=".45"/><circle cx="54" cy="51" r="3" fill="#ff9eae" opacity=".45"/>'+
    '<path d="M28 34 Q32 30 36 33 M44 33 Q48 30 52 34" fill="none" stroke="'+deep+'" stroke-width="2" stroke-linecap="round"/>'+
    '<path d="M31 62 Q40 67 49 62" fill="none" stroke="'+theme.accent+'" stroke-width="1.5" stroke-opacity=".8"/>'+
    '</svg>';
}
