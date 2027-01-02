const paths = {
  'paw-print':'<circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/><circle cx="5" cy="14" r="2"/><circle cx="19" cy="14" r="2"/><path d="M12 12c-2.8 0-5 2.2-5 4.5 0 1.6 1.3 2.5 2.8 2.5.9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.5 0 2.8-.9 2.8-2.5 0-2.3-2.2-4.5-5-4.5Z"/>',
  'star':'<path d="m12 2 2.9 6 6.6.9-4.8 4.7 1.1 6.6L12 17l-5.8 3.2 1.1-6.6L2.5 8.9 9.1 8 12 2Z"/>',
  'trending-up':'<path d="M3 17 9 11l4 4 8-9"/><path d="M15 6h6v6"/>',
  'sparkles':'<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 2l.7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8L2.5 4.5l1.8-.7L5 2Z"/>',
  'history':'<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  'calendar-days':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  archive:'<path d="M3 4h18v4H3zM5 8v12h14V8m-9 4h4"/>',
  'book-open':'<path d="M12 7v14m0-14C9 5 6 5 3 6v13c3-1 6-1 9 2m0-14c3-2 6-2 9-1v13c-3-1-6-1-9 2"/>',
  'folder-archive':'<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 9h18M9 13h6m-5 0v4h4v-4"/>',
  'audio-lines':'<path d="M2 10v4m4-7v10m4-13v16m4-12v8m4-11v14m4-10v6"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 11v5m0-8h.01"/>',
  terminal:'<path d="m4 17 6-5-6-5m8 10h8"/>',
  scale:'<path d="M12 3v18m-7 0h14M5 7h14M5 7l-3 7h6L5 7Zm14 0-3 7h6l-3-7Z"/>',
  'music-note':'<path d="M9 18V5l12-2v13M9 18a3 2 0 1 1-3-3 3 2 0 0 1 3 3Zm12-2a3 2 0 1 1-3-3 3 2 0 0 1 3 3Z"/>',
  play:'<path d="m8 5 12 7-12 7V5Z"/>',
  pause:'<path d="M8 5h3v14H8zM15 5h3v14h-3z"/>',
  'skip-back':'<path d="M6 5v14M19 5l-10 7 10 7V5Z"/>',
  'skip-forward':'<path d="M18 5v14M5 5l10 7-10 7V5Z"/>',
  repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  shuffle:'<path d="m18 14 4 4-4 4m0-20 4 4-4 4M2 18h2a6 6 0 0 0 4.2-1.8L17.8 6.2A6 6 0 0 1 22 4M2 6h2a6 6 0 0 1 4.2 1.8l1.2 1.2m3.2 6.2 1.2 1.2A6 6 0 0 0 18 18h4"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5"/>',
  'user-round':'<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  settings:'<path d="M12.22 2h-.44a2 2 0 0 0-2 1.72l-.12.9a2 2 0 0 1-1 1.45l-.8.46a2 2 0 0 1-1.73.08l-.83-.35a2 2 0 0 0-2.58.92l-.22.38a2 2 0 0 0 .5 2.7l.72.55a2 2 0 0 1 .75 1.73v.92a2 2 0 0 1-.75 1.73l-.72.55a2 2 0 0 0-.5 2.7l.22.38a2 2 0 0 0 2.58.92l.83-.35a2 2 0 0 1 1.73.08l.8.46a2 2 0 0 1 1 1.45l.12.9A2 2 0 0 0 11.78 22h.44a2 2 0 0 0 2-1.72l.12-.9a2 2 0 0 1 1-1.45l.8-.46a2 2 0 0 1 1.73-.08l.83.35a2 2 0 0 0 2.58-.92l.22-.38a2 2 0 0 0-.5-2.7l-.72-.55a2 2 0 0 1-.75-1.73v-.92a2 2 0 0 1 .75-1.73l.72-.55a2 2 0 0 0 .5-2.7l-.22-.38a2 2 0 0 0-2.58-.92l-.83.35a2 2 0 0 1-1.73-.08l-.8-.46a2 2 0 0 1-1-1.45l-.12-.9A2 2 0 0 0 12.22 2Z"/><circle cx="12" cy="12" r="3"/>',
  house:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  store:'<path d="M3 9h18l-1.5-6h-15L3 9Z"/><path d="M5 9v12h14V9M9 21v-7h6v7M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
  chart:'<path d="M4 19V5M4 19h17M8 15l3-4 3 2 5-7"/>',
  sliders:'<path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9zM9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 2v7"/>',
  server:'<rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><path d="M7 7h.01M7 17h.01M11 7h6m-6 10h6"/>',
  cloud:'<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 20 10a4 4 0 0 1-1 8Z"/>',
  'cloud-rain':'<path d="M20 14.5A4.5 4.5 0 0 0 18 6a6 6 0 0 0-11.5 1.5A4.5 4.5 0 0 0 7 16h11"/><path d="m8 19-1 2m6-2-1 2m6-2-1 2"/>',
  database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  'refresh-cw':'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/>',
  'trash-2':'<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6"/><path d="M10 11v5m4-5v5"/>',
  atom:'<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)"/>',
  brain:'<path d="M12 18V5a3 3 0 0 0-5.8-1A3.5 3.5 0 0 0 4 10a3.5 3.5 0 0 0 2 6.3A3 3 0 0 0 12 18Zm0-13a3 3 0 0 1 5.8-1A3.5 3.5 0 0 1 20 10a3.5 3.5 0 0 1-2 6.3A3 3 0 0 1 12 18"/>',
  'tech-points':'<circle cx="12" cy="12" r="9.2"/><path d="M7.5 8h9M12 8v8m-3.2-4h5a2 2 0 0 1 0 4H8.8"/>',
  'candy-points':'<path d="m7 8 3 4-3 4-4-2v-4l4-2Zm10 0-3 4 3 4 4-2v-4l-4-2Z"/><rect x="7" y="7" width="10" height="10" rx="4"/><path d="m10 8 4 8m0-8-4 8"/>',
  'cosmic-points':'<circle cx="12" cy="12" r="3.5"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-32 12 12)"/><path d="m18.5 4.5 1.1 2.2 2.4.4-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4L15 7.1l2.4-.4 1.1-2.2Z"/>',
  'aqua-points':'<path d="M12 2.5S5 10.2 5 14.4a7 7 0 0 0 14 0C19 10.2 12 2.5 12 2.5Z"/><path d="M8.5 15.5a3.5 3.5 0 0 0 3.5 3.5"/>',
  'nature-points':'<path d="M20.5 3.5C11 3.5 5 6.5 5 13a7 7 0 0 0 7 7c6.5 0 8.5-7 8.5-16.5Z"/><path d="M3 21c3-5 7-8 13-11"/>',
  'magma-points':'<path d="M12 2c1 4-3 5-1 9 1-2 3-3 4-5 4 5 5 8 3 12a7 7 0 0 1-13-3c0-4 3-7 7-13Z"/><path d="M12 13c2 2 3 3 2 5a2.5 2.5 0 0 1-5 0c0-2 1-3 3-5Z"/>',
  'relic-points':'<path d="m12 2 8 4v12l-8 4-8-4V6l8-4Z"/><path d="m4 6 8 4 8-4M12 10v12m-4-13 4 2 4-2"/>',
  'cloud-points':'<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 20 10a4 4 0 0 1-1 8Z"/><path d="m9 13 3-3 3 3m-3-3v7"/>'

};

export function icon(name, size = 20) {
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name] || paths.cpu)+'</svg>';
}
export function mountIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon, 20); });
}
