import test from 'node:test';
import assert from 'node:assert/strict';
import { updateChangelogContent } from '../scripts/changelog-build-utils.mjs';

const metadata = { buildNumber: '6333', appVersion: '0.3.0', commitSha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', resourceVersion: '1.0.6333', websiteVersion: '1.0.0', buildId: 'web-6333-aaaaaaa', buildDate: '2026-12-25', entry: ['## Build #6333 · v0.3.0 (2026-12-25)', '', '- Fix changelog build history insertion.', '- Resource bundle: `1.0.6333`.', '- Website: `1.0.0`.'].join('\n') };

test('restores a missing marker after the existing history heading', () => {
  const result = updateChangelogContent('# Changelog\n\n## Build history\n\n## Older build\n', metadata);
  assert.match(result, /## Build history\n<!-- BUILD_HISTORY -->\n\n## Build #6333/);
});

test('creates a history section when both heading and marker are missing', () => {
  const result = updateChangelogContent('# Changelog\n', metadata);
  assert.match(result, /## Build history\n<!-- BUILD_HISTORY -->\n\n## Build #6333/);
});

test('does not duplicate an entry when the same build is stamped twice', () => {
  const first = updateChangelogContent('# Changelog\n\n## Build history\n', metadata);
  const second = updateChangelogContent(first, metadata);
  assert.equal((second.match(/## Build #6333 ·/g) || []).length, 1);
});

test('updates build identity metadata while preserving history', () => {
  const input = '# Changelog\n\n- **App version:** old\n- **Web Play CI build number:** 1\n- **Resource bundle version:** old\n- **Website version:** old\n- **Build ID:** old\n- **Source commit:** old\n- **CI result:** old\n\n## Build history\n';
  const result = updateChangelogContent(input, metadata);
  assert.match(result, /\*\*Web Play CI build number:\*\* 6333/);
  assert.match(result, /\*\*Build ID:\*\* `web-6333-aaaaaaa`/);
});
test('normalizes CRLF input and removes duplicate history markers', () => {
  const input = '# Changelog\r\n\r\n## Build history\r\n<!-- BUILD_HISTORY -->\r\n\r\n## Older build\r\n<!-- BUILD_HISTORY -->\r\n';
  const result = updateChangelogContent(input, metadata);
  assert.equal((result.match(/<!-- BUILD_HISTORY -->/g) || []).length, 1);
  assert.doesNotMatch(result, /\r/);
  assert.match(result, /## Build history\n<!-- BUILD_HISTORY -->\n\n## Build #6333/);
});

test('rejects malformed build numbers instead of creating unsafe headings', () => {
  assert.throws(() => updateChangelogContent('# Changelog\n', { ...metadata, buildNumber: '6333\n## Injected' }), /digits only/);
});
