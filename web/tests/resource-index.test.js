import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildResourceFileIndex, copyResourceBundle } from '../scripts/resource-index.mjs';

test('resource file index is deterministic and contains byte sizes and SHA-256 hashes', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-resource-index-'));
  try {
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), '<main>game</main>');
    writeFileSync(join(root, 'assets', 'engine.js'), 'export const ready = true;');
    const index = buildResourceFileIndex(root, 'https://ne0gl1tch20.github.io/techy-clicker/game/');
    assert.deepEqual(index.files.map(file => file.path), ['assets/engine.js', 'index.html']);
    const engine = Buffer.from('export const ready = true;');
    assert.deepEqual(index.files[0], {
      path: 'assets/engine.js',
      size: engine.length,
      sha256: createHash('sha256').update(engine).digest('hex')
    });
    assert.equal(index.baseUrl, 'https://ne0gl1tch20.github.io/techy-clicker/game/');
    assert.equal(index.totalBytes, Buffer.byteLength('<main>game</main>') + engine.length);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('resource file index rejects an untrusted base URL and bundles without index.html', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-resource-index-invalid-'));
  try {
    writeFileSync(join(root, 'asset.txt'), 'asset');
    assert.throws(() => buildResourceFileIndex(root, 'https://example.com/'), /approved Techy Clicker/);
    assert.throws(() => buildResourceFileIndex(root, 'https://ne0gl1tch20.github.io/techy-clicker/'), /approved Techy Clicker/);
    assert.throws(() => buildResourceFileIndex(root, 'https://ne0gl1tch20.github.io/techy-clicker/game/'), /root index.html/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});


test('resource bundle excludes bootstrap, OTA manifests and test fixtures from the downloadable game archive', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-resource-filter-'));
  const source = join(root, 'source');
  const output = join(root, 'filtered');
  try {
    for (const directory of ['bootstrap', 'ota', 'test-fixtures', 'text-fixtures', 'assets']) mkdirSync(join(source, directory), { recursive: true });
    writeFileSync(join(source, 'index.html'), '<main>game</main>');
    for (const directory of ['bootstrap', 'ota', 'test-fixtures', 'text-fixtures']) writeFileSync(join(source, directory, 'excluded.txt'), 'not for players');
    writeFileSync(join(source, 'assets', 'engine.js'), 'export const ready = true;');
    copyResourceBundle(source, output);
    assert.deepEqual(readdirSync(output).sort(), ['assets', 'index.html']);
    const index = buildResourceFileIndex(output, 'https://ne0gl1tch20.github.io/techy-clicker/game/');
    assert.deepEqual(index.files.map(file => file.path), ['assets/engine.js', 'index.html']);
    assert.equal(index.files.some(file => ['bootstrap', 'ota', 'test-fixtures', 'text-fixtures'].includes(file.path.split('/')[0])), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
