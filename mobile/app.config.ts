import 'tsx/cjs';
import type { ExpoConfig } from 'expo/config';

import tr from './locales/tr.json';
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
    // Capability only; the button stays hidden until the provider is switched on (D26).
    usesAppleSignIn: true,
    infoPlist: {
      // Turkish is the fallback; locales/ holds the text per phone language (board 75).
      NSCameraUsageDescription: tr.ios.NSCameraUsageDescription,
      CFBundleAllowMixedLocalizations: true,
    },
  },
  locales: {
    tr: './locales/tr.json',
    en: './locales/en.json',
    de: './locales/de.json',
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
    // Keeps the session out of Android backups; no Face ID text, the app does not use Face ID.
    ['expo-secure-store', { faceIDPermission: false }],
    ['expo-splash-screen', { backgroundColor: canvas }],
    'expo-apple-authentication',
    // Stills only: no microphone on either platform. The camera text comes from ios.infoPlist
    // and locales/.
    ['expo-camera', { microphonePermission: false, recordAudioAndroid: false }],
  ],
  experiments: { typedRoutes: true },
});
