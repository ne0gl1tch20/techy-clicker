import { t } from './i18n.js';
import { listSaveSlots, exportSaveSlot, importSaveSlotsAsNew } from '../database/index.js';
import { createWifiSender, createWifiReceiver, getCrossDeviceCapabilities, hasNativeWifiDiscovery, startNativeWifiDiscovery, startNativeWifiSignalPresence, exchangeNativeWifiSignal, respondNativeWifiSignal } from './cross-device-wifi.js';
import { getBluetoothDiscoveryCapabilities, startTechyBluetoothPresence, listenForBluetoothTransfer, sendBluetoothTransfer } from './cross-device-bluetooth.js';

const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let initialized = false;
let activeSession = null;

function closeSession() {
  try { activeSession?.close?.(); } catch {}
  try { Promise.resolve(activeSession?.stop?.()).catch(() => {}); } catch {}
  activeSession = null;
}

function createDialog() {
  const bluetooth = getBluetoothDiscoveryCapabilities();
  const backdrop = document.createElement('div');
  backdrop.className = 'cross-device-backdrop';
  backdrop.innerHTML = `
    <section class="cross-device-dialog" role="dialog" aria-modal="true" aria-labelledby="cross-device-title">
      <header class="cross-device-header">
        <div><span class="kicker">${t('SAVE SLOT TOOLS')}</span><h2 id="cross-device-title">${t('Cross-device sharing')}</h2><p>${t('Move copies of your save slots between your devices.')}</p></div>
        <button type="button" class="text-button" data-share-close aria-label="${t('Close')}">✕</button>
      </header>
      <div class="cross-device-body">
        <div class="cross-device-choice" data-share-home>
          <button type="button" class="buy-button" data-share-mode="send">${t('SEND SAVES')}</button>
          <button type="button" class="buy-button" data-share-mode="receive">${t('RECEIVE SAVES')}</button>
          <div class="cross-device-methods">
            <button type="button" class="cross-device-method is-selected" data-share-transport="wifi">Wi-Fi · ${t('Available')}</button>
            <button type="button" class="cross-device-method" data-share-transport="bluetooth" ${bluetooth.available ? '' : 'disabled'}>Bluetooth LE</button>
          </div>
          <p class="cross-device-note" data-share-capabilities></p>
        </div>
        <div class="cross-device-workflow" data-share-workflow hidden></div>
      </div>
      <footer class="cross-device-footer"><button type="button" class="text-button" data-share-back hidden>${t('BACK')}</button><button type="button" class="text-button" data-share-close>${t('CLOSE')}</button></footer>
    </section>`;
  return backdrop;
}

function setWorkflow(dialog, html) {
  $('[data-share-home]', dialog).hidden = true;
  const workflow = $('[data-share-workflow]', dialog);
  workflow.innerHTML = html;
  workflow.hidden = false;
  $('[data-share-back]', dialog).hidden = false;
}

function showHome(dialog) {
  closeSession();
  $('[data-share-home]', dialog).hidden = false;
  $('[data-share-workflow]', dialog).hidden = true;
  $('[data-share-workflow]', dialog).replaceChildren();
  $('[data-share-back]', dialog).hidden = true;
}

function localizedErrorMessage(error) {
  const message = String(error?.message || error || '');
  if (/Bluetooth save package exceeds/i.test(message)) {
    return t('Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.');
  }
  if (/sending device disconnected|device disconnected/i.test(message)) {
    return t('The sending device disconnected.');
  }
  if (/received Bluetooth package could not be read/i.test(message)) {
    return t('The received Bluetooth package could not be read.');
  }
  return t(message);
}

function showError(dialog, error) {
  const message = localizedErrorMessage(error);
  const node = $('[data-share-error]', dialog);
  if (node) { node.hidden = false; node.textContent = message; }
  else alert(message);
}

function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const field = document.createElement('textarea');
  field.value = value;
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error(t('Copy is unavailable. Select and copy the code manually.'));
}

