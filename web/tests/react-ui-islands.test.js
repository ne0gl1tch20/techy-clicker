import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

const [main, changelogView, licensesView, statsView, pageRenderers, controller, packageJson, html, bootstrap, statsStyles, moreView, screenViews, objectivesRenderer, encyclopediaRenderer, interactionStyles] = await Promise.all([
  read('../src/main.js'),
  read('../src/ui/react/changelog-view.js'),
  read('../src/ui/react/source-licenses-view.js'),
  read('../src/ui/react/stats-dashboard-view.js'),
  read('../src/ui/page-renderers.js'),
  read('../src/navigation/controller.js'),
  read('../package.json').then(JSON.parse),
  read('../index.html'),
  read('../bootstrap/index.html'),
  read('../src/styles/06-content-progression.css'),
  read('../src/ui/react/more-menu-view.js'),
  read('../src/ui/react/screen-views.js'),
  read('../src/ui/objectives-renderer.js'),
  read('../src/ui/generator-encyclopedia-renderer.js'),
  read('../src/styles/02-interactions.css')
]);




test('Developer log list is React-owned while diagnostic capture remains in the developer console', async () => {
  const devConsole = await read('../src/core/developer-console.js');
  assert.ok(devConsole.includes('onLogs?.(devLogs.slice().reverse()'));
  assert.ok(main.includes('createElement(DeveloperLogsView, { entries })'));
  assert.ok(screenViews.includes('export function DeveloperLogsView'));
  assert.ok(html.includes('id="dev-logs-react-root"'));
  assert.ok(!devConsole.includes("target.innerHTML = devLogs"));
});

test('Settings category menu is React-owned while category selection and panel setup remain controller callbacks', async () => {
  const settingsInteractions = await read('../src/interactions/settings.js');
  assert.ok(settingsInteractions.includes('renderCategoryMenu({ definitions:'));
  assert.ok(settingsInteractions.includes('onSelect: id => categoryButtons.get(id)?.()'));
  assert.ok(main.includes('createElement(SettingsCategoryMenuView, model)'));
  assert.ok(main.includes('renderCategoryMenu: model =>'));
  assert.ok(screenViews.includes('export function SettingsCategoryMenuView'));
  assert.ok(screenViews.includes('settings-category-inline-icon'));
  assert.ok(screenViews.includes("h('svg', { viewBox: '0 0 24 24'"));
  assert.doesNotMatch(screenViews.slice(screenViews.indexOf('export function SettingsCategoryMenuView'), screenViews.indexOf('export function DeveloperLogsView')), /data-icon/);
  assert.ok(interactionStyles.includes('@media(max-width:480px)'));
  assert.ok(interactionStyles.includes('.team-preset-card'));
  assert.ok(interactionStyles.includes('.team-preset-actions button'));
});

test('About version metadata is rendered by React from the updater controller model', async () => {
  const manager = await read('../src/core/resource-update-manager.js');
  assert.ok(manager.includes('return { appVersion, channel: runtimeEnvironment.label +'));
  assert.ok(main.includes('createElement(AboutVersionsView, model)'));
  assert.ok(main.includes('refreshAboutVersionsData'));
  assert.ok(screenViews.includes('export function AboutVersionsView'));
  assert.ok(html.includes('id="about-versions-react-root"'));
  assert.ok(!manager.slice(manager.indexOf('async function refreshAboutVersions(){'), manager.indexOf('let apkUpdateCandidate')).includes("$('#about-"));
});

