import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const root = process.cwd();
const dist = resolve(root, 'dist');
const outDir = resolve(root, 'public/updates');
const version = process.env.UPDATE_VERSION || JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) throw new Error('UPDATE_VERSION must be semver.');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build first.');
mkdirSync(outDir, { recursive: true });
const archiveName = 'techy-clicker-' + version + '.zip';
const archive = join(outDir, archiveName);
if (existsSync(archive)) rmSync(archive);
execFileSync('zip', ['-qr', archive, '.'], { cwd: dist });
const hash = createHash('sha256').update(readFileSync(archive)).digest('hex');
const manifest = {
  enabled: true,
  version,
  url: 'https://ne0gl1tch20.github.io/techy-clicker/updates/' + archiveName,
  sha256: hash,
  algorithm: 'SHA-256',
  builtAt: new Date().toISOString()
};
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Unsigned web bundle created:', archive);
console.log('SHA-256:', hash);
console.log('Manifest:', join(outDir, 'manifest.json'));
