export function getRuntimeEnvironment({ isNative = false, protocol = 'https:' } = {}) {
  if (isNative) return 'capacitor';
  if (protocol === 'file:') return 'unsupported-local';
  if (protocol === 'http:' || protocol === 'https:') return 'browser';
  return 'unsupported-protocol';
}

export function isMobileBrowser({ isNative = false, userAgent = '', maxTouchPoints = 0, innerWidth = 1024 } = {}) {
  if (isNative) return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(String(userAgent))) return true;
  return Number(maxTouchPoints) > 1 && Number(innerWidth) <= 900;
}
