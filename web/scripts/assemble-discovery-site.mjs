import { copyFile, mkdir, readFile, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED_SITE_FILES = ['index.html','wiki.html','styles.css','site.js','favicon.svg','404.html','robots.txt','sitemap.xml'];

export async function assembleDiscoverySite({ distDir = resolve('dist'), siteDir = resolve('site') } = {}) {
  const dist = resolve(distDir);
  const site = resolve(siteDir);
  const gameDir = join(dist, 'game');
  const gameEntryPath = join(gameDir, 'index.html');
  const gameEntry = await readFile(gameEntryPath, 'utf8');
  if (!gameEntry.includes('assets/')) throw new Error('The production game entry does not look like a Vite build.');
  await access(join(gameDir, 'assets'));
  for (const file of REQUIRED_SITE_FILES) await access(join(site, file));
  await mkdir(dist, { recursive: true });
  for (const file of REQUIRED_SITE_FILES) await copyFile(join(site, file), join(dist, file));
  const landing = await readFile(join(dist, 'index.html'), 'utf8');
  if (!landing.includes('./wiki.html') || !landing.includes('./site.js') || !landing.includes('releases/latest')) {
    throw new Error('The assembled landing page is missing a required wiki, script or full-game link.');
  }
  if (await readFile(gameEntryPath, 'utf8') !== gameEntry) {
    throw new Error('Website assembly changed the versioned game entry point.');
  }
  await access(join(gameDir, 'assets'));
  return { files: [...REQUIRED_SITE_FILES], distDir: dist, gameDir };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await assembleDiscoverySite();
  process.stdout.write('Discovery hub assembled: ' + result.files.join(', ') + '\n');
}
