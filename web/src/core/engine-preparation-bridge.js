// Loads the staged bundle in an isolated frame and reports exactly where preparation stalls.
export async function prepareStagedGameEngine({ document, window, Capacitor, stagedPath, onProgress = () => {}, timeoutMs = 40000 }) {
  if (!stagedPath || typeof Capacitor?.convertFileSrc !== 'function') {
    throw new Error('Capacitor cannot open the staged bundle for preparation.');
  }

  const cleanPath = stagedPath.endsWith('/') ? stagedPath.slice(0, -1) : stagedPath;
  const entry = Capacitor.convertFileSrc(cleanPath + '/index.html');
  if (!String(entry || '').startsWith('http://') && !String(entry || '').startsWith('https://')) {
    throw new Error('Could not resolve the staged game entry point.');
  }

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('title', 'Game engine preparation');
  frame.tabIndex = -1;
  Object.assign(frame.style, {
    position: 'fixed', left: '-2px', top: '-2px', width: '2px', height: '2px',
    opacity: '0', border: '0', pointerEvents: 'none', contain: 'strict'
  });

  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const tokenBytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(tokenBytes);
    else for (let i = 0; i < tokenBytes.length; i++) tokenBytes[i] = Math.floor(Math.random() * 256);
    const handshakeToken = Array.from(tokenBytes, byte => byte.toString(16).padStart(2, '0')).join('');
    let settled = false;
    let frameLoaded = false;
    let lastStage = 'iframe-navigation';

    const report = (stage, detail) => {
      lastStage = stage;
      try { onProgress(stage, detail); } catch {}
    };

    const directReceiver = payload => receive({ data: payload, channel: 'direct' });
    const previousDirectReceiver = window.__TC_ENGINE_PREPARATION_RECEIVE__;
    window.__TC_ENGINE_PREPARATION_RECEIVE__ = directReceiver;

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
      if (window.__TC_ENGINE_PREPARATION_RECEIVE__ === directReceiver) {
        if (previousDirectReceiver === undefined) delete window.__TC_ENGINE_PREPARATION_RECEIVE__;
        else window.__TC_ENGINE_PREPARATION_RECEIVE__ = previousDirectReceiver;
      }
      frame.removeEventListener('load', handleLoad);
      frame.removeEventListener('error', handleFrameError);
      frame.remove();
    };

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(result);
    };

    const handleLoad = () => {
      frameLoaded = true;
      report('frame-load', 'Staged index.html document loaded; waiting for JavaScript module preparation.');
      // Inspect the loaded document from the parent so failures before main.js executes are visible.
      try {
        const childWindow = frame.contentWindow;
        const childDocument = childWindow?.document;
        const scripts = Array.from(childDocument?.scripts || []).map(script => {
          const source = script.src || '[inline]';
          return (script.type || 'classic') + ': ' + source;
        });
        const guard = Boolean(childWindow?.__TC_STARTUP_GUARD__);
        report('frame-inspect',
          'Staged document inspection · readyState=' + (childDocument?.readyState || 'unknown') +
          ' · startupGuard=' + (guard ? 'present' : 'missing') +
          ' · scripts=' + (scripts.length ? scripts.join(' | ') : 'none'));
      } catch (error) {
        report('frame-inspect', 'Could not inspect staged document from parent · ' + (error?.message || String(error)));
      }
      // Prefer the same-origin parent callback; postMessage remains the cross-origin fallback.
    };

    const handleFrameError = () => {
      report('frame-error', 'The staged iframe reported a navigation error.');
      finish(new Error('Could not load the staged game engine entry document.'));
    };

    let rejectedMessageReported = false;
    const receive = event => {
      const payload = event.data;
      if (payload?.type !== 'tc-engine-preparation') return;
      if (payload.token !== handshakeToken) {
        if (!rejectedMessageReported) {
          rejectedMessageReported = true;
          report('message-rejected', 'Ignored an engine-preparation message without the matching iframe handshake token.');
        }
        return;
      }
      const { stage, detail } = payload;
      if (stage === 'javascript-ready') {
        report('javascript', detail || 'JavaScript module graph loaded and parsed.');
      } else if (stage === 'shaders-start') {
        report('shaders', detail || 'GPU shader preparation started.');
      } else if (stage === 'shaders-ready') {
        report('shaders-ready', detail || 'GPU shader preparation completed.');
        finish(null, { shaders: 'ready' });
      } else if (stage === 'shaders-skipped') {
        report('shaders-skipped', detail || 'GPU shader preparation is unavailable.');
        finish(null, { shaders: 'unsupported', reason: detail });
      } else if (stage === 'failed') {
        finish(new Error(detail || 'Engine preparation failed.'));
      }
    };

    const timer = window.setTimeout(() => {
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      const state = frameLoaded ? 'iframe loaded, but no completion message arrived' : 'iframe did not report its load event';
      const detail = 'Last stage: ' + lastStage + '; ' + state + '; elapsed ' + elapsed + ' seconds.';
      report('timeout', detail);
      finish(new Error('Game engine preparation timed out. ' + detail + ' Existing game resources remain active.'));
    }, timeoutMs);

    window.addEventListener('message', receive);
    frame.addEventListener('load', handleLoad);
    frame.addEventListener('error', handleFrameError, { once: true });
    const stagedUrl = new URL(entry);
    stagedUrl.searchParams.set('tc-engine-prepare', '1');
    stagedUrl.searchParams.set('tc-engine-token', handshakeToken);
    frame.src = stagedUrl.toString();
    document.body.append(frame);
    report('iframe-start', 'Opening staged entry document: ' + entry);
  });
}
