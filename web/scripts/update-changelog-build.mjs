import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const rootChangelog = fileURLToPath(new URL('../../CHANGELOG.md', import.meta.url));
const gameChangelog = fileURLToPath(new URL('../src/content/CHANGELOG.md', import.meta.url));

const buildNumber = String(process.env.BUILD_NUMBER || '').trim();
const appVersion = String(process.env.APP_VERSION || '').trim();
const commitSha = String(process.env.COMMIT_SHA || '').trim();
const resourceVersion = String(process.env.RESOURCE_VERSION || '').trim();
const buildDate = String(process.env.BUILD_DATE || new Date().toISOString().slice(0, 10)).trim();
const buildId = String(process.env.BUILD_ID || '').trim();
let subject = String(process.env.CHANGELOG_TITLE || process.env.COMMIT_SUBJECT || 'Gameplay updates and fixes')
  .split(/\r?\n/, 1)[0]
  .trim()
  .replace(/[<>]/g, '');

if (!buildNumber || !appVersion || !commitSha || !resourceVersion || !buildId) {
  throw new Error('BUILD_NUMBER, APP_VERSION, COMMIT_SHA, RESOURCE_VERSION and BUILD_ID are required.');
}

const oneTimeNotesPath = fileURLToPath(new URL('../CHANGELOG_NEXT.md', import.meta.url));
try {
  const oneTimeNotes = (await readFile(oneTimeNotesPath, 'utf8')).trim();
  if (oneTimeNotes) subject = oneTimeNotes.split(/\\r?\\n/, 1)[0].trim().replace(/[<>]/g, '');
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
  '- Source: [`' + commitSha.slice(0, 7) + '`](' + commitUrl + ').',
  '- You can view more in [the commits](' + commitsUrl + ').',
  ''
].join('\n');

function update(content) {
  const marker = '<!-- BUILD_HISTORY -->';
  if (!content.includes(marker)) throw new Error('Missing BUILD_HISTORY marker in changelog.');
  const escapedNumber = buildNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp('^## Build #' + escapedNumber + ' · v', 'm');
  let next = content;
  if (!heading.test(next)) next = next.replace(marker, marker + '\n\n' + entry.trimEnd());
  next = next
    .replace(/- \*\*App version:\*\* .*/, '- **App version:** ' + appVersion)
    .replace(/- \*\*Web Play CI build number:\*\* .*/, '- **Web Play CI build number:** ' + buildNumber)
    .replace(/- \*\*Resource bundle version:\*\* .*/, '- **Resource bundle version:** ' + resourceVersion)
    .replace(/- \*\*Build ID:\*\* .*/, '- **Build ID:** `' + buildId + '`')
    .replace(/- \*\*Source commit:\*\* .*/, '- **Source commit:** [`' + commitSha.slice(0, 7) + '`](' + commitUrl + ')')
    .replace(/- \*\*CI result:\*\* .*/, '- **CI result:** Web Play build #' + buildNumber + ' was published after validation on ' + buildDate + '.');
  return next;
}

for (const path of [rootChangelog, gameChangelog]) {
  const current = await readFile(path, 'utf8');
  await writeFile(path, update(current), 'utf8');
}
