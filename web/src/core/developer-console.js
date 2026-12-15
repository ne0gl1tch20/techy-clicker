import { createDevFileExplorer, createDevFileSystem } from './dev-file-explorer.js';

// Runtime diagnostics, developer log rendering and private app-storage explorer.
export function createDeveloperConsole({
  $, document, window, db, loadSettings, saveSettings, listSaveSlots,
  exportSaveSlot, importSaveSlot, listSaveBackups, getLauncherProfile,
  updateLauncherProfile, getLauncherProfilePicture, loadSave,
  getState, setState, getSettings, setSettings, setLanguage, render, renderLive
}) {
  const devLogs = [];

function installDeveloperLogging() {
  const push = (level, message) => {
    const entry = { time: new Date().toLocaleTimeString(), level, message: String(message).slice(0, 600) };
    devLogs.push(entry);
    if (devLogs.length > 150) devLogs.shift();
    if (!$('#developer-screen')?.classList.contains('hidden')) renderDeveloperLogs();
  };
  for (const level of ['log', 'info', 'warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { push(level === 'log' ? 'info' : level, args.map(value => value instanceof Error ? value.stack || value.message : typeof value === 'string' ? value : (() => { try { return JSON.stringify(value); } catch { return String(value); } })()).join(' ')); original(...args); };
  }
  window.addEventListener('error', event => push('error', event.message + (event.filename ? ' · ' + event.filename.split('/').pop() + ':' + event.lineno : '')));
  window.addEventListener('unhandledrejection', event => push('error', 'Unhandled promise: ' + (event.reason?.stack || event.reason?.message || String(event.reason))));
  push('info', 'Developer diagnostics started');
}

function openDevFileExplorer() {
  const fileSystem = createDevFileSystem({
    db, loadSettings, saveSettings, listSaveSlots, exportSaveSlot, importSaveSlot, listSaveBackups,
    getLauncherProfile, updateLauncherProfile, getLauncherProfilePicture,
    getLogs: () => devLogs,
    onSaveChanged: async () => {
      setState(await loadSave());
      render();
      renderLive();
    },
    onSettingsChanged: async () => {
      setSettings(await loadSettings());
      setLanguage(getSettings().language || 'auto');
      document.documentElement.classList.toggle('amoled-mode', !!getSettings().amoled);
      document.documentElement.classList.toggle('reduced-motion', !!getSettings().reducedMotion);
      renderLive();
    }
  });
  const explorer = createDevFileExplorer({ document, fileSystem });
  document.body.append(explorer);
}

function renderDeveloperLogs() {
  const target = $('#dev-log-list');
  if (!target) return;
  const count = $('#dev-log-count');
  if (count) count.textContent = devLogs.length ? '· ' + devLogs.length : '· 0';
  target.innerHTML = devLogs.length ? devLogs.slice().reverse().map(entry =>
    '<div class="dev-log-entry ' + entry.level + '"><span>' + entry.time + ' · ' + entry.level.toUpperCase() + '</span><code></code></div>'
  ).join('') : '<p class="dev-empty">No runtime logs captured.</p>';
  const rows = target.querySelectorAll('.dev-log-entry code');
  devLogs.slice().reverse().forEach((entry, index) => { if (rows[index]) rows[index].textContent = entry.message; });
}

function setDeveloperValue(id, value) {
  const node = $('#'+id);
  if (node) node.textContent = String(value ?? 'Unavailable');
}

  return { devLogs, installDeveloperLogging, openDevFileExplorer, renderDeveloperLogs, setDeveloperValue };
}
