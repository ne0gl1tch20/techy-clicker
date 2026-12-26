import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { buildResourceFileIndex, copyResourceBundle } from './resource-index.mjs';

const root = process.cwd();
const dist = resolve(root, 'dist/game');
const outDir = resolve(root, 'public/updates');
const version = process.env.UPDATE_VERSION || JSON.parse(readFileSync(join(root, 'game-version.json'), 'utf8')).version;
const buildNumber = Number(process.env.BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || 0);
const commit = String(process.env.COMMIT_SHA || process.env.GITHUB_SHA || '').trim();
if (!Number.isSafeInteger(buildNumber) || buildNumber < 1) throw new Error('BUILD_NUMBER must be a positive integer.');
if (!/^[a-f0-9]{40}$/i.test(commit)) throw new Error('COMMIT_SHA must be a full 40-character Git commit SHA.');
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) throw new Error('UPDATE_VERSION must be semver.');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build first.');
mkdirSync(outDir, { recursive: true });
const archiveName = 'techy-clicker-resources.zip';
const archive = join(outDir, archiveName);
if (existsSync(archive)) rmSync(archive);
const staging = mkdtempSync(join(tmpdir(), 'techy-clicker-resource-bundle-'));
let sizeBytes;
let hash;
let fileIndex;
try {
  copyResourceBundle(dist, staging);
  const buildMetaPath = join(staging, 'build-meta.json');
  if (!existsSync(buildMetaPath)) throw new Error('The built resource bundle is missing build-meta.json.');
  const buildMeta = JSON.parse(readFileSync(buildMetaPath, 'utf8'));
  if (Number(buildMeta.buildNumber) !== buildNumber || String(buildMeta.commit || '').toLowerCase() !== commit.toLowerCase() || String(buildMeta.resourceVersion || '') !== version) {
    throw new Error('Resource build metadata does not match this workflow run.');
  }
  fileIndex = buildResourceFileIndex(staging, 'https://ne0gl1tch20.github.io/techy-clicker/game/');
  const forbidden = fileIndex.files.find(file => ['bootstrap', 'ota', 'test-fixtures', 'text-fixtures'].includes(file.path.split('/')[0]));
  if (forbidden) throw new Error('Excluded directory unexpectedly entered resource index: ' + forbidden.path);
  execFileSync('zip', ['-qr', archive, '.'], { cwd: staging });
  const archivePaths = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  const leakedPath = archivePaths.find(path => ['bootstrap', 'ota', 'test-fixtures', 'text-fixtures'].includes(path.split('/')[0]));
  if (leakedPath) throw new Error('Excluded directory unexpectedly entered resource archive: ' + leakedPath);
  sizeBytes = statSync(archive).size;
  hash = createHash('sha256').update(readFileSync(archive)).digest('hex');
} finally {
  rmSync(staging, { recursive: true, force: true });
}
const manifest = {
  enabled: true,
  version,
  buildNumber,
  commit,
  url: 'https://ne0gl1tch20.github.io/techy-clicker/updates/' + archiveName,
  fileBaseUrl: fileIndex.baseUrl,
  files: fileIndex.files,
  fileCount: fileIndex.files.length,
  totalFileBytes: fileIndex.totalBytes,
  sizeBytes,
  sha256: hash,
  algorithm: 'SHA-256',
  builtAt: new Date().toISOString()
};
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
// Release builds publish one verified ZIP asset. Do not advertise Pages-hosted
// per-file URLs in this manifest: Android must download the resource archive
// directly from GitHub Releases when the Releases manifest is available.
const { files: _pagesFiles, fileBaseUrl: _pagesFileBaseUrl, ...releaseArchiveManifest } = manifest;
const releaseManifest = {
  ...releaseArchiveManifest,
  url: 'https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/' + archiveName
};
writeFileSync(join(outDir, 'release-manifest.json'), JSON.stringify(releaseManifest, null, 2) + '\n');
console.log('Unsigned web bundle created:', archive);
console.log('Archive size:', sizeBytes, 'bytes');
console.log('Indexed resources:', fileIndex.files.length, 'files /', fileIndex.totalBytes, 'bytes');
console.log('SHA-256:', hash);
console.log('Manifest:', join(outDir, 'manifest.json'));
