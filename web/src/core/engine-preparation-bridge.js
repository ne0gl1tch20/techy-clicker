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
    let settled = false;
    let frameLoaded = false;
    let lastStage = 'iframe-navigation';
    let frameWindow = null;

    const report = (stage, detail) => {
      lastStage = stage;
      try { onProgress(stage, detail); } catch {}
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.removeEventListener('load', handleLoad);
      frame.removeEventListener('error', handleFrameError);
      try {
        frameWindow?.removeEventListener('error', handleRuntimeError, true);
        frameWindow?.removeEventListener('unhandledrejection', handleRejection);
      } catch {}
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
      try {
        frameWindow = frame.contentWindow;
        frameWindow?.addEventListener('error', handleRuntimeError, true);
        frameWindow?.addEventListener('unhandledrejection', handleRejection);
      } catch (error) {
        report('frame-inspection-unavailable', error?.message || String(error));
      }
    };

    const handleFrameError = () => {
      report('frame-error', 'The staged iframe reported a navigation error.');
      finish(new Error('Could not load the staged game engine entry document.'));
    };

    const handleRuntimeError = event => {
      const detail = event?.message || event?.error?.message || 'Unknown JavaScript module/runtime error.';
      report('frame-runtime-error', detail);
      finish(new Error('Staged game engine JavaScript failed: ' + detail));
    };

    const handleRejection = event => {
      const detail = event?.reason?.message || String(event?.reason || 'Unknown rejected promise.');
      report('frame-rejection', detail);
      finish(new Error('Staged game engine initialization rejected: ' + detail));
    };

    const receive = event => {
      if (event.source !== frame.contentWindow || event.data?.type !== 'tc-engine-preparation') return;
      const { stage, detail } = event.data;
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
    frame.src = entry + (entry.includes('?') ? '&' : '?') + 'tc-engine-prepare=1';
    document.body.append(frame);
    report('iframe-start', 'Opening staged entry document: ' + entry);
  });
}