function slotSelectionMarkup(slots) {
  return slots.map(slot => `<label class="cross-device-slot"><input type="checkbox" data-share-slot value="${escapeHtml(slot.id)}" checked><span><strong>${escapeHtml(slot.name)}</strong><small>${slot.active ? t('ACTIVE SLOT') : t('LOCAL SAVE SLOT')} · ${escapeHtml(Number(slot.points || 0).toLocaleString())} TP</small></span></label>`).join('');
}

function validateIncomingPacket(packet) {
  if (packet?.format !== 'techy-clicker-transfer' || packet.version !== 1 || !Array.isArray(packet.slots) || !packet.slots.length || packet.slots.length > 20) {
    throw new Error(t('The received package is not a valid Techy Clicker transfer.'));
  }
  for (const item of packet.slots) {
    if (typeof item?.name !== 'string' || typeof item?.json !== 'string' || item.json.length > 10 * 1024 * 1024) {
      throw new Error(t('A save in the received package is invalid or too large.'));
    }
  }
  return packet;
}

function showBluetoothReview(dialog, packet) {
  const step = $('[data-share-bt-step]', dialog);
  if (!step?.isConnected) return;
  step.innerHTML = `
    <h3>${t('Review incoming saves')}</h3>
    <div class="cross-device-slot-list">${packet.slots.map(item => `<div class="cross-device-slot"><span><strong>${escapeHtml(item.name)}</strong><small>${t('New separate save slot')}</small></span></div>`).join('')}</div>
    <p>${t('These saves will be added as new slots. Existing saves will not be overwritten.')}</p>
    <button type="button" class="buy-button" data-share-import-bt>${t('IMPORT AS NEW SAVE SLOTS')}</button>
    <p class="cross-device-error" data-share-error hidden role="alert"></p>`;
  step.dataset.package = JSON.stringify(packet.slots);
}

async function startBluetoothPresence(dialog, mode, persist) {
  const capabilities = getBluetoothDiscoveryCapabilities();
  if (!capabilities.available) throw new Error(t('Bluetooth save transfer is not available in this app build.'));
  if (mode === 'receive' && !capabilities.canReceive) {
    throw new Error(t('Windows can send Bluetooth saves to an Android receiver. Windows Bluetooth receiving is not enabled on this device.'));
  }
  const slots = mode === 'send' ? (await listSaveSlots()).filter(slot => slot.supported !== false) : [];
  if (mode === 'send' && !slots.length) throw new Error(t('No supported save slots are available to send.'));
  setWorkflow(dialog, mode === 'send' ? `
    <h3>${t('Send saves over Bluetooth')}</h3>
    <p>${t('Select saves, then choose a nearby receiving device. The receiver must approve before any save data is sent.')}</p>
    <div class="cross-device-slot-list">${slotSelectionMarkup(slots)}</div>
    <h3>${t('Nearby Bluetooth devices')}</h3>
    <p data-share-bluetooth-status>${t('Making this device discoverable and searching nearby…')}</p>
    <div class="cross-device-slot-list" data-share-nearby-list><p>${t('Searching for devices…')}</p></div>
    <p class="cross-device-error" data-share-error hidden role="alert"></p>` : `
    <h3>${t('Receive saves over Bluetooth')}</h3>
    <p>${t('Keep this screen open. When a sender offers saves, review the request and explicitly accept or decline it.')}</p>
    <p data-share-bluetooth-status>${t('Making this device discoverable and waiting for a sender…')}</p>
    <div data-share-bt-offer hidden></div>
    <div data-share-bt-step></div>
    <p class="cross-device-error" data-share-error hidden role="alert"></p>`);
  const list = $('[data-share-nearby-list]', dialog);
  // Attach the receiver's GATT event listeners before advertising. Otherwise a
  // nearby sender could connect and offer a package in the small window between
  // becoming discoverable and registering the JavaScript listener.
  const receiver = mode === 'receive' ? await listenForBluetoothTransfer({
    onOffer: offer => {
      const box = $('[data-share-bt-offer]', dialog);
      if (!box?.isConnected) return;
      box.hidden = false;
      box.innerHTML = `<h3>${t('Incoming save transfer')}</h3><p>${t('A nearby device wants to send a save package')} · ${(Number(offer.size) / 1024).toFixed(1)} KB</p><button type="button" class="buy-button" data-share-bt-accept>${t('ACCEPT TRANSFER')}</button><button type="button" class="text-button" data-share-bt-decline>${t('DECLINE')}</button>`;
    },
    onProgress: progress => {
      const status = $('[data-share-bluetooth-status]', dialog);
      if (status && Number(progress?.total) > 0) status.textContent = t('Receiving save package') + ' · ' + Math.round(Number(progress.received) / Number(progress.total) * 100) + '%';
    },
    onComplete: async () => {
      try {
        const packet = validateIncomingPacket(JSON.parse(await receiver.take()));
        showBluetoothReview(dialog, packet);
        const status = $('[data-share-bluetooth-status]', dialog);
        if (status) status.textContent = t('Transfer verified. Review the saves before importing.');
      } catch (error) { showError(dialog, error); }
    },
    onError: error => showError(dialog, error)
  }) : null;
  let presence;
  try {
    presence = await startTechyBluetoothPresence({
      onDevices: devices => {
        if (!list?.isConnected) return;
        list.innerHTML = devices.length ? devices.map(device => `<button type="button" class="cross-device-slot" data-share-bt-device="${escapeHtml(device.id)}"><span><strong>${escapeHtml(device.name || t('Techy Clicker device'))}</strong><small>${t('Nearby Bluetooth device')} · ${Math.round(Number(device.rssi) || 0)} dBm · ${t('TAP TO SEND')}</small></span></button>`).join('') : `<p>${t('No nearby Techy Clicker devices found yet.')}</p>`;
      },
      onError: error => { const status = $('[data-share-bluetooth-status]', dialog); if (status) status.textContent = error?.message || t('Bluetooth discovery stopped.'); }
    });
  } catch (error) {
    await receiver?.stop();
    throw error;
  }
  if (mode === 'send') {
    activeSession = presence;
    return;
  }
  dialog.__bluetoothReceiver = receiver;
  activeSession = { stop: async () => { await receiver.stop(); await presence.stop(); } };
}

