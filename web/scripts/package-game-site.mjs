import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function packageGameSite({ distDir = resolve('dist') } = {}) {
  const dist = resolve(distDir);
  const gameDir = join(dist, 'game');
  if (!existsSync(join(dist, 'index.html')) || !existsSync(join(dist, 'assets'))) {
    throw new Error('The production game build is missing index.html or assets/.');
  }
  if (existsSync(gameDir) && readdirSync(gameDir).length > 0) {
    throw new Error('The game output directory already contains files; refusing to overwrite a previous package.');
  }
  mkdirSync(gameDir, { recursive: true });
  const entries = readdirSync(dist).filter(name => name !== 'game' && name !== 'bootstrap');
  for (const name of entries) renameSync(join(dist, name), join(gameDir, name));
  if (!existsSync(join(gameDir, 'index.html')) || !existsSync(join(gameDir, 'assets'))) {
    throw new Error('Could not isolate the complete game build under dist/game/.');
  }
  return { gameDir, moved: entries, bootstrapDir: existsSync(join(dist, 'bootstrap')) ? join(dist, 'bootstrap') : null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = packageGameSite();
  process.stdout.write('Game build isolated: ' + result.moved.length + ' entries moved to dist/game/.\n');
}
