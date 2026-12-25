export function updateChangelogContent(content, { buildNumber, appVersion, commitSha, resourceVersion, buildId, buildDate, entry }) {
  const marker = '<!-- BUILD_HISTORY -->';
  let next = content;
  if (!next.includes(marker)) {
    const historyHeading = /^## Build history\\s*$/m;
    if (historyHeading.test(next)) next = next.replace(historyHeading, (heading) => heading + '\\n\\n' + marker);
    else next = next.trimEnd() + '\\n\\n## Build history\\n\\n' + marker + '\\n';
  }
  const escapedNumber = String(buildNumber).replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
  const heading = new RegExp('^## Build #' + escapedNumber + ' · v', 'm');
  if (!heading.test(next)) next = next.replace(marker, marker + '\\n\\n' + entry.trimEnd());
  return next
    .replace(/- \\*\\*App version:\\*\\* .*/, '- **App version:** ' + appVersion)
    .replace(/- \\*\\*Web Play CI build number:\\*\\* .*/, '- **Web Play CI build number:** ' + buildNumber)
    .replace(/- \\*\\*Resource bundle version:\\*\\* .*/, '- **Resource bundle version:** ' + resourceVersion)
    .replace(/- \\*\\*Build ID:\\*\\* .*/, '- **Build ID:** `' + buildId + '`')
    .replace(/- \\*\\*Source commit:\\*\\* .*/, '- **Source commit:** [`' + commitSha.slice(0, 7) + '`](https://github.com/ne0gl1tch20/techy-clicker/commit/' + commitSha + ')')
    .replace(/- \\*\\*CI result:\\*\\* .*/, '- **CI result:** Web Play build #' + buildNumber + ' was published after validation on ' + buildDate + '.');
}