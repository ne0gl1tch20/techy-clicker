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
      resetWhenUpdate: true,
      publicKey: '-----BEGIN RSA PUBLIC KEY-----\nMIIBCgKCAQEAx3PeAF1XNIipB31zwCnHg4p112LldAEdi5J+M+TyNmSM9/KiTFCY\nlzv9j1RCDPkQLtiRKu6oE+lGxJ8cnkRgGslQxYbqqQZzv8TnlfcRj0AkvDMcb17X\nLtOtk//A7VKUAXLakU0xrERBOPWOXFvKLUmUjq5MaCAPeleuAxyYysREpM6OJLX3p\nk/m5esU4g+qzN8imM5SSVfrHt7ZhB5BP6YpQ7xVxvRMTPmLPeqnLWypdcHyi+mhz\ndeAn8l94L6SFZeFIMx/MwxkDXp5uDxyl6BFhUwHYbZ/R2wZ0crq1BvY00uD4jvk0\ndFCvxlRp8ZPECJbTv2741bP1XTLXdJuECQIDAQAB\n-----END RSA PUBLIC KEY-----\n'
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
