export function updateChangelogContent(content, { buildNumber, appVersion, commitSha, resourceVersion, websiteVersion, buildId, buildDate, entry }) {
  if (!/^\d+$/.test(String(buildNumber))) throw new TypeError('buildNumber must contain digits only.');
  const marker = '<!-- BUILD_HISTORY -->';
  let next = String(content).replace(/\r\n?/g, '\n');

  // Keep the first marker and remove accidental duplicates before repairing placement.
  const firstMarker = next.indexOf(marker);
  if (firstMarker >= 0) {
    next = next.slice(0, firstMarker + marker.length) + next.slice(firstMarker + marker.length).replaceAll(marker, '');
  } else {
    const historyHeading = /^## Build history[ \t]*$/m;
    if (historyHeading.test(next)) next = next.replace(historyHeading, (heading) => heading + '\n' + marker);
    else next = next.trimEnd() + '\n\n## Build history\n' + marker + '\n';
  }

  const buildHeading = new RegExp('^## Build #' + buildNumber + ' · v', 'm');
  if (!buildHeading.test(next)) next = next.replace(marker, marker + '\n\n' + entry.trim());

  const replacements = [
    [/^- \*\*App version:\*\* .*/m, '- **App version:** ' + appVersion],
    [/^- \*\*Web Play CI build number:\*\* .*/m, '- **Web Play CI build number:** ' + buildNumber],
    [/^- \*\*Resource bundle version:\*\* .*/m, '- **Resource bundle version:** ' + resourceVersion],
    [/^- \*\*Website version:\*\* .*/m, '- **Website version:** ' + websiteVersion],
    [/^- \*\*Build ID:\*\* .*/m, '- **Build ID:** ' + String.fromCharCode(96) + buildId + String.fromCharCode(96)],
    [/^- \*\*Source commit:\*\* .*/m, '- **Source commit:** [' + String.fromCharCode(96) + commitSha.slice(0, 7) + String.fromCharCode(96) + '](https://github.com/ne0gl1tch20/techy-clicker/commit/' + commitSha + ')'],
    [/^- \*\*CI result:\*\* .*/m, '- **CI result:** Web Play build #' + buildNumber + ' was published after validation on ' + buildDate + '.']
  ];
  for (const [pattern, replacement] of replacements) next = next.replace(pattern, replacement);
  return next;
}