async function sendBluetoothToDevice(dialog, deviceId, persist) {
  const selected = [...dialog.querySelectorAll('[data-share-slot]:checked')].map(input => input.value);
  if (!selected.length) throw new Error(t('Select at least one save slot.'));
  if (selected.length > 20) throw new Error(t('You can send up to 20 save slots at once.'));
  let slots = await listSaveSlots();
  if (slots.some(slot => selected.includes(slot.id) && slot.active)) {
    if (typeof persist !== 'function' || await persist() === false) throw new Error(t('The active save could not be saved before sharing.'));
    slots = await listSaveSlots();
  }
  const packageSlots = [];
  for (const id of selected) {
    const slot = slots.find(item => item.id === id);
    if (!slot || slot.supported === false) throw new Error(t('A selected save slot is no longer available.'));
    packageSlots.push({ name: slot.name, json: await exportSaveSlot(id) });
  }
  const payload = JSON.stringify({ format: 'techy-clicker-transfer', version: 1, slots: packageSlots });
  const status = $('[data-share-bluetooth-status]', dialog);
  if (status) status.textContent = t('Connecting. Waiting for the receiver to accept…');
  await sendBluetoothTransfer({ id: deviceId }, payload, { onProgress: fraction => {
    if (status) status.textContent = t('Sending save package') + ' · ' + Math.round(fraction * 100) + '%';
  }});
  if (status) status.textContent = t('Transfer sent and verified by the receiving device.');
}
async function startSend(dialog) {
  const slots = await listSaveSlots();
  const usable = slots.filter(slot => slot.supported !== false);
  if (!usable.length) throw new Error(t('No supported save slots are available to send.'));
  const automatic = hasNativeWifiDiscovery();
  setWorkflow(dialog, `
    <h3>${t('Choose save slots')}</h3><p>${t('Select one or more slots. Your original saves stay on this device.')}</p>
    <div class="cross-device-slot-list">${slotSelectionMarkup(usable)}</div>
    <button type="button" class="buy-button" ${automatic ? 'data-share-discover-wifi' : 'data-share-create-offer'}>${automatic ? t('FIND NEARBY DEVICES') : t('CREATE CONNECTION CODE')}</button>
    <div class="cross-device-step" data-share-code-step hidden></div>
    <p class="cross-device-error" data-share-error hidden role="alert"></p>`);
}

