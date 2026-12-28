import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const desktop = await readFile(new URL('../src/styles/21-desktop-layout.css', import.meta.url), 'utf8');
const home = await readFile(new URL('../src/styles/05-home-gameplay.css', import.meta.url), 'utf8');
const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Desktop navigation becomes a labeled sidebar with a distinct Wish destination', () => {
  assert.match(desktop, /--tc-sidebar-width:\s*196px/);
  assert.match(desktop, /\.nav-item\s*\{[^}]*flex-direction:\s*row/s);
  assert.match(desktop, /\.nav-item small\s*\{[^}]*font-size:\s*13px/s);
  assert.match(desktop, /#nav-wish:not\(\.is-locked\)/);
  assert.match(desktop, /#nav-wish\.active/);
  assert.match(index, /id="nav-wish" data-page="wishes"/);
});

test('Desktop Wish pull actions and reveal surfaces receive desktop sizing', () => {
  assert.match(desktop, /\.wish-actions-premium\s*\{[^}]*width:\s*min\(100%, 540px\)/s);
  assert.match(desktop, /\.wish-actions-premium \.wish-pull-button\s*\{[^}]*min-height:\s*48px/s);
  assert.match(desktop, /\.wish-reveal-card,[\s\S]*?\.wish-summary-card/);
  assert.match(desktop, /\.wish-actions-premium \.wish-pull-button:focus-visible/);
  assert.match(desktop, /left:\s*calc\(var\(--tc-sidebar-width\) \+ 24px\)/);
  assert.match(desktop, /\.wishes-screen \.wish-panel-premium\s*\{[^}]*padding-bottom:\s*24px/s);
  assert.match(desktop, /@media \(min-width: 900px\) and \(max-height: 720px\)\s*\{[\s\S]*?\.wish-actions-premium\s*\{[^}]*position:\s*fixed/s);
});

test('Desktop Home purchase dock uses readable horizontal generator tiles', () => {
  assert.match(home, /#home-quick-access-dock #home-generators\.home-quick-access\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/s);
  assert.match(home, /#home-generators \.home-generator-card\s*\{[^}]*grid-template-columns:\s*auto minmax\(0, 1fr\) auto/s);
  assert.match(home, /#home-generators \.home-generator-buy\s*\{[^}]*min-height:\s*48px/s);
});

test('Desktop Nimmy help dock supports readable, scrollable mouse and keyboard interactions', () => {
  assert.match(home, /#screen\.nimmy-help-dock-active\s*\{[^}]*padding-bottom:/s);
  assert.match(home, /\.nimmy-help-scroll\s*\{[^}]*max-height:[^}]*overflow-y:auto/s);
  assert.match(home, /\.nimmy-help-topic:focus-visible/);
  assert.match(home, /\.nimmy-help-topic:hover/);
});

test('Desktop-only rules preserve the existing mobile dock and responsive breakpoints', () => {
  assert.match(home, /\.home-quick-access-dock\{display:none;position:absolute/);
  assert.match(home, /@media\s*\(min-width:\s*900px\)/);
  assert.match(desktop, /@media\s*\(min-width:\s*1200px\)/);
  assert.match(desktop, /@media\s*\(min-width:\s*900px\) and \(max-height:\s*720px\)/);
  assert.match(desktop, /prefers-reduced-motion:\s*reduce/);
});
