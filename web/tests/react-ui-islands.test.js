import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

const [main, view, packageJson, html, bootstrap] = await Promise.all([
  read('../src/main.js'),
  read('../src/ui/react/changelog-view.js'),
  read('../package.json').then(JSON.parse),
  read('../index.html'),
  read('../bootstrap/index.html')
]);

test('React is installed for UI islands without replacing the game runtime', () => {
  assert.ok(packageJson.dependencies.react.startsWith('^19.'));
  assert.ok(packageJson.dependencies['react-dom'].startsWith('^19.'));
  assert.ok(main.includes("import { createElement } from 'react';"));
  assert.ok(main.includes("import { createRoot } from 'react-dom/client';"));
  assert.ok(main.includes("import { ChangelogView } from './ui/react/changelog-view.js';"));
  assert.ok(main.includes('const root = createRoot(target);'));
  assert.ok(main.includes('root.render(createElement(ChangelogView, { html: parseMarkdown(CHANGELOG) }));'));
  assert.ok(view.includes("className: 'changelog-react-view'"));
  assert.ok(view.includes('dangerouslySetInnerHTML: { __html: html }'));
  assert.ok(html.includes('id="changelog-content" class="changelog-content"'));
  assert.doesNotMatch(bootstrap, /react-dom|from ['"]react['"]/);
});

test('React migration stays outside gameplay, persistence, rendering and native systems', () => {
  assert.ok(main.includes("import { Assets } from 'pixi.js';"));
  assert.ok(main.includes("import { initializeGameSession } from './core/game-session.js';"));
  assert.ok(main.includes("import { startGameLoop } from './core/game-loop.js';"));
  assert.ok(main.includes("import { db, loadSave, loadSaveSession, saveGame"));
  assert.ok(main.includes("const BundleUpdater = registerPlugin('BundleUpdater')"));
  assert.ok(main.includes('bindGameplayInteractions({'));
  assert.ok(main.includes('startGameLoop({'));
  const changelogRenderer = main.slice(main.indexOf('function renderChangelog()'), main.indexOf('function setPage(', main.indexOf('function renderChangelog()')));
  assert.ok(changelogRenderer.includes("$('#changelog-content')"));
  assert.ok(changelogRenderer.includes("target.dataset.rendered === 'true'"));
  assert.ok(changelogRenderer.includes("target.dataset.rendered = 'true'"));
});
