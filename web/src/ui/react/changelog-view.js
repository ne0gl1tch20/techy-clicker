import { createElement } from 'react';

// React owns only the changelog article's contents. The existing Markdown parser
// escapes source HTML and returns the trusted markup consumed by this view.
export function ChangelogView({ html }) {
  return createElement('div', {
    className: 'changelog-react-view',
    dangerouslySetInnerHTML: { __html: html }
  });
}
