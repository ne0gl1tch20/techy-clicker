const FOLDERS = ['Preferences', 'Profiles', 'Saves', 'Backups', 'App Data', 'Diagnostics'];

function pretty(value) { return JSON.stringify(value, null, 2); }
function parseSafeJson(source) {
  const value = JSON.parse(source);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('This file must contain a JSON object.');
  const blocked = new Set(['__proto__', 'prototype', 'constructor']);
  const inspect = item => {
    if (!item || typeof item !== 'object') return;
    for (const key of Object.keys(item)) { if (blocked.has(key)) throw new Error('Unsafe property name: ' + key); inspect(item[key]); }
  };
  inspect(value);
  return value;
}
function byteLength(value) { return new TextEncoder().encode(String(value)).length; }

export function createDevFileSystem({
  db, loadSettings, saveSettings, listSaveSlots, exportSaveSlot, importSaveSlot,
  listSaveBackups, getLauncherProfile, updateLauncherProfile, getLauncherProfilePicture,
  getLogs = () => [], onSaveChanged = async () => {}, onSettingsChanged = async () => {}
}) {
  async function list(folder) {
    if (!FOLDERS.includes(folder)) throw new Error('Unknown folder.');
    if (folder === 'Preferences') {
      const value = pretty(await loadSettings());
      return [{ path: 'Preferences/settings.json', name: 'settings.json', kind: 'json', editable: true, size: byteLength(value) }];
    }
    if (folder === 'Profiles') {
      const profile = getLauncherProfile();
      const entries = [];
      if (profile) {
        const json = pretty({ ...profile, profilePicture: profile.profilePicture ? '[stored separately]' : null });
        entries.push({ path: 'Profiles/player-profile.json', name: 'player-profile.json', kind: 'json', editable: true, size: byteLength(json) });
      }
      const picture = await getLauncherProfilePicture();
      if (picture) {
        const mime = picture.match(/^data:(image\/(?:png|jpeg|webp));base64,/)?.[1] || 'image/png';
        const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
        entries.push({ path: 'Profiles/profile-picture.' + ext, name: 'profile-picture.' + ext, kind: 'image', editable: true, size: Math.round(picture.length * 0.75) });
      }
      return entries;
    }
    if (folder === 'Saves') {
      const slots = await listSaveSlots({ createDefault: false });
      return slots.map(slot => ({ path: 'Saves/' + slot.id + '.json', name: slot.id + '.json', kind: 'json', editable: true, size: null, meta: (slot.active ? 'ACTIVE · ' : '') + slot.name }));
    }
    if (folder === 'Backups') {
      const backups = await listSaveBackups();
      return backups.map(item => ({ path: 'Backups/backup-' + item.id + '.json', name: 'backup-' + item.id + '.json', kind: 'json', editable: false, size: byteLength(pretty(item)), meta: (item.slotId || 'unknown slot') + ' · ' + (item.reason || 'backup') }));
    }
    if (folder === 'App Data') {
      const database = await db();
      const stores = [];
      for (const store of [...database.objectStoreNames]) {
        try { stores.push({ name: store, records: await database.count(store) }); }
        catch { stores.push({ name: store, records: 'unavailable' }); }
      }
      const value = pretty({ database: 'techy-clicker-local', version: database.version, stores });
      return [
        { path: 'App Data/storage-index.json', name: 'storage-index.json', kind: 'json', editable: false, size: byteLength(value), meta: 'READ ONLY · IndexedDB overview' },
        { path: 'App Data/app-meta.json', name: 'app-meta.json', kind: 'json', editable: false, size: null, meta: 'READ ONLY · internal metadata' }
      ];
    }
    if (folder === 'Diagnostics') {
      const value = pretty(getLogs());
      return [{ path: 'Diagnostics/runtime-logs.json', name: 'runtime-logs.json', kind: 'json', editable: false, size: byteLength(value), meta: 'READ ONLY · current session' }];
    }
    return [];
  }

  async function read(path) {
    if (path === 'Preferences/settings.json') return pretty(await loadSettings());
    if (path === 'Profiles/player-profile.json') {
      const profile = getLauncherProfile();
      if (!profile) throw new Error('No player profile exists yet.');
      return pretty({ ...profile, profilePicture: profile.profilePicture ? '[stored separately]' : null });
    }
    if (path.startsWith('Profiles/profile-picture.')) {
      const picture = await getLauncherProfilePicture();
      if (!picture) throw new Error('No profile picture is stored.');
      return picture;
    }
    const saveMatch = path.match(/^Saves\/(slot-[a-zA-Z0-9-]+)\.json$/);
    if (saveMatch) return exportSaveSlot(saveMatch[1]);
    const backupMatch = path.match(/^Backups\/backup-(\d+)\.json$/);
    if (backupMatch) {
      const backups = await listSaveBackups();
      const backup = backups.find(item => String(item.id) === backupMatch[1]);
      if (!backup) throw new Error('Backup not found.');
      return pretty(backup);
    }
    if (path === 'App Data/storage-index.json') {
      const database = await db();
      const stores = [];
      for (const store of [...database.objectStoreNames]) stores.push({ name: store, records: await database.count(store) });
      return pretty({ database: 'techy-clicker-local', version: database.version, stores });
    }
    if (path === 'App Data/app-meta.json') {
      const database = await db();
      const keys = await database.getAllKeys('appMeta');
      const values = {};
      for (const key of keys) values[String(key)] = await database.get('appMeta', key);
      return pretty(values);
    }
    if (path === 'Diagnostics/runtime-logs.json') return pretty(getLogs());
    throw new Error('This file is not available.');
  }

  async function write(path, source) {
    if (path === 'Preferences/settings.json') {
      const next = parseSafeJson(source);
      const current = await loadSettings();
      for (const [key, value] of Object.entries(next)) {
        if (!(key in current)) throw new Error('Unknown preference: ' + key);
        const original = current[key];
        if (original !== null && value !== null && typeof original !== typeof value) throw new Error(key + ' must remain a ' + typeof original + '.');
      }
      await saveSettings({ ...current, ...next });
      await onSettingsChanged();
      return;
    }
    if (path === 'Profiles/player-profile.json') {
      const next = parseSafeJson(source);
      const current = getLauncherProfile();
      if (!current) throw new Error('No player profile exists yet.');
      if (next.accountId !== current.accountId || next.setupComplete !== current.setupComplete) throw new Error('Account identity and setup state are protected.');
      const allowed = ['displayName', 'bio', 'avatar', 'banner'];
      const changes = {};
      for (const key of allowed) {
        if (!(key in next)) continue;
        if (typeof next[key] !== 'string') throw new Error(key + ' must be text.');
        const limit = key === 'bio' ? 160 : key === 'displayName' ? 24 : 64;
        if (next[key].length > limit) throw new Error(key + ' is too long. Maximum ' + limit + ' characters.');
        changes[key] = next[key];
      }
      if (Object.keys(changes).length === 0) throw new Error('No editable profile fields were found.');
      await updateLauncherProfile(changes);
      return;
    }
    if (path.startsWith('Profiles/profile-picture.')) {
      const value = String(source).trim();
      if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) throw new Error('Profile picture must be a PNG, JPEG or WebP data URL.');
      if (value.length > 7_000_000) throw new Error('Profile picture is too large.');
      await updateLauncherProfile({ profilePicture: value });
      return;
    }
    const saveMatch = path.match(/^Saves\/(slot-[a-zA-Z0-9-]+)\.json$/);
    if (saveMatch) {
      await importSaveSlot(saveMatch[1], source);
      await onSaveChanged(saveMatch[1]);
      return;
    }
    throw new Error('This file is read-only.');
  }
  return { folders: [...FOLDERS], list, read, write };
}

