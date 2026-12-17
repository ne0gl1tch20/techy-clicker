import { createElement as h } from 'react';

function ScreenMarkup({ html = '' }) {
  return h('div', { className: 'react-screen-content', style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: html } });
}

export function AchievementsView(props) { return h(ScreenMarkup, props); }
export function ObjectivesView(props) { return h(ScreenMarkup, props); }
export function GeneratorEncyclopediaView(props) { return h(ScreenMarkup, props); }
