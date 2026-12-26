import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function stampDiscoverySite({
  distDir = resolve('dist'),
  versionFile = resolve('site-version.json'),
  buildNumber = process.env.BUILD_NUMBER,
  commit = process.env.COMMIT_SHA
} = {}) {
  const dist = resolve(distDir);
  const versionData = JSON.parse(readFileSync(resolve(versionFile), 'utf8'));
  const websiteVersion = String(versionData.version || '').trim();
  const sequence = Number(buildNumber);
  const sourceCommit = String(commit || '').trim();
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(websiteVersion)) {
    throw new Error('Website version must be semantic versioning in site-version.json.');
  }
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error('BUILD_NUMBER must be a positive website build sequence.');
  }
  if (!/^[a-f0-9]{40}$/i.test(sourceCommit)) {
    throw new Error('COMMIT_SHA must be a full 40-character Git commit SHA.');
  }
  if (!existsSync(join(dist, 'index.html')) || !existsSync(join(dist, 'game', 'index.html'))) {
    throw new Error('The website root and isolated game entry point must both exist before website metadata is stamped.');
  }
  const metadata = {
    websiteVersion,
    websiteBuildNumber: sequence,
    commit: sourceCommit,
    builtAt: new Date().toISOString()
  };
  writeFileSync(join(dist, 'site-meta.json'), JSON.stringify(metadata, null, 2) + '\n');
  return metadata;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = stampDiscoverySite();
  process.stdout.write('Discovery website v' + result.websiteVersion + ' stamped independently of game resources.\n');
}