export function createDevFileExplorer({ document = globalThis.document, fileSystem, onClose = () => {} }) {
  const overlay = document.createElement('div');
  overlay.className = 'dev-file-explorer-backdrop';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Techy Clicker file explorer');
  overlay.innerHTML = \`
    <section class="dev-file-explorer">
      <header class="dev-file-explorer-header">
        <div><span class="kicker">DEVELOPER STORAGE</span><h2>File Explorer</h2><p>Private app data · stored on this device</p></div>
        <button type="button" class="text-button" data-explorer-close>CLOSE</button>
      </header>
      <div class="dev-file-explorer-body">
        <nav class="dev-file-folders" aria-label="App folders"></nav>
        <section class="dev-file-browser">
          <div class="dev-file-toolbar"><div class="dev-file-breadcrumb" data-explorer-breadcrumb>Preferences</div><input type="search" data-explorer-search placeholder="Search files…" aria-label="Search files"></div>
          <div class="dev-file-list" data-explorer-list aria-live="polite"></div>
          <section class="dev-file-editor hidden" data-explorer-editor>
            <div class="dev-file-editor-heading"><button type="button" class="text-button" data-explorer-back>‹ FILES</button><div><strong data-explorer-filename></strong><small data-explorer-meta></small></div></div>
            <div class="dev-file-image-preview hidden" data-explorer-image></div>
            <textarea class="dev-file-textarea" data-explorer-text spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="File contents"></textarea>
            <div class="dev-file-editor-footer"><span data-explorer-status role="status">Read only</span><div><button type="button" class="buy-button" data-explorer-reload>RELOAD</button><button type="button" class="buy-button" data-explorer-save>SAVE FILE</button><label class="buy-button dev-file-replace hidden" data-explorer-replace-label>REPLACE IMAGE<input type="file" accept="image/png,image/jpeg,image/webp" data-explorer-replace hidden></label></div></div>
          </section>
        </section>
      </div>
      <footer class="dev-file-explorer-footer"><span>HTML EDITOR · LOCAL STORAGE ONLY</span><span data-explorer-count>0 FILES</span></footer>
    </section>\`;
  const $ = selector => overlay.querySelector(selector);
  const folderNav = $('.dev-file-folders');
  const listNode = $('[data-explorer-list]');
  const editor = $('[data-explorer-editor]');
  const textarea = $('[data-explorer-text]');
  const search = $('[data-explorer-search]');
  const status = $('[data-explorer-status]');
  let activeFolder = fileSystem.folders[0];
  let activeFile = null;
  let originalText = '';

  function showList() {
    editor.classList.add('hidden');
    listNode.classList.remove('hidden');
    search.disabled = false;
    activeFile = null;
  }
  function showEditor() {
    listNode.classList.add('hidden');
    editor.classList.remove('hidden');
    search.disabled = true;
  }
  async function renderFiles() {
    const entries = await fileSystem.list(activeFolder);
    const query = search.value.trim().toLowerCase();
    const filtered = entries.filter(item => !query || (item.name + ' ' + (item.meta || '')).toLowerCase().includes(query));
    listNode.replaceChildren();
    $('[data-explorer-count]').textContent = filtered.length + (filtered.length === 1 ? ' FILE' : ' FILES');
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'dev-file-empty';
      empty.textContent = 'This folder is empty.';
      listNode.append(empty);
      return;
    }
    filtered.forEach(item => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'dev-file-row';
      const glyph = document.createElement('span');
      glyph.className = 'dev-file-glyph';
      glyph.textContent = item.kind === 'image' ? 'IMG' : 'JSON';
      const detail = document.createElement('span');
      detail.className = 'dev-file-row-detail';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const meta = document.createElement('small');
      meta.textContent = item.meta || (item.editable ? 'EDITABLE' : 'READ ONLY') + (item.size == null ? '' : ' · ' + Math.max(1, Math.round(item.size / 1024)) + ' KB');
      detail.append(name, meta);
      const action = document.createElement('span');
      action.className = 'dev-file-row-action';
      action.textContent = 'OPEN ›';
      row.append(glyph, detail, action);
      row.addEventListener('click', () => openFile(item));
      listNode.append(row);
    });
  }
  async function openFile(item) {
    try {
      activeFile = item;
      const content = await fileSystem.read(item.path);
      originalText = item.kind === 'image' ? '' : content;
      $('[data-explorer-filename]').textContent = item.name;
      $('[data-explorer-meta]').textContent = item.path + (item.editable ? ' · EDITABLE' : ' · READ ONLY');
      $('[data-explorer-image]').classList.toggle('hidden', item.kind !== 'image');
      $('[data-explorer-replace-label]').classList.toggle('hidden', item.kind !== 'image' || !item.editable);
      $('[data-explorer-save]').classList.toggle('hidden', !item.editable || item.kind === 'image');
      textarea.classList.toggle('hidden', item.kind === 'image');
      textarea.value = item.kind === 'image' ? '' : content;
      textarea.readOnly = !item.editable;
      if (item.kind === 'image') {
        const image = document.createElement('img');
        image.alt = 'Stored player profile picture';
        image.src = content;
        $('[data-explorer-image]').replaceChildren(image);
      }
      status.textContent = item.editable ? 'Unsaved changes stay in this editor until saved.' : 'Read only · this file cannot be changed here.';
      showEditor();
    } catch (error) {
      status.textContent = 'Could not open file · ' + (error.message || String(error));
      showEditor();
    }
  }
  async function reloadFile() {
    if (!activeFile) return;
    if (textarea.value !== originalText && typeof document.defaultView?.confirm === 'function' && !document.defaultView.confirm('Discard unsaved edits and reload this file?')) return;
    await openFile(activeFile);
  }
  async function saveFile() {
    if (!activeFile?.editable || activeFile.kind === 'image') return;
    if (typeof document.defaultView?.confirm === 'function' && !document.defaultView.confirm('Apply these changes to local app data? Save-slot edits create a backup first.')) return;
    try {
      await fileSystem.write(activeFile.path, textarea.value);
      originalText = textarea.value;
      status.textContent = 'Saved successfully.';
      await renderFiles();
    } catch (error) {
      status.textContent = 'Save rejected · ' + (error.message || String(error));
    }
  }
  async function replaceImage(file) {
    if (!activeFile || !file) return;
    if (file.size > 5 * 1024 * 1024) { status.textContent = 'Image is too large. Maximum 5 MB.'; return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await fileSystem.write(activeFile.path, reader.result);
        status.textContent = 'Profile picture updated.';
        await openFile(activeFile);
        await renderFiles();
      } catch (error) { status.textContent = 'Image update rejected · ' + (error.message || String(error)); }
    };
    reader.onerror = () => { status.textContent = 'Could not read the selected image.'; };
    reader.readAsDataURL(file);
  }
  function renderFolders() {
    folderNav.replaceChildren();
    fileSystem.folders.forEach(folder => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dev-file-folder' + (folder === activeFolder ? ' active' : '');
      button.textContent = folder;
      button.addEventListener('click', async () => {
        activeFolder = folder;
        $('[data-explorer-breadcrumb]').textContent = folder;
        search.value = '';
        showList();
        renderFolders();
        await renderFiles();
      });
      folderNav.append(button);
    });
  }
  const close = () => {
    if (activeFile && textarea.value !== originalText && typeof document.defaultView?.confirm === 'function' &&
        !document.defaultView.confirm('Discard unsaved edits and close the file explorer?')) return;
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    onClose();
  };
  const onKey = event => { if (event.key === 'Escape' && overlay.isConnected) close(); };
  $('[data-explorer-close]').addEventListener('click', close);
  $('[data-explorer-back]').addEventListener('click', showList);
  $('[data-explorer-reload]').addEventListener('click', reloadFile);
  $('[data-explorer-save]').addEventListener('click', saveFile);
  $('[data-explorer-replace]').addEventListener('change', event => replaceImage(event.target.files?.[0]));
  search.addEventListener('input', renderFiles);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  renderFolders();
  renderFiles();
  return overlay;
}
