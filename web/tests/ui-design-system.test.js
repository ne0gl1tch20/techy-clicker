import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('the shared design system is the final global stylesheet layer', async () => {
  const manifest = await read('../src/styles.css');
  const design = await read('../src/styles/16-design-system.css');
  assert.ok(manifest.lastIndexOf('16-design-system.css') > manifest.lastIndexOf('05-encyclopedia.css'));
  for (const token of [
    '--tc-space-1', '--tc-space-8', '--tc-page-gutter', '--tc-content-width',
    '--tc-control-height', '--tc-radius-sm', '--tc-radius-lg',
    '--tc-surface', '--tc-border', '--tc-shadow-card', '--tc-title'
  ]) assert.ok(design.includes(token), 'Missing shared token ' + token);
  for (const surface of [
    '.stats-grid-inner .stat-card', '.achievement-category', '.objective-task',
    '.encyclopedia-generator-card', '.event-archive-entry', '.seasonal-event-card',
    '.beta-event-card', '.mailbox-panel'
  ]) assert.ok(design.includes(surface), 'Missing shared surface contract ' + surface);
});

test('mailbox uses the shared palette, spacing and control geometry without stacked override passes', async () => {
  const mailbox = await read('../src/ui/react/mailbox.css');
  assert.match(mailbox, /var\(--tc-border, var\(--line\)\)/);
  assert.match(mailbox, /var\(--tc-radius-lg, 17px\)/);
  assert.match(mailbox, /var\(--tc-control-height-compact, 38px\)/);
  assert.match(mailbox, /var\(--mint\)/);
  assert.match(mailbox, /@media \(max-width: 560px\)/);
  assert.match(mailbox, /@media \(max-width: 360px\)/);
  assert.match(mailbox, /prefers-reduced-motion/);
  assert.doesNotMatch(mailbox, /Compact mailbox density pass|Final compact pass/);
  assert.doesNotMatch(mailbox, /var\(--border,|var\(--accent,/);
});

test('React mailbox remains inside the shared localization observer and controller boundary', async () => {
  const main = await read('../src/main.js');
  const entry = await read('../src/startup-entry.js');
  const i18n = await read('../src/core/i18n.js');
  const views = await read('../src/ui/react/screen-views.js');
  assert.ok(entry.includes("import './styles.css';"));
  assert.ok(entry.includes("import './ui/react/mailbox.css';"));
  assert.equal(main.includes("import './styles.css';"), false);
  assert.equal(main.includes("import './ui/react/mailbox.css';"), false);
  assert.ok(main.includes('mailboxRoot.render(createElement(NotificationCenterView, { model, t }))'));
  assert.ok(i18n.includes('new MutationObserver'));
  assert.ok(i18n.includes('translateTree(node)'));
  assert.ok(views.includes('export function NotificationCenterView'));
  assert.ok(views.includes('data-mail-claim'));
});
