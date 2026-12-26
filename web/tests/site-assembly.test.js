import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packageGameSite } from '../scripts/package-game-site.mjs';
import { assembleDiscoverySite } from '../scripts/assemble-discovery-site.mjs';
import { stampDiscoverySite } from '../scripts/stamp-discovery-site.mjs';

const siteFiles = ['index.html', 'wiki.html', 'styles.css', 'site.js', 'favicon.svg', '404.html', 'robots.txt', 'sitemap.xml'];

test('game build is moved into its own directory before website assembly', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-site-package-'));
  const dist = join(root, 'dist');
  try {
    mkdirSync(join(dist, 'assets'), { recursive: true });
    mkdirSync(join(dist, 'bootstrap'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<script src="./assets/game.js"></script>');
    writeFileSync(join(dist, 'assets', 'game.js'), 'game');
    writeFileSync(join(dist, 'build-meta.json'), '{"resourceVersion":"1.0.7"}');
    writeFileSync(join(dist, 'bootstrap', 'index.html'), 'bootstrap');
    const result = packageGameSite({ distDir: dist });
    assert.equal(result.gameDir, join(dist, 'game'));
    assert.equal(readFileSync(join(dist, 'game', 'index.html'), 'utf8'), '<script src="./assets/game.js"></script>');
    assert.equal(readFileSync(join(dist, 'game', 'build-meta.json'), 'utf8'), '{"resourceVersion":"1.0.7"}');
    assert.equal(readFileSync(join(dist, 'bootstrap', 'index.html'), 'utf8'), 'bootstrap');
    assert.equal(existsSync(join(dist, 'index.html')), false);
    assert.equal(existsSync(join(dist, 'game', 'bootstrap')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('website assembly writes only to the Pages root and preserves the game entry point', async () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-site-assembly-'));
  const dist = join(root, 'dist');
  const gameHtml = '<script type="module" src="./assets/game.js"></script>';
  try {
    mkdirSync(join(dist, 'game', 'assets'), { recursive: true });
    writeFileSync(join(dist, 'game', 'index.html'), gameHtml);
    writeFileSync(join(dist, 'game', 'assets', 'game.js'), 'game-engine');
    const site = join(root, 'site');
    mkdirSync(site);
    for (const file of siteFiles) {
      const content = file === 'index.html'
        ? '<a href="./wiki.html">Wiki</a><script src="./site.js"></script><a href="https://github.com/ne0gl1tch20/techy-clicker/releases/latest">Game</a>'
        : 'website:' + file;
      writeFileSync(join(site, file), content);
    }
    const result = await assembleDiscoverySite({ distDir: dist, siteDir: site });
    assert.equal(result.gameDir, join(dist, 'game'));
    assert.match(readFileSync(join(dist, 'index.html'), 'utf8'), /<a href/);
    assert.equal(readFileSync(join(dist, 'game', 'index.html'), 'utf8'), gameHtml);
    assert.equal(readFileSync(join(dist, 'game', 'assets', 'game.js'), 'utf8'), 'game-engine');
    assert.equal(readFileSync(join(dist, 'wiki.html'), 'utf8'), 'website:wiki.html');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('website metadata has an independent SemVer and does not overwrite game metadata', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-site-version-'));
  const dist = join(root, 'dist');
  const versionFile = join(root, 'site-version.json');
  const commit = 'a'.repeat(40);
  try {
    mkdirSync(join(dist, 'game'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), 'website');
    writeFileSync(join(dist, 'game', 'index.html'), 'game');
    writeFileSync(join(dist, 'game', 'build-meta.json'), '{"resourceVersion":"1.0.123"}');
    writeFileSync(versionFile, '{"version":"2.4.1"}');
    const result = stampDiscoverySite({ distDir: dist, versionFile, buildNumber: '124', commit });
    assert.equal(result.websiteVersion, '2.4.1');
    assert.equal(result.websiteBuildNumber, 124);
    assert.equal(JSON.parse(readFileSync(join(dist, 'site-meta.json'), 'utf8')).websiteVersion, '2.4.1');
    assert.equal(readFileSync(join(dist, 'game', 'build-meta.json'), 'utf8'), '{"resourceVersion":"1.0.123"}');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