async function createOffer(dialog, persist) {
  const selected = [...dialog.querySelectorAll('[data-share-slot]:checked')].map(input => input.value);
  if (!selected.length) throw new Error(t('Select at least one save slot.'));
  if (selected.length > 20) throw new Error(t('You can send up to 20 save slots at once.'));
  const button = $('[data-share-create-offer]', dialog);
  button.disabled = true;
  try {
    let slots = await listSaveSlots();
    if (slots.some(slot => selected.includes(slot.id) && slot.active)) {
      if (typeof persist !== 'function' || await persist() === false) throw new Error(t('The active save could not be saved before sharing.'));
      slots = await listSaveSlots();
    }
    const packageSlots = [];
    for (const id of selected) {
      const slot = slots.find(item => item.id === id);
      if (!slot || slot.supported === false) throw new Error(t('A selected save slot is no longer available.'));
      packageSlots.push({ name: slot.name, json: await exportSaveSlot(id) });
    }
    const sender = await createWifiSender({ onProgress: fraction => {
      const fill = $('[data-share-progress-fill]', dialog);
      if (fill) fill.style.width = Math.round(fraction * 100) + '%';
      const label = $('[data-share-progress-label]', dialog);
      if (label) label.textContent = t('Sending save package') + ' · ' + Math.round(fraction * 100) + '%';
    }});
    activeSession = sender;
    const step = $('[data-share-code-step]', dialog);
    step.hidden = false;
    step.innerHTML = `
      <h3>${t('Waiting to start')}</h3>
      <p>${t('On the receiving device, choose RECEIVE SAVES, select Wi-Fi, and enter this code.')}</p>
      <textarea class="cross-device-code" readonly aria-label="${t('Connection code')}" data-share-offer-code></textarea>
      <button type="button" class="cross-device-method" data-share-copy-offer>${t('COPY CONNECTION CODE')}</button>
      <label class="cross-device-field">${t('Receiving device answer code')}<textarea data-share-answer placeholder="${t('Paste the answer code here…')}" spellcheck="false"></textarea></label>
      <button type="button" class="buy-button" data-share-connect>${t('CONNECT AND SEND')}</button>
      <div class="cross-device-progress"><span data-share-progress-fill></span></div><p data-share-progress-label></p>
      <p class="cross-device-error" data-share-error hidden role="alert"></p>`;
    $('[data-share-offer-code]', step).value = sender.code;
    step.dataset.package = JSON.stringify(packageSlots);
  } catch (error) { button.disabled = false; throw error; }
}

