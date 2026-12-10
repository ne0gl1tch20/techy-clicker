import { execFileSync } from 'node:child_process';

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const deadline = Date.now() + 90_000;
let socketPath = '';

console.log('Launching Techy Clicker on the Android emulator...');
adb('shell', 'am', 'force-stop', 'com.ne0gl1tch.techyclicker');
adb('shell', 'monkey', '-p', 'com.ne0gl1tch.techyclicker', '1');

while (Date.now() < deadline) {
  const sockets = adb('shell', 'cat', '/proc/net/unix');
  const match = sockets.match(/@webview_devtools_remote_(\d+)/);
  if (match) {
    socketPath = 'webview_devtools_remote_' + match[1];
    try {
      adb('forward', 'tcp:9222', 'localabstract:' + socketPath);
      const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
      const page = targets.find(target => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) {
        const result = await evaluate(page.webSocketDebuggerUrl);
        if (result?.native === true && result?.registered === true) {
          console.log('PASS: Android WebView reports CapacitorUpdater registered.');
          process.exit(0);
        }
        if (result?.native === true && result?.registered === false) {
          throw new Error('FAIL: app launched, but CapacitorUpdater is NOT registered in the live WebView bridge.');
        }
      }
    } catch (error) {
      if (String(error.message).includes('NOT registered')) throw error;
    }
  }
  await sleep(1500);
}
throw new Error('Timed out waiting for the Android WebView and updater registration probe.');

async function evaluate(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('DevTools WebSocket connection timed out')), 10_000);
    ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('DevTools WebSocket connection failed')); }, { once: true });
  });
  try {
    const response = await new Promise((resolve, reject) => {
      const id = 1;
      const timer = setTimeout(() => reject(new Error('DevTools evaluation timed out')), 10_000);
      ws.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.id !== id) return;
        clearTimeout(timer);
        resolve(message);
      });
      ws.send(JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: {
          expression: 'window.__TECHY_CLICKER_UPDATER_STATUS || null',
          returnByValue: true,
          awaitPromise: true
        }
      }));
    });
    if (response.error) throw new Error(response.error.message);
    return response.result?.result?.value ?? null;
  } finally {
    ws.close();
  }
}
