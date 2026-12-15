import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('More and destination attention badges are visible, localized and accessible', async () => {
  const indicators = await read('../src/ui/attention-indicators.js');
  const styles = await read('../src/styles/01-foundation.css');
  const main = await read('../src/main.js');
  assert.match(indicators, /\.attention-indicator/);
  assert.match(indicators, /Achievements, reward ready to claim/);
  assert.match(indicators, /Events, new content unread/);
  assert.match(indicators, /claimableEventRewards/);
  assert.match(indicators, /item\.rewards && !item\.claimedAt/);
  assert.match(indicators, /translate\(/);
  assert.match(styles, /\.attention-indicator\{[^}]*border-radius:50%/);
  assert.match(styles, /background:#e34c5b/);
  assert.match(main, /createAttentionIndicators\(\{[^}]*translate: t/);
});

test('opening Events does not clear unread content until explicit acknowledgement', async () => {
  const renderer = await read('../src/ui/event-renderer.js');
  const html = await read('../index.html');
  assert.match(html, /id="acknowledge-events"[^>]*hidden/);
  assert.match(renderer, /addEventListener\('click'/);
  assert.match(renderer, /closest\('#acknowledge-events'\)/);
  assert.match(renderer, /hasUnreadEventContent\(state, \[item\]\)/);
  assert.match(renderer, /markEventContentRead\(state, item\.id, item\.contentVersion\)/);
  assert.doesNotMatch(renderer, /for \(const item of getVisibleEventContent\(\)\) markEventContentRead/);
  assert.doesNotMatch(renderer, /void persist\(\);\s*renderAttentionIndicators\(\);\s*};/);
});