async function discoverAndSendWifi(dialog, persist) {
  const selected = [...dialog.querySelectorAll('[data-share-slot]:checked')].map(input => input.value);
  if (!selected.length) throw new Error(t('Select at least one save slot.'));
  if (selected.length > 20) throw new Error(t('You can send up to 20 save slots at once.'));
  const button = $('[data-share-discover-wifi]', dialog);
  button.disabled = true;
  try {
    let slots = await listSaveSlots();
    if (slots.some(slot => selected.includes(slot.id) && slot.active)) {
      if (typeof persist !== 'function' || await persist() === false) throw new Error(t('The active save could not be saved before sharing.'));
      slots = await listSaveSlots();
    }
    const packageSlots = [];
    for (const id of selected) {
      const slot = slots.find(item => item.id === id);
      if (!slot || slot.supported === false) throw new Error(t('A selected save slot is no longer available.'));
      packageSlots.push({ name: slot.name, json: await exportSaveSlot(id) });
    }
    const sender = await createWifiSender({ onProgress: fraction => {
      const fill = $('[data-share-progress-fill]', dialog);
      if (fill) fill.style.width = Math.round(fraction * 100) + '%';
      const label = $('[data-share-progress-label]', dialog);
      if (label) label.textContent = t('Sending save package') + ' · ' + Math.round(fraction * 100) + '%';
    }});
    activeSession = sender;
    const step = $('[data-share-code-step]', dialog);
    step.hidden = false;
    step.dataset.offer = sender.code;
    step.dataset.package = JSON.stringify(packageSlots);
    step.innerHTML = `
      <h3>${t('Nearby Wi-Fi devices')}</h3>
      <div class="cross-device-slot-list" data-share-wifi-devices><p>${t('Searching for devices…')}</p></div>
      <p data-share-wifi-status></p>
      <div class="cross-device-progress"><span data-share-progress-fill></span></div><p data-share-progress-label></p>
      <p class="cross-device-error" data-share-error hidden role="alert"></p>`;
    const list = $('[data-share-wifi-devices]', step);
    const renderDevices = devices => {
      list.innerHTML = devices.length ? devices.map(device => `<button type="button" class="cross-device-slot" data-share-wifi-device="${escapeHtml(device.id)}" data-share-host="${escapeHtml(device.host)}" data-share-port="${Number(device.port)}"><span><strong>${escapeHtml(device.name || t('Techy Clicker device'))}</strong><small>${t('Nearby Wi-Fi device')} · ${escapeHtml(device.host)}</small></span></button>`).join('') : `<p>${t('No nearby Techy Clicker devices found yet.')}</p>`;
    };
    const discovery = await startNativeWifiDiscovery({ onDevices: renderDevices, onError: error => showError(dialog, error) });
    // Keep the sender API available after attaching discovery cleanup.
    // The previous wrapper replaced sender.connect()/send(), so selecting a
    // discovered device crashed with "connect is not a function".
    activeSession = {
      connect: answer => sender.connect(answer),
      send: value => sender.send(value),
      close: () => sender.close(),
      stop: () => discovery.stop()
    };
  } catch (error) { button.disabled = false; throw error; }
}

async function connectAndSendNativeWifi(dialog, button) {
  const step = $('[data-share-code-step]', dialog);
  const device = { id: button.dataset.shareWifiDevice, host: button.dataset.shareHost, port: Number(button.dataset.sharePort) };
  const sender = activeSession;
  button.disabled = true;
  try {
    const answer = await exchangeNativeWifiSignal(device, step.dataset.offer || '');
    await sender.connect(answer);
    const packageSlots = JSON.parse(step.dataset.package || '[]');
    const status = $('[data-share-wifi-status]', step);
    if (status) status.textContent = t('Waiting for receiving device');
    await sender.send({ format: 'techy-clicker-transfer', version: 1, slots: packageSlots });
    const fill = $('[data-share-progress-fill]', step);
    if (fill) fill.style.width = '100%';
    if (status) status.textContent = t('Transfer sent. The receiving device can now review and import the saves.');
  } catch (error) { button.disabled = false; throw error; }
}

async function connectAndSend(dialog) {
  const step = $('[data-share-code-step]', dialog);
  const answer = $('[data-share-answer]', step).value.trim();
  if (!answer) throw new Error(t('Paste the receiving device answer code.'));
  const button = $('[data-share-connect]', step);
  button.disabled = true;
  const packageSlots = JSON.parse(step.dataset.package || '[]');
  try {
    await activeSession.connect(answer);
    $('[data-share-progress-label]', step).textContent = t('Waiting for receiving device');
    await activeSession.send({ format: 'techy-clicker-transfer', version: 1, slots: packageSlots });
    $('[data-share-progress-fill]', step).style.width = '100%';
    $('[data-share-progress-label]', step).textContent = t('Transfer sent. The receiving device can now review and import the saves.');
    button.textContent = t('TRANSFER SENT');
  } catch (error) { button.disabled = false; throw error; }
}

