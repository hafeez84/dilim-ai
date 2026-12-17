import 'tsx/cjs';
import type { ExpoConfig } from 'expo/config';

import { config } from './src/lib/config';
import { colors } from './src/theme/tokens';

const canvas = colors.canvas;

export default (): ExpoConfig => ({
  name: config.productName,
  slug: config.slug,
  scheme: config.scheme,
  version: '1.0.0',
  platforms: ['ios', 'android'],
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: canvas,
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: config.bundleId,
    supportsTablet: false,
  },
  android: {
    package: config.bundleId,
    adaptiveIcon: {
      backgroundColor: canvas,
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { backgroundColor: canvas }],
  ],
  experiments: { typedRoutes: true },
});
