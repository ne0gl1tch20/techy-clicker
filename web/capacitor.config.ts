import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ne0gl1tch.techyclicker',
  appName: 'Techy Clicker',
  webDir: 'dist',
  bundledWebRuntime: false,
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#00000000'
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
