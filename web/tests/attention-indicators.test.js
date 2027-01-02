import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('More and destination attention badges are visible, localized and accessible', async () => {
  const indicators = await read('../src/ui/attention-indicators.js');
  const moreMenu = await read('../src/ui/react/more-menu-view.js');
  const styles = await read('../src/styles/01-foundation.css');
  const main = await read('../src/main.js');
  assert.match(indicators, /\.attention-indicator/);
  assert.match(indicators, /Achievements, reward ready to claim/);
  assert.match(indicators, /Events, new content unread/);
  assert.match(indicators, /claimableEventRewards/);
  assert.match(indicators, /item\.rewards && !item\.claimedAt/);
  assert.match(indicators, /onMoreMenuAttention\?\.\(/);
  assert.doesNotMatch(indicators, /\$\('#open-(?:achievements|events|notifications)'\)/);
  assert.match(moreMenu, /attentionPageByMenuPage/);
  assert.match(moreMenu, /className: 'attention-indicator'/);
  assert.match(moreMenu, /'data-attention': attentionKey \? String\(visible\)/);
  assert.match(styles, /\.attention-indicator\{[^}]*border-radius:50%/);
  assert.match(styles, /background:#e34c5b/);
  assert.match(main, /createAttentionIndicators\(\{[^}]*translate: t/);
  assert.match(main, /onMoreMenuAttention: attention => \{[\s\S]*?const changed = Object\.keys\(attention\)\.some\(key =>[\s\S]*?moreMenuAttention = attention;[\s\S]*?renderMoreMenu\(\);/);
  assert.match(main, /attention: moreMenuAttention/);
});

test('opening Events automatically marks currently visible content as read', async () => {
  const renderer = await read('../src/ui/event-renderer.js');
  const html = await read('../index.html');
  assert.doesNotMatch(html, /id="acknowledge-events"/);
  assert.doesNotMatch(renderer, /acknowledge-events/);
  assert.match(renderer, /view\.enabled \? getVisibleEventContent\(\) : \[\]/);
  assert.match(renderer, /hasUnreadEventContent\(state, \[item\]\)/);
  assert.match(renderer, /markEventContentRead\(state, item\.id, item\.contentVersion\)/);
  assert.match(renderer, /if \(readStateChanged\) void persist\(\)/);
  assert.ok(renderer.includes('onEvents?.({'));
});