test('React is installed for UI islands without replacing the game runtime', () => {
  assert.ok(packageJson.dependencies.react.startsWith('^19.'));
  assert.ok(packageJson.dependencies['react-dom'].startsWith('^19.'));
  assert.ok(main.includes("import { createElement } from 'react';"));
  assert.ok(main.includes("import { createRoot } from 'react-dom/client';"));
  assert.ok(main.includes("import { ChangelogView } from './ui/react/changelog-view.js';"));
  assert.ok(main.includes("import { SourceLicensesView } from './ui/react/source-licenses-view.js';"));
  assert.ok(main.includes("import { StatsDashboardView } from './ui/react/stats-dashboard-view.js';"));
  assert.ok(main.includes('createRoot(target)'));
  assert.ok(main.includes('createElement(ChangelogView, { html: parseMarkdown(CHANGELOG) })'));
  assert.ok(main.includes('createElement(SourceLicensesView)'));
  assert.ok(main.includes('statsDashboardRoot ||= createRoot(target)'));
  assert.ok(main.includes('createElement(StatsDashboardView, pageRenderers.getStatsDashboardModel())'));
  assert.ok(changelogView.includes("className: 'changelog-react-view'"));
  assert.ok(changelogView.includes('dangerouslySetInnerHTML: { __html: html }'));
  assert.ok(html.includes('id="changelog-content" class="changelog-content"'));
  assert.ok(html.includes('<div id="licenses-content"></div>'));
  assert.ok(html.includes('id="stats-grid" class="stats-dashboard"'));
  assert.doesNotMatch(bootstrap, /react-dom|from ['"]react['"]/);
});

test('source licenses are React-rendered with the original entries and links', () => {
  for (const value of [
    'APP RUNTIME', 'BUILD TOOLS', 'Capacitor', 'PixiJS', 'idb', 'Vite', 'TypeScript',
    'https://github.com/ionic-team/capacitor/blob/main/LICENSE',
    'https://github.com/pixijs/pixijs/blob/dev/LICENSE',
    'https://github.com/jakearchibald/idb/blob/main/LICENSE',
    'https://github.com/vitejs/vite/blob/main/LICENSE',
    'https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt',
    'noopener noreferrer'
  ]) assert.ok(licensesView.includes(value), 'Missing source license content: ' + value);
  assert.doesNotMatch(html, /<div class="license-row">/);
  assert.ok(controller.includes("if (next === 'licenses') renderLicenses();"));
  assert.ok(main.includes("const target = $('#licenses-content')"));
  assert.ok(main.includes("target.dataset.rendered === 'true'"));
});

test('statistics dashboard is a display-only React island with controller-owned values', () => {
  for (const value of ['stats-dashboard-react-view', 'stats-museum-intro', 'stats-museum-summary', 'stats-memory-gallery', 'stats-memory-exhibit', 'stats-group', 'stats-grid-inner', 'stat-card', 'team-footnote']) {
    assert.ok(statsView.includes(value), 'Missing statistics presentation class: ' + value);
  }
  for (const value of ['OVERVIEW', 'PRODUCTION', 'CLICKING', 'UPGRADES & TEAM', 'WISHES', 'PLAYER HISTORY', 'MILESTONES', 'No lifetime Gem total is recorded for this save.']) {
    assert.ok(pageRenderers.includes(value), 'Missing statistics data: ' + value);
  }
  assert.ok(pageRenderers.includes('getStatsDashboardModel'));
  assert.ok(pageRenderers.includes('earnedMemories'));
  assert.ok(pageRenderers.includes('achievement.test(state)'));
  assert.ok(pageRenderers.includes('summary: ['));
  assert.ok(statsView.includes('memories.map'));
  assert.ok(statsView.includes('summary.map'));
  assert.ok(pageRenderers.includes('groups: ['));
  const statsModelBuilder = pageRenderers.slice(pageRenderers.indexOf('const getStatsDashboardModel'), pageRenderers.indexOf('return { renderAchievements'));
  assert.doesNotMatch(statsModelBuilder, /innerHTML|outerHTML/);
  assert.ok(main.includes("const target = $('#stats-grid')"));
  assert.ok(main.includes('statsDashboardRoot.render(createElement(StatsDashboardView, pageRenderers.getStatsDashboardModel()))'));
  assert.ok(statsView.includes("className: 'stats-dashboard stats-dashboard-react-view'"));
  assert.ok(statsStyles.includes('.stats-dashboard{display:grid;gap:18px}'));
  assert.ok(statsView.includes("'aria-label': translate('Statistics overview')"));
  assert.ok(!statsView.includes('getState'));
  assert.ok(!statsView.includes('localStorage'));
});

test('React migration stays outside gameplay, persistence, rendering and native systems', () => {
  assert.ok(main.includes("import { Assets } from 'pixi.js';"));
  assert.ok(main.includes("import { initializeGameSession } from './core/game-session.js';"));
  assert.ok(main.includes("import { startGameLoop } from './core/game-loop.js';"));
  assert.ok(main.includes("import { db, loadSave, loadSaveSession, saveGame"));
  assert.ok(main.includes("const BundleUpdater = registerPlugin('BundleUpdater')"));
  assert.ok(main.includes('bindGameplayInteractions({'));
  assert.ok(main.includes('startGameLoop({'));
  const changelogRenderer = main.slice(main.indexOf('function renderChangelog()'), main.indexOf('function renderLicenses()'));
  assert.ok(changelogRenderer.includes("$('#changelog-content')"));
  assert.ok(changelogRenderer.includes("target.dataset.rendered === 'true'"));
  assert.ok(changelogRenderer.includes("target.dataset.rendered = 'true'"));
});


test('More menu React migration preserves all destinations and existing layout controls', () => {
  for (const page of ['profile','objectives','generator-encyclopedia','save-rank','worlds','stats','achievements','minigames','changelog','weather','events','notifications','settings']) {
    assert.ok(moreView.includes("'" + page + "'"), 'Missing More destination: ' + page);
  }
  assert.ok(html.includes('id="more-menu-react-root"'));
  assert.ok(moreView.includes("'open-weather'"));
  assert.ok(html.includes('class="weather-screen hidden"'));
  assert.ok(html.includes('id="weather-dashboard-root"'));
  assert.ok(main.includes('createWeatherRenderer'));
  assert.ok(main.includes('weatherSystem.getWeather'));
  assert.ok(main.includes("renderWeather: () => weatherRenderer.render()"));
  assert.ok(controller.includes('.weather-screen'));
  assert.ok(controller.includes("'weather'].includes(next)"), 'Weather should keep the More navigation item active');
  assert.match(html, /data-page="wishes"/, 'Wishes must remain available in the main navigation');
  assert.ok(main.includes('createElement(MoreMenuView'));
  assert.ok(main.includes("onProfile: () => { renderProfileEditor(); setPage('profile'); }"));
  assert.ok(main.includes("onEvents: () => setPage('events')"));
  assert.ok(html.includes('data-more-layout="list"'));
  assert.ok(html.includes('data-more-layout="grid"'));
});

test('Achievements React island renders a controller-provided snapshot and keeps claims external', () => {
  assert.ok(main.includes('pageRenderers.getAchievementsViewModel()'));
  assert.ok(main.includes('createElement(AchievementsView, { ...model, t })'));
  assert.ok(pageRenderers.includes('getAchievementsViewModel'));
  assert.ok(main.includes('renderAchievements, syncContextualNotifications'));
  assert.ok(screenViews.includes('data-claim-achievement'));
  assert.ok(screenViews.includes('achievement-progress-track'));
});

test('Objectives React island preserves core claim and progression ownership', async () => {
  const gameplay = await read('../src/interactions/gameplay.js');
  assert.ok(main.includes('objectivesRenderer.refreshIndicator()'));
  assert.ok(main.includes('createElement(ObjectivesView, { summary, format })'));
  assert.ok(objectivesRenderer.includes('getObjectivesViewModel'));
  assert.ok(main.includes('claimObjectiveReward(state, period, id)'));
  assert.ok(main.includes('claimObjectiveLevelReward(state, level)'));
  assert.ok(screenViews.includes('data-objective-claim-all'));
  assert.ok(screenViews.includes("translate('CLAIM ALL')"));
  assert.ok(main.includes('function claimAllObjectives('));
  assert.ok(main.includes('claimAllObjectives, buyObjectivePass'));
  assert.ok(gameplay.includes("claimAllObjectives(objectiveClaimAll.getBoundingClientRect())"));
  assert.ok(screenViews.includes('data-objective-claim'));
  assert.ok(screenViews.includes('data-objective-level-claim'));
  assert.ok(screenViews.includes('objective-roadmap-head-free'));
  assert.ok(screenViews.includes('objective-roadmap-head-paid'));
  assert.ok(screenViews.includes('v.roadmapLevels'));
  assert.ok(screenViews.includes('data-objective-paid-level-claim'));
  assert.ok(screenViews.includes('data-objective-pass-buy'));
  assert.ok(main.includes('claimObjectivePaidLevelReward(state, level)'));
  assert.ok(main.includes('purchaseObjectivePass(state)'));
  assert.ok(main.includes('claimObjectivePaidLevel, claimAllObjectives, buyObjectivePass'));
  assert.ok(objectivesRenderer.includes('getObjectivesSummary'));
});

test('Generator Encyclopedia React island keeps search and economy calculations external', () => {
  assert.ok(main.includes('generatorEncyclopediaRenderer.getGeneratorEncyclopediaModel()'));
  assert.ok(main.includes('createElement(GeneratorEncyclopediaView'));
  assert.ok(encyclopediaRenderer.includes('getGeneratorEncyclopediaModel'));
  assert.ok(encyclopediaRenderer.includes("search.addEventListener('input'"));
  assert.ok(main.includes('onSearch: () => renderGeneratorEncyclopedia()'));
  assert.ok(encyclopediaRenderer.includes('generatorCost(index,owned,state)'));
  assert.ok(encyclopediaRenderer.includes('economicStage: t(economic.stage.name)'));
  assert.ok(encyclopediaRenderer.includes('saveRankIncome: rankIncome.toFixed(2)'));
  assert.ok(encyclopediaRenderer.includes("Factors: Economy {stage} ×{economicScale}"));
  assert.ok(screenViews.includes('encyclopedia-generator-card'));
  assert.ok(screenViews.includes('card.iconMarkup'));
});

test('Save Rank roadmap is a React-owned display-only subtree with controller-driven detail actions', async () => {
  const controller = await read('../src/ui/save-rank-controller.js');
  assert.ok(controller.includes('buildSaveRankRoadmapModel'));
  assert.ok(controller.includes('onRoadmap(roadmapModel)'));
  assert.ok(controller.includes('bindRoadmap()'));
  assert.ok(screenViews.includes('SaveRankRoadmapView'));
  assert.ok(main.includes('createElement(SaveRankRoadmapView, { nodes })'));
  assert.ok(main.includes('saveRankRoadmapRoot ||= createRoot(target)'));
  assert.ok(screenViews.includes('SaveRankProgressView'));
  assert.ok(screenViews.includes('SaveRankDetailView'));
  assert.ok(main.includes('createElement(SaveRankProgressView, { model })'));
  assert.ok(main.includes('createElement(SaveRankDetailView, { model, onClose:'));

});

test('World map nodes are React-owned while map camera, travel and selection controller remain external', async () => {
  const worldController = await read('../src/ui/world-map-controller.js');
  assert.ok(worldController.includes('onNodes?.(buildNodeModel())'));
  assert.ok(worldController.includes('world-map-nodes'));
  assert.ok(worldController.includes('onTravel?.(world.id)'));
  assert.ok(screenViews.includes('WorldMapNodesView'));
  assert.ok(main.includes('createElement(WorldMapNodesView, { nodes })'));
  assert.ok(main.includes('onTravel: worldId => teleportToWorld(worldId)'));
  const designSystem = await read('../src/styles/16-design-system.css');
  assert.match(designSystem, /\.world-map-node\s*\{[^}]*animation:\s*none\s*!important/s);
  assert.match(designSystem, /\.world-map-node\.is-selected\s*\{[^}]*filter:\s*brightness\(1\.1\)/s);
  const worldStyles = await read('../src/styles/13-world-map-travel.css');
  assert.match(worldStyles, /\.world-map-node\.is-selected \.world-map-planet-art/);
  assert.match(worldStyles, /\.world-map-node:focus-visible \.world-map-planet-art/);
  assert.match(designSystem, /\.world-map-node\s*\{[^}]*transition:\s*none\s*!important/s);
});

test('Events and Event Archive are React-owned and keep event acknowledgement and claims in the event controller', async () => {
  const eventRenderer = await read('../src/ui/event-renderer.js');
  assert.ok(eventRenderer.includes('markEventContentRead'));
  assert.ok(eventRenderer.includes('onEvents?.({'));
  assert.ok(eventRenderer.includes('enabled: view.enabled'));
  assert.ok(eventRenderer.includes('onArchive?.'));
  assert.ok(screenViews.includes('EventsView'));
  assert.ok(screenViews.includes('EventArchiveView'));
  assert.ok(screenViews.includes('data-claim-beta'));
  assert.ok(main.includes('createElement(EventsView, { model, t })'));
  assert.ok(main.includes('createElement(EventArchiveView, { items, t })'));
});

test('Mailbox is React-owned while notification rewards and read state remain in gameplay handlers', async () => {
  const notificationRenderer = await read('../src/ui/notification-renderer.js');
  assert.ok(notificationRenderer.includes('onModel?.'));
  assert.ok(notificationRenderer.includes('getNotifications(getState())'));
  assert.ok(screenViews.includes('NotificationCenterView'));
  assert.ok(screenViews.includes('data-mail-claim'));
  assert.ok(screenViews.includes('data-notification-read'));
  assert.ok(main.includes('createElement(NotificationCenterView, { model, t })'));
  const gameplay = await read('../src/interactions/gameplay.js');
  assert.ok(gameplay.includes('claimNotificationRewards(getState(), mailClaim.dataset.mailClaim)'));
});

test('Profile form and preview are React-owned while image processing and profile persistence remain in the profile controller', async () => {
  const profileController = await read('../src/interactions/profile.js');
  assert.ok(profileController.includes('onModel?.({ profile: { ...profile }, picture: picture ||'));
  assert.ok(profileController.includes('compressProfileImage(file'));
  assert.ok(profileController.includes('updateLauncherProfile'));
  assert.ok(screenViews.includes('ProfileEditorView'));
  for (const id of ['profile-edit-form','profile-display-name','profile-bio','profile-picture-input','profile-avatar-choices','profile-account-id-copy']) assert.ok(screenViews.includes(id));
  assert.ok(main.includes('createElement(ProfileEditorView'));
  assert.ok(main.includes('profileInteractions.saveProfile(values)'));
  assert.ok(main.includes('profileInteractions.setProfilePicture(file, values)'));
});

test('Save Slots cards are React-owned while IndexedDB slot and backup actions remain in the existing manager', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.ok(manager.includes('onSaveSlotsCallback({ slots:model'));
  assert.ok(manager.includes('listSaveBackups(slot.id)'));
  assert.ok(manager.includes('await restoreSaveBackup(slotId, backupId)'));
  assert.ok(manager.includes('await createSaveBackup(id, \'manual\')'));
  assert.ok(screenViews.includes('SaveSlotsView'));
  for (const action of ['data-slot-switch','data-slot-rename','data-slot-duplicate','data-slot-backup-create','data-backup-restore','data-backup-export','data-backup-delete']) assert.ok(screenViews.includes(action));
  assert.ok(main.includes('createElement(SaveSlotsView, model)'));
  assert.ok(main.includes('onSaveSlots: model =>'));
});

test('Music Studio track library and player controls are React-owned while playback and file handling stay external', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.ok(manager.includes('onMusicTracksCallback?.({'));
  assert.ok(manager.includes('audio.addEventListener(\'ended\',nextTrack)'));
  assert.ok(manager.includes('SharedAudio.requestAudioFocus()'));
  assert.ok(manager.includes('saveMusicTrack(track)'));
  assert.ok(screenViews.includes('MusicTrackListView'));
  assert.ok(screenViews.includes('MusicControlsView'));
  assert.ok(main.includes('createElement(MusicTrackListView, model)'));
  assert.ok(main.includes('createElement(MusicControlsView, model)'));
  assert.ok(main.includes('onMusicTracks: model =>'));
  assert.ok(html.includes('id="music-controls-react-root"'));
  assert.doesNotMatch(bootstrap, /react-dom|from ['"]react['"]/);
});


test('Team, Wishes, Shop and Home generator card subtrees are React-owned', async () => {
  const team = await read('../src/ui/team-renderer.js');
  const shop = await read('../src/ui/shop-renderers.js');
  assert.ok(screenViews.includes('export function ReactMarkupFragment'));
  assert.ok(main.includes('const reactMarkupRoots = new Map()'));
  assert.ok(main.includes('createElement(ReactMarkupFragment, { html })'));
  for (const value of ['writeMarkup(roster','writeMarkup(chill','writeMarkup(candidates','writeMarkup(presetHost']) assert.ok(team.includes(value));
  assert.ok(pageRenderers.includes('writeMarkup(list'));
  assert.ok(pageRenderers.includes('writeMarkup(results'));
  assert.ok(shop.includes('writeMarkup(target'));
  const coreUpgradeRendererStart = shop.indexOf('const renderCoreUpgrades = () => {');
  const coreUpgradeRendererEnd = shop.indexOf('return { renderGenerators', coreUpgradeRendererStart);
  const coreUpgradeRenderer = shop.slice(coreUpgradeRendererStart, coreUpgradeRendererEnd);
  assert.ok(coreUpgradeRendererStart >= 0, 'core upgrade renderer should exist');
  assert.ok(coreUpgradeRenderer.includes("$('#core-upgrades')"), 'core upgrades should target their dedicated mount');
  assert.ok(coreUpgradeRenderer.includes('writeMarkup(target'), 'core upgrade markup should be rendered through the React markup adapter');
});


test('React markup adapter preserves delegated data and accessibility attributes while filtering unsafe markup', () => {
  const adapter = screenViews.slice(screenViews.indexOf('export function ReactMarkupFragment'));
  assert.ok(adapter.includes("raw.startsWith('aria-') || raw.startsWith('data-')"));
  assert.ok(adapter.includes("lower.startsWith('on')"));
  assert.ok(adapter.includes("javascript:"));
  assert.ok(adapter.includes('h(Fragment, null'));
});


test('About, Settings and Developer static presentation groups mount as independent React roots', () => {
  assert.ok(main.includes("mountStaticReactGroups('.about-screen > .settings-group')"));
  assert.ok(main.includes("mountStaticReactGroups('.settings-screen > .settings-group')"));
  assert.ok(main.includes("mountStaticReactGroups('.developer-screen > .developer-menu', '#dev-logs-react-root')"));
  assert.ok(main.includes('const staticReactRoots = new WeakMap()'));
  assert.ok(main.includes('root.render(createElement(ReactMarkupFragment, { html: target.innerHTML }))'));
});


test('Resource updater progress dialog is a React-owned view driven by the updater controller model', async () => {
  const manager = await read('../src/core/resource-update-manager.js');
  assert.ok(manager.includes('onResourceDialog?.({ ...resourceDialogModel })'));
  assert.ok(manager.includes('publishResourceDialog({ phase, percent: known'));
  assert.ok(manager.includes('onDownload: accept, onLater: decline'));
  assert.ok(screenViews.includes('export function ResourceUpdateDialogView'));
  assert.ok(main.includes('createElement(ResourceUpdateDialogView'));
  assert.ok(html.includes('id="resource-update-react-root"'));
  assert.doesNotMatch(html, /id="resource-update-dialog"/);
});


test('About APK update status and download progress are driven by a React view model', async () => {
  const manager = await read('../src/core/resource-update-manager.js');
  assert.ok(manager.includes('publishApkUpdate({ status:'));
  assert.ok(manager.includes('onApkUpdateModel?.({ ...apkUpdateModel })'));
  assert.ok(screenViews.includes('export function AboutAppUpdateView'));
  assert.ok(main.includes('createElement(AboutAppUpdateView'));
  assert.ok(html.includes('id="about-app-update-react-root"'));
  assert.doesNotMatch(html, /id="apk-update-status"/);
});


test('React About and Developer groups mount before shell event binding', () => {
  const boot = main.slice(main.indexOf('renderMoreMenu();'), main.indexOf('bindShellInteractions({'));
  assert.ok(boot.includes("mountStaticReactGroups('.about-screen > .settings-group')"));
  assert.ok(boot.includes("mountStaticReactGroups('.developer-screen > .developer-menu', '#dev-logs-react-root')"));
  const shell = main.includes('onCheck: () => checkApkUpdate()');
  assert.ok(shell);
});


test('About screen refreshes are race-safe and native metadata lookups cannot stall the screen', async () => {
  const manager = await read('../src/core/resource-update-manager.js');
  const refresh = main.slice(main.indexOf('async function refreshAboutVersions()'), main.indexOf('function renderChangelog()'));
  assert.match(main, /let aboutVersionsRequest = 0/);
  assert.match(refresh, /const request = \+\+aboutVersionsRequest/);
  assert.match(refresh, /request !== aboutVersionsRequest/);
  assert.doesNotMatch(refresh, /mountStaticReactGroups\('\.about-screen/);
  assert.match(manager, /resolveNativeAboutValue\(request, timeoutMs = 1800\)/);
  assert.match(manager, /Promise\.all\(\[/);
  assert.match(manager, /resourceVersion = status[\s\S]*?'Unavailable'/);
});

test('static React settings islands restore SVG icons after replacing their source markup', () => {
  assert.ok(main.includes('mountIcons(target);'));
});


test('live generator money refresh updates mounted card labels without rebuilding React card trees', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  const renderer = await read('../src/ui/game-renderer.js');
  const main = await read('../src/main.js');
  const updateStart = shop.indexOf('const updateGeneratorMoney = (force = false) => {');
  const updateEnd = shop.indexOf('const renderGemShop = () => {', updateStart);
  const updater = shop.slice(updateStart, updateEnd);
  assert.ok(updateStart >= 0);
  assert.ok(updater.includes("target.querySelectorAll('[data-buy]')"));
  assert.ok(updater.includes("target.querySelectorAll('[data-generator-upgrade]')"));
  assert.ok(updater.includes("price.textContent"));
  assert.ok(updater.includes("button.disabled = count < 1"));
  assert.ok(updater.includes("getGeneratorPurchasePreview?.(state, index, previewQuantity, { previewUnaffordable: true })"));
  assert.ok(updater.includes("formatRate(purchasePreview.projectedRateScaled, true)"));
  assert.ok(updater.includes("impact.querySelector('small')"));
  assert.doesNotMatch(updater, /writeMarkup|innerHTML|animate|requestAnimationFrame/);
  assert.ok(renderer.includes('updateGeneratorMoney?.(forceShopRefresh);'));
  assert.ok(main.includes('shopRenderers.updateGeneratorMoney(force)'));
});

test('world map previews both Prestige and Save Rank requirements for locked worlds', async () => {
  const worldController = await read('../src/ui/world-map-controller.js');
  const worlds = await read('../src/core/worlds.js');
  const renderer = await read('../src/ui/world-renderer.js');
  assert.ok(worldController.includes("translate('Requires {count} Prestige in {world}'"));
  assert.ok(worldController.includes("translate('Save Rank {rank}'"));
  assert.ok(worldController.includes("translate('Reach the requirement to travel')"));
  assert.ok(worlds.includes("requiredSaveRank: 10"));
  assert.ok(worlds.includes("requiredSaveRank: 20"));
  assert.ok(renderer.includes('activeWorld.currencyIcon'));
});


test('Home quick bar and Cards daily goals are React-powered compact components', async () => {
  const views = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(views, /export function HomeQuickBarView/);
  assert.match(views, /export function WishCardGoalsView/);
  assert.match(html, /id="home-quick-bar-react-root"/);
  assert.match(html, /id="wish-card-goals-react-root"/);
  assert.doesNotMatch(html, /class="quick-stats"/);
  assert.match(main, /claimWishCardGoalReward/);
});

test('Home quick bar routes objective hints by context and uses a circular animated production shortcut', async () => {
  assert.match(screenViews, /onObjectiveHint/);
  assert.match(screenViews, /home-compact-dollar-progress/);
  assert.match(main, /setPage\('wishes'\);requestAnimationFrame\(\(\)=>\$\('#cards-tab'\)\?\.click\(\)\)/);
  assert.match(main, /else setPage\('objectives'\)/);
  assert.match(html, /id="home-quick-bar-react-root"/);
  assert.doesNotMatch(html, /wallet-production-link/);
  assert.match(screenViews, /onOpenUpgrades/);
  assert.match(screenViews, /onOpenProduction/);
  assert.ok(screenViews.includes("className:'home-compact-dollar'"));
  assert.ok(screenViews.includes('onClick:onOpenProduction'));
  assert.ok(screenViews.includes("className:'home-compact-dollar-symbol'"));
  assert.ok(screenViews.includes('String.fromCharCode(36)'));
  assert.match(main, /onOpenProduction:\(\)=>setPage\('production'\)/);
});


test('Shared page headings place back navigation above the kicker in React and legacy screens', async () => {
  const styles = await read('../src/styles/16-design-system.css');
  const html = await read('../index.html');
  const views = await read('../src/ui/react/screen-views.js');
  assert.match(styles, /\.page-heading\s*>\s*\.text-button\s*\{[^}]*display:\s*block;[^}]*width:\s*fit-content;[^}]*margin:\s*0 0 8px;/s);
  assert.match(html, /<section class="developer-screen[\s\S]*?<div class="page-heading"><button class="text-button"[^>]*>‹ BACK TO SETTINGS<\/button><span class="kicker">INTERNAL TOOLS<\/span>/);
  assert.match(views, /h\('div', \{ className: 'page-heading' \},\s*h\('button', \{ className: 'text-button'/);
});


test('Dev Menu UI Test Lab provides interactive previews and stays isolated from player data', async () => {
  assert.ok(main.includes("DevUITestLabView") && main.includes("from './ui/react/screen-views.js';"));
  assert.ok(main.includes("createRoot($('#dev-ui-test-lab-root'))"));
  assert.ok(html.includes('id="dev-ui-test-lab-root"'));
  assert.ok(screenViews.includes('export function DevUITestLabView'));
  for (const feature of ['Buttons','Cards','Controls','States','RUN UI CHECKS','RESET LAB','DEMO DATA ONLY','phone','tablet','desktop','light','dark']) {
    assert.ok(screenViews.includes(feature), 'Missing UI Test Lab feature: ' + feature);
  }
  const lab = screenViews.slice(screenViews.indexOf('export function DevUITestLabView'));
  assert.doesNotMatch(lab, /loadSave|saveGame|setState\(await|Gems|Tech Points|claimReward|purchaseUpgrade/);
  assert.ok(lab.includes('useState'));
  assert.ok(lab.includes('No currency, purchases, progression or player save is read or changed.'));
});

test('Teams navigation icon resolves to a dedicated group-of-people glyph', async () => {
  const icons = await read('../src/ui/icons.js');
  const html = await read('../index.html');
  assert.match(icons, /\busers\s*:/);
  assert.match(html, /id="nav-team"[^>]*>[\s\S]*?<span data-icon="users"><\/span>[\s\S]*?<small>Teams<\/small>/);
  assert.match(icons, /users:'<circle cx="9" cy="8" r="3"\/>/);
});


test('Teams list mode overrides the hiring-board two-column grid rule', async () => {
  const styles = await readFile(new URL('../src/styles/07-arcade-social.css', import.meta.url), 'utf8');
  const gameplay = await readFile(new URL('../src/styles/05-home-gameplay.css', import.meta.url), 'utf8');
  assert.match(styles, /\.team-grid:not\(\.team-list\):has\(\.team-slot-card\),\.team-grid:not\(\.team-list\):has\(\.team-empty-slot\)\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /\.team-grid\.team-list:has\(\.team-slot-card\),\.team-grid\.team-list:has\(\.team-empty-slot\)\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(gameplay, /\.team-list > \.team-card\{grid-template-columns:minmax\(0,1fr\) minmax\(112px,150px\)/);
});


test('runtime detection separates Android, Windows and Chrome development/release channels', async () => {
  const runtime = await read('../src/core/runtime-environment.js');
  assert.match(runtime, /nativeAppInfo\?\.channel === 'debug'/);
  assert.match(runtime, /\['release', 'stable'\]\.includes\(nativeAppInfo\?\.channel\)/);
  assert.match(runtime, /Boolean\(window\?\.__TAURI_INTERNALS__\)/);
  assert.match(runtime, /development \? 'development' : 'release'/);
  assert.match(runtime, /'android-debug': 'DEBUG APK \+ RESOURCE BUNDLES'/);
  assert.match(runtime, /'windows-release': 'WINDOWS INSTALLER'/);
  assert.match(runtime, /'chrome-development': 'VITE DEVELOPMENT SERVER'/);
  assert.match(runtime, /'chrome-release': 'WEB HOST'/);
});

test('app updater is available in Android Debug and Windows Debug About environments', async () => {
  const manager = await read('../src/core/resource-update-manager.js');
  const views = await read('../src/ui/react/screen-views.js');
  assert.match(manager, /runtimeEnvironment\.id !== 'android-debug'/);
  assert.match(manager, /\['android-debug', 'windows-debug'\]\.includes\(runtimeEnvironment\.id\)/);
  assert.match(manager, /check_windows_app_update/);
  assert.match(manager, /download_and_install_windows_app_update/);
  assert.match(views, /if \(!model\.available\) return null;/);
});


test('runtime detector returns the correct six environment identities and update routes', async () => {
  const { detectRuntimeEnvironment } = await import('../src/core/runtime-environment.js');
  const cases = [
    [detectRuntimeEnvironment({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' }, window: {}, nativeAppInfo: { channel: 'debug' } }), 'android-debug', 'DEBUG APK + RESOURCE BUNDLES'],
    [detectRuntimeEnvironment({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' }, window: {}, nativeAppInfo: { channel: 'stable' } }), 'android-release', 'RESOURCE BUNDLES'],
    [detectRuntimeEnvironment({ window: { __TAURI_INTERNALS__: {} }, development: true }), 'windows-debug', 'LOCAL TAURI DEVELOPMENT'],
    [detectRuntimeEnvironment({ window: { __TAURI_INTERNALS__: {} }, development: false }), 'windows-release', 'WINDOWS INSTALLER'],
    [detectRuntimeEnvironment({ window: {}, development: true }), 'chrome-development', 'VITE DEVELOPMENT SERVER'],
    [detectRuntimeEnvironment({ window: {}, development: false }), 'chrome-release', 'WEB HOST']
  ];
  for (const [environment, id, route] of cases) {
    assert.equal(environment.id, id);
    assert.equal(environment.route, route);
  }
});