async function startReceive(dialog) {
  if (hasNativeWifiDiscovery()) {
    setWorkflow(dialog, `
      <h3>${t('Receive save slots')}</h3>
      <p>${t('This device is discoverable on your local Wi-Fi network. Keep this screen open.')}</p>
      <p data-share-wifi-status>${t('Searching for a nearby sender…')}</p>
      <div data-share-wifi-incoming hidden></div>
      <div class="cross-device-step" data-share-answer-step></div>
      <p class="cross-device-error" data-share-error hidden role="alert"></p>`);
    const presence = await startNativeWifiSignalPresence({
      onOffer: async request => {
        try {
          const receiver = await createWifiReceiver(request.offer);
          dialog.__nativeWifiReceiver = receiver;
          dialog.__nativeWifiRequestId = request.requestId;
          await respondNativeWifiSignal(request.requestId, receiver.code);
          const incoming = $('[data-share-wifi-incoming]', dialog);
          incoming.hidden = false;
          incoming.innerHTML = `<h3>${t('Incoming save transfer')}</h3><p>${t('A nearby device wants to connect. No save data is sent until you accept.')}</p><button type="button" class="buy-button" data-share-wifi-accept>${t('ACCEPT TRANSFER')}</button><button type="button" class="text-button" data-share-wifi-decline>${t('DECLINE')}</button>`;
        } catch (error) {
          try { await respondNativeWifiSignal(request.requestId, 'DECLINE'); } catch {}
          showError(dialog, error);
        }
      },
      onError: error => showError(dialog, error)
    });
    activeSession = { stop: () => presence.stop(), close: () => dialog.__nativeWifiReceiver?.close?.() };
    return;
  }
  setWorkflow(dialog, `
    <h3>${t('Receive save slots')}</h3>
    <p>${t('Ask the sending device to choose SEND SAVES. Paste its connection code below.')}</p>
    <label class="cross-device-field">${t('Sender connection code')}<textarea data-share-incoming-offer placeholder="${t('Paste the connection code here…')}" spellcheck="false"></textarea></label>
    <button type="button" class="buy-button" data-share-prepare-receive>${t('PREPARE TO RECEIVE')}</button>
    <div class="cross-device-step" data-share-answer-step hidden></div>
    <p class="cross-device-error" data-share-error hidden role="alert"></p>`);
}

async function prepareReceive(dialog) {
  const offer = $('[data-share-incoming-offer]', dialog).value.trim();
  if (!offer) throw new Error(t('Paste the sender connection code.'));
  const button = $('[data-share-prepare-receive]', dialog);
  button.disabled = true;
  try {
    const receiver = await createWifiReceiver(offer, { onProgress: fraction => {
      const fill = $('[data-share-progress-fill]', dialog);
      if (fill) fill.style.width = Math.round(fraction * 100) + '%';
      const label = $('[data-share-progress-label]', dialog);
      if (label) label.textContent = t('Receiving save package') + ' · ' + Math.round(fraction * 100) + '%';
    }});
    activeSession = receiver;
    const step = $('[data-share-answer-step]', dialog);
    step.hidden = false;
    step.innerHTML = `
      <h3>${t('Ready to receive')}</h3><p>${t('Review the connection code, then send it to the other device. No save is imported until you approve it.')}</p>
      <textarea class="cross-device-code" readonly data-share-answer-code aria-label="${t('Answer code')}"></textarea>
      <button type="button" class="cross-device-method" data-share-copy-answer>${t('COPY ANSWER CODE')}</button>
      <button type="button" class="buy-button" data-share-approve-receive>${t('WAIT FOR TRANSFER')}</button>
      <div class="cross-device-progress"><span data-share-progress-fill></span></div><p data-share-progress-label></p>
      <div data-share-review hidden></div>`;
    $('[data-share-answer-code]', step).value = receiver.code;
  } catch (error) { button.disabled = false; throw error; }
}

