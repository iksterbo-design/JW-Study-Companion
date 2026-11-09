import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jwstudy.companion',
  appName: 'JW Study Companion',
  webDir: 'public',
  server: {
    url: 'http://localhost:8080',
    cleartext: true
  }
};

export default config;
