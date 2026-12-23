import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.scanshelf.app',
  appName: 'ScanShelf',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  plugins: { Camera: { permissions: ['camera'] } }
};
export default config;