export const BUILD_INFO = {
  app: import.meta.env.VITE_APP_VERSION || '0.3.0',
  channel: import.meta.env.VITE_BUILD_CHANNEL || (import.meta.env.DEV ? 'debug' : 'web'),
  id: import.meta.env.VITE_BUILD_ID || 'local',
  number: import.meta.env.VITE_BUILD_NUMBER || 'local',
  resourceVersion: import.meta.env.VITE_RESOURCE_VERSION || 'local',
  commit: import.meta.env.VITE_COMMIT_SHA || 'local',
  date: import.meta.env.VITE_BUILD_DATE || 'local build',
  pixi: '8.14.3',
  capacitor: '7.4.3',
  database: 6
};
