import { createElement as h, useEffect, useMemo, useRef, useState } from 'react';

const normalize = value => String(value ?? '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase().trim();

export function QuickSearchView({ open = false, items = [], onClose, onNavigate, t = value => value }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const results = useMemo(() => {
    const needle = normalize(query);
    const ranked = items.map((item, index) => ({ ...item, _index: index, _score: !needle ? 0 : normalize([item.label, item.category, item.keywords].join(' ')).includes(needle) ? 1 : -1 }))
      .filter(item => item._score >= 0);
    return ranked.slice(0, needle ? 9 : 6);
  }, [items, query]);

  useEffect(() => {
    if (!open) { setQuery(''); setActiveIndex(0); return; }
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (activeIndex >= results.length) setActiveIndex(Math.max(0, results.length - 1));
  }, [activeIndex, results.length]);

  if (!open) return null;
  const choose = item => { onNavigate?.(item); onClose?.(); };
  const handleKeyDown = event => {
    if (event.key === 'Escape') { event.preventDefault(); onClose?.(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => Math.min(results.length - 1, index + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => Math.max(0, index - 1)); }
    else if (event.key === 'Enter' && results[activeIndex]) { event.preventDefault(); choose(results[activeIndex]); }
  };
  return h('div', { className: 'tc-quick-search-backdrop', role: 'presentation', onMouseDown: event => { if (event.target === event.currentTarget) onClose?.(); } },
    h('section', { className: 'tc-quick-search', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tc-quick-search-title', onKeyDown: handleKeyDown },
      h('div', { className: 'tc-quick-search-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('QUICK ACCESS')), h('h2', { id: 'tc-quick-search-title' }, t('Quick Search'))),
        h('button', { type: 'button', className: 'tc-quick-search-close', onClick: onClose, 'aria-label': t('Close') }, '×')),
      h('label', { className: 'tc-quick-search-input-wrap' },
        h('span', { 'aria-hidden': 'true' }, '⌕'),
        h('input', { ref: inputRef, value: query, onChange: event => { setQuery(event.target.value); setActiveIndex(0); }, placeholder: t('Search anything...'), 'aria-label': t('Search anything...'), autoComplete: 'off', spellCheck: false })),
      h('div', { className: 'tc-quick-search-results', role: 'listbox', 'aria-label': t('Search results') },
        results.length ? results.map((item, index) => h('button', { type: 'button', role: 'option', 'aria-selected': index === activeIndex, className: 'tc-quick-search-result' + (index === activeIndex ? ' is-active' : ''), key: item.id || item.label, onMouseEnter: () => setActiveIndex(index), onClick: () => choose(item) },
          h('span', { className: 'tc-quick-search-result-icon', 'aria-hidden': 'true' }, item.icon || '⌁'),
          h('span', { className: 'tc-quick-search-result-copy' }, h('b', null, item.label), h('small', null, item.category)),
          h('span', { className: 'tc-quick-search-result-arrow', 'aria-hidden': 'true' }, '↗'))) :
          h('p', { className: 'tc-quick-search-empty' }, t('No results found'))),
      h('div', { className: 'tc-quick-search-footer' },
        h('span', null, t('Use ↑ ↓ to navigate · Enter to open · Esc to close')),
        h('kbd', null, 'CTRL K'))
    )
  );
}

export function ReturningPlayerRecapView({ summary, awayLabel = '', returning = false, format = value => String(value), onClose, t = value => value }) {
  if (!summary) return null;
  const sources = (summary.sources || []).filter(item => Number(item.earned) > 0).slice(0, 4);
  const bonuses = (summary.bonuses || []).filter(([, value]) => Number(value) !== 1);
  return h('div', { className: 'tc-return-recap-backdrop', role: 'presentation', onMouseDown: event => { if (event.target === event.currentTarget) onClose?.(); } },
    h('section', { className: 'tc-return-recap', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tc-return-recap-title' },
      h('div', { className: 'tc-return-recap-topline' }, h('span', { className: 'tc-return-recap-orbit', 'aria-hidden': 'true' }, '✦'), h('span', { className: 'kicker' }, returning ? t('A LITTLE CATCH-UP') : t('SESSION SUMMARY'))),
      h('h2', { id: 'tc-return-recap-title' }, returning ? t('Welcome back!') : t('Welcome back')),
      returning ? h('p', { className: 'tc-return-recap-away' }, awayLabel) : null,
      h('div', { className: 'tc-return-recap-earnings' },
        h('span', null, t('Offline earnings')),
        h('strong', null, '+' + format(summary.earned) + ' TP'),
        h('small', null, t('Offline progress is capped at 8 hours.'))),
      h('details', { className: 'tc-return-recap-details' },
        h('summary', null, h('span', null, t('Production details')), h('span', { 'aria-hidden': 'true' }, '⌄')),
        sources.length ? h('div', { className: 'tc-return-recap-list' }, ...sources.map(item => h('div', { className: 'tc-return-recap-row', key: item.name }, h('span', null, t(item.name)), h('b', null, '+' + format(item.earned) + ' TP')))) : h('p', { className: 'tc-return-recap-empty' }, t('No automated production was active.')),
        bonuses.length ? h('div', { className: 'tc-return-recap-bonuses' }, ...bonuses.map(([name, value]) => h('span', { key: name }, t(name) + ' · ×' + Number(value).toFixed(2)))) : null),
      h('button', { type: 'button', className: 'tc-return-recap-continue', onClick: onClose }, t('Continue'))
    )
  );
}
