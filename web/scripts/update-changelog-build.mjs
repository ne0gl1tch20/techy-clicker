import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { updateChangelogContent } from './changelog-build-utils.mjs';

const rootChangelog = fileURLToPath(new URL('../../CHANGELOG.md', import.meta.url));
const gameChangelog = fileURLToPath(new URL('../src/content/CHANGELOG.md', import.meta.url));

const buildNumber = String(process.env.BUILD_NUMBER || '').trim();
const appVersion = String(process.env.APP_VERSION || '').trim();
const commitSha = String(process.env.COMMIT_SHA || '').trim();
const resourceVersion = String(process.env.RESOURCE_VERSION || '').trim();
const websiteVersion = String(process.env.WEBSITE_VERSION || '').trim();
const buildDate = String(process.env.BUILD_DATE || new Date().toISOString().slice(0, 10)).trim();
const buildId = String(process.env.BUILD_ID || '').trim();
let subject = String(process.env.CHANGELOG_TITLE || process.env.COMMIT_SUBJECT || 'Gameplay updates and fixes')
  .split(/\r?\n/, 1)[0]
  .trim()
  .replace(/[<>]/g, '');

if (!buildNumber || !appVersion || !commitSha || !resourceVersion || !websiteVersion || !buildId) {
  throw new Error('BUILD_NUMBER, APP_VERSION, COMMIT_SHA, RESOURCE_VERSION, WEBSITE_VERSION and BUILD_ID are required.');
}
if (!/^[0-9]+\\.[0-9]+\\.[0-9]+$/.test(websiteVersion)) {
  throw new Error('WEBSITE_VERSION must be semantic versioning.');
}

const oneTimeNotesPath = fileURLToPath(new URL('../CHANGELOG_NEXT.md', import.meta.url));
try {
  const oneTimeNotes = (await readFile(oneTimeNotesPath, 'utf8')).trim();
  if (oneTimeNotes) subject = oneTimeNotes.split(/\r?\n/, 1)[0].trim().replace(/[<>]/g, '');
  await unlink(oneTimeNotesPath);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const commitUrl = 'https://github.com/ne0gl1tch20/techy-clicker/commit/' + commitSha;
const commitsUrl = 'https://github.com/ne0gl1tch20/techy-clicker/commits/main';
const entry = [
  '## Build #' + buildNumber + ' · v' + appVersion + ' (' + buildDate + ')',
  '',
  '- ' + subject,
  '- Resource bundle: `' + resourceVersion + '`.',
  '- Website: `' + websiteVersion + '`.',
  '- Source: [`' + commitSha.slice(0, 7) + '`](' + commitUrl + ').',
  '- You can view more in [the commits](' + commitsUrl + ').',
  ''
].join('\n');


for (const path of [rootChangelog, gameChangelog]) {
  const current = await readFile(path, 'utf8');
  await writeFile(path, updateChangelogContent(current, { buildNumber, appVersion, commitSha, resourceVersion, websiteVersion, buildId, buildDate, entry }), 'utf8');
}
