import { readFileSync } from 'node:fs';

export function getStyleModulePaths() {
  const entry = new URL('../../src/styles.css', import.meta.url);
  const manifest = readFileSync(entry, 'utf8');
  const imports = [...manifest.matchAll(/@import\s+["']([^"']+)["'];/g)];
  if (!imports.length) throw new Error('The main stylesheet manifest has no CSS module imports.');
  return imports.map(([, path]) => new URL(path, entry));
}

export function readStyles() {
  return getStyleModulePaths()
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
}
