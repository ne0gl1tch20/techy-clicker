import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

const [main, view, packageJson, html, bootstrap] = await Promise.all([
  read('../src/main.js'),
  read('../src/ui/react/changelog-view.js'),
  read('../package.json').then(JSON.parse),
  read('../index.html'),
  read('../bootstrap/index.html')
]);

test('React is installed for UI islands without replacing the game runtime', () => {
  assert.match(packageJson.dependencies.react, /^\\^19\\./);
  assert.match(packageJson.dependencies['react-dom'], /^\\^19\\./);
  assert.match(main, /import \\{ createElement \\} from ['"]react['"]/);
  assert.match(main, /import \\{ createRoot \\} from ['"]react-dom\\/client['"]/);
  assert.match(main, /import \\{ ChangelogView \\} from ['"]\\.\\/ui\\/react\\/changelog-view\\.js['"]/);
  assert.match(main, /createRoot\\(target\\)/);
  assert.match(main, /createElement\\(ChangelogView, \\{ html: parseMarkdown\\(CHANGELOG\\) \\}\\)/);
  assert.match(view, /dangerouslySetInnerHTML: \\{ __html: html \\}/);
  assert.match(html, /id="changelog-content" class="changelog-content"/);
  assert.doesNotMatch(bootstrap, /react-dom|from ['"]react['"]/);
});

test('React migration stays outside gameplay, persistence, rendering and native systems', () => {
  assert.match(main, /import \\{ Assets \} from ['"]pixi\\.js['"]/);
  assert.match(main, /import \\{ initializeGameSession \} from ['"]\\.\\/core\\/game-session\\.js['"]/);
  assert.match(main, /import \\{ startGameLoop \} from ['"]\\.\\/core\\/game-loop\\.js['"]/);
  assert.match(main, /import \\{ db, loadSave, loadSaveSession, saveGame/);
  assert.match(main, /const BundleUpdater = registerPlugin\\('BundleUpdater'\\)/);
  assert.match(main, /bindGameplayInteractions\\(/);
  assert.match(main, /startGameLoop\\(/);
  assert.match(main, /function renderChangelog\\(\\)[\\s\\S]*?if \\(!target \\|\\| target\\.dataset\\.rendered === 'true'\\) return;[\\s\\S]*?target\\.dataset\\.rendered = 'true';/);
});
