export function renderCharacterPortrait(item) {
  const palettes = {
    home: ['#173c55','#8edfff','#e8faff'],
    candy: ['#63345f','#ffb6dc','#fff0f8'],
    cosmic: ['#30265e','#c6a5ff','#f4edff']
  };
  const [base, accent, glow] = palettes[item.world] || palettes.home;
  const glyph = String(item.portrait || '✦').replace(/[<>&]/g, '');
  const label = String(item.name || 'Character').replace(/["<&>]/g, '');
  const initials = label.slice(0, 2).toLocaleUpperCase();
  return '<svg class="character-avatar-svg" viewBox="0 0 80 80" role="img" aria-label="'+label+' portrait" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="char-'+item.id+'" cx="35%" cy="25%"><stop stop-color="'+accent+'" stop-opacity=".95"/><stop offset="1" stop-color="'+base+'"/></radialGradient><filter id="glow-'+item.id+'"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect x="2" y="2" width="76" height="76" rx="23" fill="url(#char-'+item.id+')" stroke="'+glow+'" stroke-opacity=".58"/><circle cx="40" cy="40" r="25" fill="none" stroke="'+glow+'" stroke-opacity=".34" stroke-width="1.5" stroke-dasharray="3 5"/><path d="M40 8 44 25 61 18 54 35 72 40 54 45 61 62 44 55 40 72 36 55 19 62 26 45 8 40 26 35 19 18 36 25Z" fill="'+accent+'" opacity=".24"/><text x="40" y="49" text-anchor="middle" font-size="29" filter="url(#glow-'+item.id+')">'+glyph+'</text><text x="40" y="68" text-anchor="middle" font-size="7" font-weight="700" letter-spacing="1.1" fill="'+glow+'">'+initials+'</text></svg>';
}

export function renderPersonPortrait(item) {
  if (item?.isCharacter) return renderCharacterPortrait(item);
  const palettes={mint:['#1d514a','#8ce0c7'],violet:['#40305e','#c7a8ff'],gold:['#5b4825','#f2d38a'],pink:['#5a3347','#f0a8c6'],blue:['#29465f','#9bcfff'],orange:['#5c4029','#ffc18b']};
  const palette=palettes[item.color]||palettes.violet;
  const seed=String(item.id||item.name).split('').reduce((sum,char)=>sum+char.charCodeAt(0),0);
  const hair=seed%3===0?'M23 31 Q23 10 40 10 Q58 10 58 31 L54 25 Q49 18 40 18 Q30 18 26 27Z':seed%3===1?'M23 30 Q20 9 41 9 Q62 9 58 34 L53 27 L51 18 Q39 23 28 18 L27 29Z':'M24 30 Q22 12 40 11 Q59 12 57 31 L53 25 Q49 17 40 17 Q31 17 27 25Z';
  return '<svg class="team-avatar-svg" viewBox="0 0 80 80" role="img" aria-label="'+item.name+' portrait" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="avatar-'+item.id+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+palette[0]+'"/><stop offset="1" stop-color="#17252d"/></linearGradient></defs><rect width="80" height="80" rx="20" fill="url(#avatar-'+item.id+')"/><circle cx="63" cy="16" r="3" fill="'+palette[1]+'" opacity=".7"/><path d="M14 80 Q16 53 40 51 Q64 53 66 80" fill="'+palette[1]+'" opacity=".92"/><path d="M31 49 L31 57 Q40 64 49 57 L49 49" fill="#d99a78"/><ellipse cx="40" cy="34" rx="17" ry="20" fill="#dca987"/><path d="'+hair+'" fill="#30252a"/><path d="M32 36h3 M45 36h3" stroke="#392b2c" stroke-width="2.2" stroke-linecap="round"/><path d="M36 44 Q40 47 44 44" fill="none" stroke="#995f58" stroke-width="1.8" stroke-linecap="round"/><path d="M25 31 Q23 40 27 47 M55 31 Q57 40 53 47" fill="none" stroke="#30252a" stroke-width="4" stroke-linecap="round"/><path d="M29 61 Q40 68 51 61" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></svg>';
}
