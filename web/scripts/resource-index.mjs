import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const EXCLUDED_RESOURCE_DIRECTORIES = new Set(['bootstrap', 'ota', 'test-fixtures', 'text-fixtures']);

export function copyResourceBundle(sourceRoot, destinationRoot) {
  mkdirSync(destinationRoot, { recursive: true });
  cpSync(sourceRoot, destinationRoot, {
    recursive: true,
    filter(source) {
      const path = relative(sourceRoot, source).split(sep).join('/');
      if (!path || path === '.') return true;
      const topLevel = path.split('/')[0];
      return !EXCLUDED_RESOURCE_DIRECTORIES.has(topLevel);
    }
  });
  return destinationRoot;
}

export function buildResourceFileIndex(root, baseUrl) {
  const normalizedBase = new URL(baseUrl);
  if (normalizedBase.protocol !== 'https:' || normalizedBase.hostname !== 'ne0gl1tch20.github.io'
    || normalizedBase.pathname !== '/techy-clicker/game/' || normalizedBase.search || normalizedBase.hash) {
    throw new Error('Resource file base URL must be the approved Techy Clicker GitHub Pages root.');
  }
  const files = [];
  let totalBytes = 0;
  const visit = directory => {
    const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      if (directory === root && EXCLUDED_RESOURCE_DIRECTORIES.has(entry.name)) continue;
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) { visit(absolute); continue; }
      if (!entry.isFile()) throw new Error('Resource bundle contains a non-regular file: ' + absolute);
      const path = relative(root, absolute).split(sep).join('/');
      if (!path || path.startsWith('/') || path.split('/').some(part => !part || part === '.' || part === '..')) {
        throw new Error('Resource bundle contains an unsafe path: ' + path);
      }
      const bytes = readFileSync(absolute);
      const size = statSync(absolute).size;
      if (bytes.length !== size) throw new Error('Resource changed while its file index was being generated: ' + path);
      totalBytes += size;
      if (totalBytes > 160 * 1024 * 1024) throw new Error('Resource bundle exceeds the 160 MB file-index limit.');
      files.push({ path, size, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
  };
  visit(root);
  if (!files.some(file => file.path === 'index.html')) throw new Error('Resource bundle is missing root index.html.');
  return { baseUrl: normalizedBase.href, files, totalBytes };
}