async function approveAndReview(dialog) {
  const step = $('[data-share-answer-step]', dialog);
  const button = $('[data-share-approve-receive]', step);
  button.disabled = true;
  button.textContent = t('WAITING FOR TRANSFER');
  try {
    const raw = await activeSession.receive();
    const packet = JSON.parse(raw);
    if (packet?.format !== 'techy-clicker-transfer' || packet.version !== 1 || !Array.isArray(packet.slots) || !packet.slots.length || packet.slots.length > 20) {
      throw new Error(t('The received package is not a valid Techy Clicker transfer.'));
    }
    for (const item of packet.slots) {
      if (typeof item?.name !== 'string' || typeof item?.json !== 'string' || item.json.length > 10 * 1024 * 1024) {
        throw new Error(t('A save in the received package is invalid or too large.'));
      }
    }
    const review = $('[data-share-review]', step);
    review.hidden = false;
    review.innerHTML = `
      <h3>${t('Review incoming saves')}</h3>
      <div class="cross-device-slot-list">${packet.slots.map(item => `<div class="cross-device-slot"><span><strong>${escapeHtml(item.name)}</strong><small>${t('New separate save slot')}</small></span></div>`).join('')}</div>
      <p>${t('These saves will be added as new slots. Existing saves will not be overwritten.')}</p>
      <button type="button" class="buy-button" data-share-import-received>${t('IMPORT AS NEW SAVE SLOTS')}</button>
      <p class="cross-device-error" data-share-error hidden role="alert"></p>`;
    review.dataset.package = JSON.stringify(packet.slots);
    button.textContent = t('PACKAGE RECEIVED');
  } catch (error) { button.disabled = false; button.textContent = t('WAIT FOR TRANSFER'); throw error; }
}

async function importReceived(dialog) {
  const review = $('[data-share-review]', dialog);
  const button = $('[data-share-import-received]', review);
  button.disabled = true;
  try {
    const items = JSON.parse(review.dataset.package || '[]');
    await importSaveSlotsAsNew(items);
    review.innerHTML = '<p class="cross-device-success">' + escapeHtml(t('Save slots imported. Your existing saves were left untouched.')) + '</p>';
    closeSession();
    document.dispatchEvent(new CustomEvent('techy:save-slots-imported'));
  } catch (error) { button.disabled = false; throw error; }
}

