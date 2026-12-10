import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const appId = 'com.ne0gl1t.techyclicker';
const pagesBase = 'https://ne0gl1tch20.github.io/techy-clicker/ota/';
const dist = resolve(root, 'dist');
const otaDir = resolve(root, 'public/ota');
const privateKey = resolve(root, '.capgo_key_v2');
const manifestPath = join(otaDir, 'manifest.json');

function fail(message) {
  console.error('OTA publish stopped: ' + message);
  process.exit(1);
}
function runCapgo(args) {
  try {
    const output = execFileSync('npx', ['--yes', '@capgo/cli@latest', ...args], {
      cwd: root, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 20 * 1024 * 1024
    });
    const candidates = output.match(/\{[\s\S]*?\}/g) || [];
    for (let i = candidates.length - 1; i >= 0; i--) {
      try { return JSON.parse(candidates[i]); } catch {}
    }
    fail('Capgo CLI did not return the expected JSON. Output: ' + output);
  } catch (error) {
    if (error.status !== undefined) process.exit(error.status || 1);
    throw error;
  }
}
function zipFiles() {
  return readdirSync(root).filter(name => name.toLowerCase().endsWith('.zip'));
}
function newestZip(exclude) {
  return zipFiles().filter(name => name !== exclude)
    .map(name => ({ name, time: statSync(join(root, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time)[0]?.name || '';
}
function bumpPatch(version) {
  const match = String(version || '0.2.0').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return '0.2.1';
  return match[1] + '.' + match[2] + '.' + (Number(match[3]) + 1);
}
function readJson(path, fallback) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
}

if (!existsSync(dist) || !existsSync(join(dist, 'index.html'))) fail('Run npm run build first. dist/index.html is missing.');
if (!existsSync(privateKey)) fail('Private key missing. Complete the one-time setup in OTA_UPDATES.md first.');
const oldManifest = readJson(manifestPath, { version: '0.2.0' });
const packageInfo = readJson(join(root, 'package.json'), { version: '0.2.0' });
const baseVersion = compareVersionStrings(oldManifest.version, packageInfo.version) > 0 ? oldManifest.version : packageInfo.version;
const version = process.env.OTA_VERSION || bumpPatch(baseVersion);
if (!/^\d+\.\d+\.\d+$/.test(version)) fail('OTA_VERSION must be semver, for example 0.2.1.');

const before = new Set(zipFiles());
const plainName = 'techy-clicker-' + version + '.zip';
const zipInfo = runCapgo([
  'bundle', 'zip', appId, '--path', 'dist', '--bundle', version,
  '--name', plainName, '--json', '--key-v2'
]);
const plainPath = zipInfo.filename || zipInfo.zipPath || zipInfo.path || zipInfo.filePath || plainName;
if (!zipInfo.checksum) fail('Capgo zip JSON did not include checksum.');
if (!existsSync(resolve(root, plainPath))) {
  const created = zipFiles().filter(name => !before.has(name));
  const found = created.find(name => name.includes(version)) || created[0];
  if (!found) fail('Could not locate the ZIP produced by Capgo CLI.');
}
const sourceZip = existsSync(resolve(root, plainPath))
  ? plainPath
  : zipFiles().filter(name => !before.has(name)).find(name => name.includes(version)) || zipFiles().filter(name => !before.has(name))[0];
if (!sourceZip || !existsSync(resolve(root, sourceZip))) fail('Could not locate the ZIP produced by Capgo CLI.');

const encryptedInfo = runCapgo([
  'bundle', 'encrypt', sourceZip, zipInfo.checksum, '--json', '--key', privateKey
]);
const encryptedPath = encryptedInfo.filename || encryptedInfo.zipPath || encryptedInfo.path || encryptedInfo.filePath || newestZip(sourceZip);
if (!encryptedPath || !existsSync(resolve(root, encryptedPath))) fail('Could not locate the encrypted OTA archive.');
if (!encryptedInfo.ivSessionKey) fail('Capgo encrypt JSON did not include ivSessionKey.');
if (!encryptedInfo.checksum) fail('Capgo encrypt JSON did not include the signed checksum.');

const fileName = 'bundle-' + version + '.zip';
renameSync(resolve(root, encryptedPath), join(otaDir, fileName));
if (sourceZip !== encryptedPath && existsSync(resolve(root, sourceZip))) rmSync(resolve(root, sourceZip));
const manifest = {
  enabled: true,
  version,
  url: pagesBase + fileName,
  checksum: encryptedInfo.checksum,
  sessionKey: encryptedInfo.ivSessionKey,
  builtAt: new Date().toISOString()
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
const oldBundles = readdirSync(otaDir).filter(name => /^bundle-\d+\.\d+\.\d+\.zip$/.test(name)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
for (const old of oldBundles.slice(2)) rmSync(join(otaDir, old));
console.log('');
console.log('Signed Android OTA bundle ' + version + ' is ready.');
console.log('Bundle: public/ota/' + fileName);
console.log('Manifest: public/ota/manifest.json');
console.log('Next: git add public/ota && git commit && git push.');
console.log('GitHub Pages will publish it after Web Play checks pass.');

function compareVersionStrings(left, right) {
  const a = String(left || '0.0.0').split('.').map(Number);
  const b = String(right || '0.0.0').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return Math.sign(delta);
  }
  return 0;
}
