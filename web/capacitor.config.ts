import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ne0gl1tch.techyclicker',
  appName: 'Techy Clicker',
  webDir: 'dist',
  bundledWebRuntime: false,
  plugins: {
    CapacitorUpdater: {
      appId: 'techy-clicker',
      autoUpdate: false,
      statsUrl: '',
      appReadyTimeout: 30000,
      resetWhenUpdate: true
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#101418'
    },
    SplashScreen: {
      launchShowDuration: 700,
      backgroundColor: '#101418'
    }
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
