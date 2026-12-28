/**
 * Identifies the host and build channel without guessing from user-agent strings.
 * Android's native bridge is authoritative because Vite builds its web bundle
 * in production mode even when Gradle packages that bundle in a debug APK.
 */
export function detectRuntimeEnvironment({ Capacitor, window, development = false, nativeAppInfo = null } = {}) {
  const nativePlatform = Capacitor?.isNativePlatform?.() ? Capacitor.getPlatform?.() : null;
  const requestedRuntime = new URLSearchParams(window?.location?.search || '').get('tc-runtime');
  const isTauri = Boolean(window?.__TAURI_INTERNALS__) || requestedRuntime?.startsWith('windows-');
  const platform = nativePlatform === 'android' ? 'android' : isTauri ? 'windows' : 'chrome';

  let channel;
  if (platform === 'android') {
    channel = nativeAppInfo?.channel === 'debug' ? 'debug'
      : ['release', 'stable'].includes(nativeAppInfo?.channel) ? 'release' : 'unknown';
  } else if (platform === 'windows') {
    channel = requestedRuntime === 'windows-debug' || (!requestedRuntime && development) ? 'debug' : 'release';
  } else {
    channel = development ? 'development' : 'release';
  }

  const route = {
    'android-debug': 'DEBUG APK + RESOURCE BUNDLES',
    'android-release': 'RESOURCE BUNDLES',
    'android-unknown': 'ANDROID UPDATES UNAVAILABLE',
    'windows-debug': 'LOCAL TAURI DEVELOPMENT',
    'windows-release': 'WINDOWS INSTALLER',
    'chrome-development': 'VITE DEVELOPMENT SERVER',
    'chrome-release': 'WEB HOST'
  }[platform + '-' + channel] || 'UPDATE ROUTE UNAVAILABLE';

  return {
    platform,
    channel,
    id: platform + '-' + channel,
    label: platform.toUpperCase() + ' ' + channel.toUpperCase(),
    route
  };
}
