import { readFileSync } from 'node:fs';

export function readStyles() {
  const entry = new URL('../../src/styles.css', import.meta.url);
  const manifest = readFileSync(entry, 'utf8');
  const imports = [...manifest.matchAll(/@import\s+["']([^"']+)["'];/g)];
  if (!imports.length) throw new Error('The main stylesheet manifest has no CSS module imports.');
  return imports.map(([, path]) => readFileSync(new URL(path, entry), 'utf8')).join('\n');
}