export function initCrossDeviceSharing({ persist } = {}) {
  if (initialized) return;
  const slotList = $('#save-slot-list');
  const screen = slotList?.closest('.slots-screen');
  if (!screen) return;
  initialized = true;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'buy-button cross-device-open';
  trigger.textContent = t('CROSS-DEVICE SHARING');
  trigger.addEventListener('click', () => {
    closeSession();
    const dialog = createDialog();
    const capabilities = getCrossDeviceCapabilities();
    const bluetooth = getBluetoothDiscoveryCapabilities();
    $('[data-share-capabilities]', dialog).textContent = capabilities.wifi
      ? (hasNativeWifiDiscovery() ? t('Wi-Fi automatically discovers nearby devices on the same local network.') : t('Wi-Fi uses a direct encrypted connection. Exchange connection codes between devices on the same local network.')) + (bluetooth.windows ? ' ' + t('Windows can send Bluetooth saves to Android receivers.') : bluetooth.available ? ' ' + t('Bluetooth nearby transfer is available on this Android device.') : ' ' + t('Bluetooth transfer requires the Android app or Windows desktop app.'))
      : t('Wi-Fi sharing is unavailable in this app context. Open the game in a supported secure browser.');
    document.body.append(dialog);
    dialog.querySelectorAll('[data-share-close]').forEach(button => button.addEventListener('click', () => { closeSession(); dialog.remove(); }));
    $('[data-share-back]', dialog).addEventListener('click', () => showHome(dialog));
    dialog.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      try {
        if (button.dataset.shareMode === 'send') {
          if ($('[data-share-transport="bluetooth"]', dialog).classList.contains('is-selected')) await startBluetoothPresence(dialog, 'send', persist);
          else await startSend(dialog);
        } else if (button.dataset.shareMode === 'receive') {
          if ($('[data-share-transport="bluetooth"]', dialog).classList.contains('is-selected')) await startBluetoothPresence(dialog, 'receive', persist);
          else await startReceive(dialog);
        }
        else if (button.hasAttribute('data-share-discover-wifi')) await discoverAndSendWifi(dialog, persist);
        else if (button.dataset.shareWifiDevice) await connectAndSendNativeWifi(dialog, button);
        else if (button.hasAttribute('data-share-wifi-accept')) {
          button.disabled = true;
          const raw = await dialog.__nativeWifiReceiver.receive();
          const packet = validateIncomingPacket(JSON.parse(raw));
          const step = $('[data-share-answer-step]', dialog);
          step.innerHTML = `<div data-share-review></div>`;
          const review = $('[data-share-review]', step);
          review.innerHTML = `
            <h3>${t('Review incoming saves')}</h3>
            <div class="cross-device-slot-list">${packet.slots.map(item => `<div class="cross-device-slot"><span><strong>${escapeHtml(item.name)}</strong><small>${t('New separate save slot')}</small></span></div>`).join('')}</div>
            <p>${t('These saves will be added as new slots. Existing saves will not be overwritten.')}</p>
            <button type="button" class="buy-button" data-share-import-received>${t('IMPORT AS NEW SAVE SLOTS')}</button>
            <p class="cross-device-error" data-share-error hidden role="alert"></p>`;
          review.dataset.package = JSON.stringify(packet.slots);
        }
        else if (button.hasAttribute('data-share-wifi-decline')) {
          // The answer has already been exchanged for WebRTC setup. Closing
          // the peer connection rejects the sender's pending ready handshake.
          dialog.__nativeWifiReceiver?.close?.();
          dialog.__nativeWifiReceiver = null;
          $('[data-share-wifi-incoming]', dialog).hidden = true;
        }
        else if (button.hasAttribute('data-share-create-offer')) await createOffer(dialog, persist);
        else if (button.hasAttribute('data-share-connect')) await connectAndSend(dialog);
        else if (button.hasAttribute('data-share-prepare-receive')) await prepareReceive(dialog);
        else if (button.hasAttribute('data-share-approve-receive')) await approveAndReview(dialog);
        else if (button.hasAttribute('data-share-import-received')) await importReceived(dialog);
        else if (button.dataset.shareBtDevice) await sendBluetoothToDevice(dialog, button.dataset.shareBtDevice, persist);
        else if (button.hasAttribute('data-share-bt-accept')) {
          button.disabled = true;
          await dialog.__bluetoothReceiver?.accept();
          button.textContent = t('WAITING FOR SAVE DATA');
          const status = $('[data-share-bluetooth-status]', dialog);
          if (status) status.textContent = t('Transfer approved. Receiving save data…');
        }
        else if (button.hasAttribute('data-share-bt-decline')) {
          // The listener object is kept alongside the presence session below.
          await dialog.__bluetoothReceiver?.reject();
          $('[data-share-bt-offer]', dialog).hidden = true;
        }
        else if (button.hasAttribute('data-share-import-bt')) {
          button.disabled = true;
          const items = JSON.parse($('[data-share-bt-step]', dialog).dataset.package || '[]');
          await importSaveSlotsAsNew(items);
          $('[data-share-bt-step]', dialog).innerHTML = '<p class="cross-device-success">' + escapeHtml(t('Save slots imported. Your existing saves were left untouched.')) + '</p>';
          closeSession();
          document.dispatchEvent(new CustomEvent('techy:save-slots-imported'));
        }
        else if (button.hasAttribute('data-share-copy-offer')) await copyText($('[data-share-offer-code]', dialog).value);
        else if (button.hasAttribute('data-share-copy-answer')) await copyText($('[data-share-answer-code]', dialog).value);
      } catch (error) { showError(dialog, error); }
    });
    dialog.addEventListener('click', event => {
      if (event.target.matches('[data-share-transport="wifi"]')) {
        dialog.querySelectorAll('[data-share-transport]').forEach(item => item.classList.toggle('is-selected', item === event.target));
      }
      if (event.target.matches('[data-share-transport="bluetooth"]')) {
        dialog.querySelectorAll('[data-share-transport]').forEach(item => item.classList.toggle('is-selected', item === event.target));
      }
    });
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') { closeSession(); dialog.remove(); } });
  });
  const heading = $('.slots-screen .page-heading');
  if (heading) heading.after(trigger);
}
