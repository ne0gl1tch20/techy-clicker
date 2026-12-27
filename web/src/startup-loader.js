export function isModuleScriptUrl(value) {
  return /\.m?js(?:[?#]|$)/i.test(String(value || ''));
}

export function classifyModuleFailure({ error, resources = [], timedOut = false } = {}) {
  const candidates = Array.isArray(resources) ? resources : [];
  const failed = candidates.find(item => Number(item?.status) >= 400)
    || candidates.find(item => item?.failed)
    || null;
  const errorName = String(error?.name || '');
  const errorMessage = String(error?.message || error || 'Unknown module-loading error');
  const fetchFailure = errorName === 'TypeError'
    && /failed to fetch|fetching dynamically imported module|importing a module script failed|error loading dynamically imported module|load failed/i.test(errorMessage);
  const stack = String(error?.stack || '');
  const url = failed?.url
    || error?.fileName
    || (stack.match(/https?:\/\/[^\s)]+\.m?js(?:\?[^\s)]*)?/i)?.[0] ?? null);
  const status = Number.isFinite(Number(failed?.status)) && failed?.status !== null
    ? Number(failed.status)
    : null;

  if (status === 404 || status === 410) {
    return { kind: 'missing-module', url, status, message: 'A game module was not found on the server.' };
  }
  if (status !== null && status >= 400) {
    return { kind: 'module-http-error', url, status, message: 'A game module request returned an HTTP error.' };
  }
  if (timedOut) {
    return {
      kind: 'slow-download',
      url: failed?.url || candidates.find(item => item?.pending)?.url || url,
      status,
      message: 'The game module graph did not finish loading before the startup timeout.'
    };
  }
  if (failed || fetchFailure) {
    return {
      kind: 'module-network-error',
      url,
      status,
      message: 'The browser could not download a required game module.'
    };
  }
  return {
    kind: 'javascript-evaluation-error',
    url,
    status,
    message: errorMessage
  };
}

export function formatModuleFailure(result) {
  const status = result?.status === null || result?.status === undefined ? 'unavailable' : String(result.status);
  return [
    'Category: ' + String(result?.kind || 'unknown'),
    'Resource: ' + String(result?.url || 'unavailable'),
    'HTTP status: ' + status,
    'Details: ' + String(result?.message || 'Unknown startup failure')
  ].join(' | ');
}

function collectModuleResources() {
  const resources = [];
  try {
    for (const entry of performance.getEntriesByType('resource')) {
      const url = String(entry.name || '');
      if (entry.initiatorType !== 'script' && !isModuleScriptUrl(url)) continue;
      const statusValue = Number(entry.responseStatus);
      const status = Number.isFinite(statusValue) && statusValue > 0 ? statusValue : null;
      resources.push({
        url,
        status,
        failed: status !== null && status >= 400,
        pending: entry.responseEnd === 0,
        duration: Number(entry.duration) || 0,
        transferSize: Number(entry.transferSize) || 0
      });
    }
  } catch {}
  return resources.slice(-40);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const startedAt = performance.now();
  const failedResources = [];
  let state = 'loading';
  let lastFailure = null;

  const observer = typeof PerformanceObserver !== 'undefined'
    ? new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const url = String(entry.name || '');
          if (entry.initiatorType !== 'script' && !isModuleScriptUrl(url)) continue;
          const statusValue = Number(entry.responseStatus);
          const status = Number.isFinite(statusValue) && statusValue > 0 ? statusValue : null;
          if (status !== null && status >= 400) {
            failedResources.push({ url, status, failed: true, pending: false });
          }
        }
      })
    : null;

  try {
    observer?.observe({ type: 'resource', buffered: true });
  } catch {
    try { observer?.observe({ entryTypes: ['resource'] }); } catch {}
  }

  window.addEventListener('error', event => {
    const target = event.target;
    const url = target?.src || target?.href;
    if (!url || !isModuleScriptUrl(url)) return;
    const matching = collectModuleResources().find(item => item.url === url);
    failedResources.push({
      url: String(url),
      status: matching?.status ?? null,
      failed: true,
      pending: false
    });
  }, true);

  const getResources = () => {
    const combined = [...collectModuleResources(), ...failedResources];
    const unique = new Map();
    for (const item of combined) unique.set(item.url + ':' + item.status, item);
    return [...unique.values()];
  };

  const reportFailure = (error, timedOut = false) => {
    const result = classifyModuleFailure({ error, resources: getResources(), timedOut });
    lastFailure = result;
    state = result.kind;
    return result;
  };

  window.__TC_STARTUP_LOADER__ = {
    get state() { return state; },
    get elapsedMs() { return Math.round(performance.now() - startedAt); },
    getReport() {
      return lastFailure ? formatModuleFailure(lastFailure) : 'Module loader state: ' + state;
    },
    getTimeoutReport() {
      const result = reportFailure(new Error('Startup module loading timeout'), true);
      return { message: result.message, details: formatModuleFailure(result), result };
    }
  };

  window.__TC_STARTUP_GUARD__?.mark('Lightweight loader ready; importing game modules');

  import('./main.js').then(() => {
    state = 'evaluated';
    observer?.disconnect();
    window.__TC_STARTUP_GUARD__?.mark('Game modules evaluated; initializing game');
  }).catch(error => {
    const result = reportFailure(error);
    observer?.disconnect();
    const details = formatModuleFailure(result);
    window.__TC_STARTUP_GUARD__?.fail(
      result.message + ' ' + details,
      error?.stack || details
    );
    console.error('[Techy Clicker module loader]', result, error);
  });
}
