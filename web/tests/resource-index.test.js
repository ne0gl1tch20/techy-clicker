import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildResourceFileIndex } from '../scripts/resource-index.mjs';

test('resource file index is deterministic and contains byte sizes and SHA-256 hashes', () => {
  const root = mkdtempSync(join(tmpdir(), 'techy-resource-index-'));
  try {
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), '<main>game</main>');
    writeFileSync(join(root, 'assets', 'engine.js'), 'export const ready = true;');
    const index = buildResourceFileIndex(root, 'https://ne0gl1tch20.github.io/techy-clicker/');
    assert.deepEqual(index.files.map(file => file.path), ['assets/engine.js', 'index.html']);
    const engine = Buffer.from('export const ready = true;');
    assert.deepEqual(index.files[0], {
      path: 'assets/engine.js',
      size: engine.length,
      sha256: createHash('sha256').update(engine).digest('hex')
    });
    assert.equal(index.baseUrl, 'https://ne0gl1tch20.github.io/techy-clicker/');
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
    assert.throws(() => buildResourceFileIndex(root, 'https://ne0gl1tch20.github.io/techy-clicker/'), /root index.html/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
