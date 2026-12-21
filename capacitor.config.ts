import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.emrekurbanci.shadowlegion',
  appName: 'Shadow Legion',
  webDir: 'dist',
  backgroundColor: '#0d0a14',
  android: {
    backgroundColor: '#0d0a14',
    allowMixedContent: false,
  },
};

export default config;
