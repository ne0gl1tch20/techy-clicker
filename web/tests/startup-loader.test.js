import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyModuleFailure,
  formatModuleFailure,
  isModuleScriptUrl
} from '../src/startup-loader.js';

test('startup loader identifies a stalled module graph as a slow download', () => {
  const result = classifyModuleFailure({
    timedOut: true,
    error: new Error('startup timeout'),
    resources: [{ url: 'https://example.test/assets/game.js', status: null, pending: true }]
  });
  assert.equal(result.kind, 'slow-download');
  assert.equal(result.url, 'https://example.test/assets/game.js');
  assert.equal(result.status, null);
  assert.match(formatModuleFailure(result), /HTTP status: unavailable/);
});

test('startup loader identifies missing modules and preserves the failing URL and HTTP status', () => {
  const result = classifyModuleFailure({
    error: new TypeError('Failed to fetch dynamically imported module'),
    resources: [{ url: 'https://example.test/assets/missing.js', status: 404, failed: true }]
  });
  assert.equal(result.kind, 'missing-module');
  assert.equal(result.url, 'https://example.test/assets/missing.js');
  assert.equal(result.status, 404);
});

test('startup loader keeps a known missing-module response distinct from a later timeout', () => {
  const result = classifyModuleFailure({
    timedOut: true,
    error: new Error('startup timeout'),
    resources: [{ url: 'https://example.test/assets/missing.js', status: 404, failed: true }]
  });
  assert.equal(result.kind, 'missing-module');
  assert.equal(result.url, 'https://example.test/assets/missing.js');
  assert.equal(result.status, 404);
});

test('startup loader preserves non-404 HTTP failures for module requests', () => {
  const result = classifyModuleFailure({
    error: new TypeError('Failed to fetch dynamically imported module'),
    resources: [{ url: 'https://example.test/assets/vendor.js', status: 503, failed: true }]
  });
  assert.equal(result.kind, 'module-http-error');
  assert.equal(result.url, 'https://example.test/assets/vendor.js');
  assert.equal(result.status, 503);
});

test('startup loader distinguishes JavaScript evaluation errors from module network failures', () => {
  const syntax = classifyModuleFailure({ error: new SyntaxError('Unexpected token') });
  const reference = classifyModuleFailure({ error: new ReferenceError('missingVariable is not defined') });
  const runtimeType = classifyModuleFailure({ error: new TypeError('Cannot read properties of undefined') });
  const network = classifyModuleFailure({ error: new TypeError('Failed to fetch dynamically imported module') });

  assert.equal(syntax.kind, 'javascript-evaluation-error');
  assert.equal(reference.kind, 'javascript-evaluation-error');
  assert.equal(runtimeType.kind, 'javascript-evaluation-error');
  assert.equal(network.kind, 'module-network-error');
});

test('startup loader reports an errored resource even when the browser omits its HTTP status', () => {
  const result = classifyModuleFailure({
    error: new TypeError('Importing a module script failed'),
    resources: [{ url: 'https://example.test/assets/chunk.js', status: null, failed: true }]
  });
  assert.equal(result.kind, 'module-network-error');
  assert.equal(result.url, 'https://example.test/assets/chunk.js');
  assert.equal(result.status, null);
});

test('the lightweight loader runs before the game graph and observes module resource failures', async () => {
  const html = await (await import('node:fs/promises')).readFile(new URL('../index.html', import.meta.url), 'utf8');
  const loader = await (await import('node:fs/promises')).readFile(new URL('../src/startup-loader.js', import.meta.url), 'utf8');

  assert.match(html, /src="\.\/src\/startup-entry\.js"/);
  assert.doesNotMatch(html, /src="\/src\/main\.js"/);
  const entry = await (await import('node:fs/promises')).readFile(new URL('../src/startup-entry.js', import.meta.url), 'utf8');
  const main = await (await import('node:fs/promises')).readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(entry, /import ['"]\.\/styles\.css['"]/);
  assert.match(entry, /import ['"]\.\/ui\/react\/mailbox\.css['"]/);
  assert.doesNotMatch(main, /import ['"]\.\/styles\.css['"]/);
  assert.doesNotMatch(main, /import ['"]\.\/ui\/react\/mailbox\.css['"]/);
  assert.match(html, /getTimeoutReport/);
  assert.match(html, /collectInlineModuleReport/);
  assert.ok(html.includes('/\\.m?js'));
  assert.match(html, /inlineBreadcrumbs/);
  assert.match(html, /A JavaScript module failed before the game loader initialized/);
  assert.doesNotMatch(html, /Module graph errors are classified by the independent dynamic-import loader/);
  assert.match(html, /Module: '\s*\+/);
  assert.match(loader, /import\('\.\/main\.js'\)/);
  assert.match(loader, /new PerformanceObserver/);
  assert.match(loader, /responseStatus/);
  assert.match(loader, /addEventListener\('error'[\s\S]*?true\)/);
  assert.match(loader, /classifyModuleFailure/);
});

test('startup loader recognizes JavaScript module URLs in resource and element error events', () => {
  assert.equal(isModuleScriptUrl('https://example.test/assets/main.js'), true);
  assert.equal(isModuleScriptUrl('https://example.test/assets/chunk.mjs'), true);
  assert.equal(isModuleScriptUrl('https://example.test/assets/chunk.js?v=42'), true);
  assert.equal(isModuleScriptUrl('https://example.test/assets/chunk.mjs#module'), true);
  assert.equal(isModuleScriptUrl('https://example.test/assets/styles.css'), false);
  assert.equal(isModuleScriptUrl('https://example.test/assets/image.png'), false);
  assert.equal(isModuleScriptUrl(''), false);
});
