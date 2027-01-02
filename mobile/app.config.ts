import 'tsx/cjs';
import type { ExpoConfig } from 'expo/config';
import { type ConfigPlugin, withEntitlementsPlist } from 'expo/config-plugins';

import tr from './locales/tr.json';
import trProfile from './src/i18n/tr/profile.json';
import { withHealthPrivacyLink } from './plugins/withHealthPrivacyLink';
import { withRings } from './targets/widget/withRings';
import { config } from './src/lib/config';
import { APP_ICONS } from './src/theme/appIcons';
import { colors } from './src/theme/tokens';

const canvas = colors.canvas;

// Crash reports and analytics (D157): Firebase's two files stay out of the repository (D117) and
// are named by these variables. Only with both set do the plugins, the native SDKs (see
// react-native.config.js, same condition) and the dynamic frameworks they need come in; without
// them every build is as before and telemetry.ts does nothing.
const firebase = Boolean(process.env.GOOGLE_SERVICES_JSON && process.env.GOOGLE_SERVICE_INFO_PLIST);

// Prebuild applies expo-apple-authentication's plugin whenever the package is installed, listed
// or not, and that plugin always adds the Sign in with Apple entitlement. While the provider is
// off the entitlement is taken out again, so no signing certificate gets picked (D28).
const withAppleSignInFlag: ConfigPlugin = (expo) =>
  config.authProviders.apple
    ? expo
    : withEntitlementsPlist(expo, (mod) => {
        delete mod.modResults['com.apple.developer.applesignin'];
        return mod;
      });

// withRings: the Android widget's ring images (board 185, targets/widget/withRings.ts).
export default (): ExpoConfig => withRings(withHealthPrivacyLink(withAppleSignInFlag({
  name: config.productName,
  slug: config.slug,
  scheme: config.scheme,
  owner: config.expo.owner,
  extra: { eas: { projectId: config.expo.projectId } },
  version: '1.0.0',
  platforms: ['ios', 'android'],
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  backgroundColor: canvas,
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: config.bundleId,
    supportsTablet: false,
    ...(firebase ? { googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST } : {}),
    // The entitlement follows the provider flag (D26, D28): while Apple is off the build needs no
    // signing certificate for it. Switching the flag on needs a rebuild.
    usesAppleSignIn: config.authProviders.apple,
    infoPlist: {
      // Turkish is the fallback; locales/ holds the text per phone language (board 75).
      NSCameraUsageDescription: tr.ios.NSCameraUsageDescription,
      // Voice logging (D58); expo-speech-recognition's plugin keeps these when given no texts.
      NSMicrophoneUsageDescription: tr.ios.NSMicrophoneUsageDescription,
      NSSpeechRecognitionUsageDescription: tr.ios.NSSpeechRecognitionUsageDescription,
      CFBundleAllowMixedLocalizations: true,
      // Only standard HTTPS and OS cryptography: exempt, so App Store Connect stops asking per build.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  locales: {
    tr: './locales/tr.json',
    en: './locales/en.json',
    de: './locales/de.json',
  },
  android: {
    package: config.bundleId,
    // Unused: expo-location adds the precise fix (the weather needs one approximate reading); the storage pair comes from a library and photos go through the camera. SYSTEM_ALERT_WINDOW is an Expo template default (overlay for the dev menu only).
    // AD_ID and the two ADSERVICES ones (Privacy Sandbox ad id and attribution): Firebase Analytics
    // adds them; no advertising id (D157 (2)) and Play's answers say so.
    blockedPermissions: [
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'com.google.android.gms.permission.AD_ID',
      'android.permission.ACCESS_ADSERVICES_AD_ID',
      'android.permission.ACCESS_ADSERVICES_ATTRIBUTION',
    ],
    // Health Connect reads (story 11): the three types board 74 names.
    permissions: ['android.permission.health.READ_STEPS', 'android.permission.health.READ_EXERCISE', 'android.permission.health.READ_WEIGHT'],
    // Firebase's file stays out of the repository (D117): set only when the variable names it.
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    adaptiveIcon: {
      backgroundColor: colors.accent,
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  plugins: [
    'expo-router',
    // Keeps the session out of Android backups; no Face ID text, the app does not use Face ID.
    ['expo-secure-store', { faceIDPermission: false }],
    ['expo-splash-screen', { backgroundColor: canvas }],
    ...(config.authProviders.apple ? ['expo-apple-authentication'] : []),
    // Google's iOS URL scheme is the iOS client ID reversed (D116).
    ...(config.authProviders.google
      ? [['@react-native-google-signin/google-signin', { iosUrlScheme: `com.googleusercontent.apps.${config.google.iosClientId.replace('.apps.googleusercontent.com', '')}` }] as [string, object]]
      : []),
    // Stills only. The camera and microphone texts come from ios.infoPlist and locales/; the
    // microphone is for voice logging (D58), so `microphonePermission: false` would delete its text.
    ['expo-camera', { recordAudioAndroid: false }],
    // "Galeriden seç" for the dietitian's list (D155 (3)): the system photo picker needs no library
    // permission (PHPicker on iOS, the photo picker on Android), so no photo-library text is added.
    ['expo-image-picker', { photosPermission: false }],
    // Local reminders (FR-040). Remote pushes stay possible (the APNs entitlement needs no
    // signing team on the simulator, D28); none is sent until the accounts exist (D38).
    // The status-bar icon is a 96px white mark (Android draws only its alpha), tinted lime (f66).
    ['expo-notifications', { icon: './assets/notification-icon.png', color: colors.accent }],
    // Voice logging on the phone's own recogniser (D58): microphone and speech texts above.
    'expo-speech-recognition',
    // The city is picked from one reading while the app is in use (D72): no background or
    // "always" location, no motion, no precise-location prompt, approximate by default.
    ['expo-location', {
      locationWhenInUsePermission: tr.ios.NSLocationWhenInUseUsageDescription,
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      motionUsagePermission: false,
      locationFullAccuracyPermission: false,
      isIosReducedAccuracyByDefault: true,
      isIosBackgroundLocationEnabled: false,
      isAndroidBackgroundLocationEnabled: false,
    }],
    // The home-screen widget of board 66 (story 13, FR-140): targets/widget/, fed by src/lib/widget.ts
    // through the App Group (iOS) and the app's own storage (Android). The gallery text is Turkish.
    ['expo-widgets', {
      groupIdentifier: `group.${config.bundleId}`,
      enableAndroid: true,
      widgets: [{
        name: 'DilimWidget',
        displayName: config.productName,
        description: trProfile.widget.title,
        ios: { supportedFamilies: ['systemSmall', 'systemMedium'], initialLayout: 'targets/widget/DilimWidget.tsx' },
        android: { minWidth: 250, minHeight: 110, targetCellWidth: 4, targetCellHeight: 2, initialLayout: 'targets/widget/DilimWidget.android.tsx' },
      },
      // D128, board 66 "Kilit ekranı": iOS lock-screen widgets (accessory families; one family set
      // and one layout per widget, so one widget for each face); on Android small home-screen ones.
      {
        name: 'DilimEaten',
        displayName: trProfile.widget.eatenName,
        description: trProfile.widget.galleryText,
        ios: { supportedFamilies: ['accessoryCircular'], initialLayout: 'targets/widget/DilimEaten.tsx' },
        android: { minWidth: 110, minHeight: 40, targetCellWidth: 2, targetCellHeight: 1, initialLayout: 'targets/widget/DilimEaten.android.tsx' },
      },
      {
        name: 'DilimLeft',
        displayName: trProfile.widget.leftName,
        description: trProfile.widget.galleryText,
        ios: { supportedFamilies: ['accessoryCircular'], initialLayout: 'targets/widget/DilimLeft.tsx' },
        android: { minWidth: 110, minHeight: 40, targetCellWidth: 2, targetCellHeight: 1, initialLayout: 'targets/widget/DilimLeft.android.tsx' },
      },
      {
        name: 'DilimBoth',
        displayName: trProfile.widget.bothName,
        description: trProfile.widget.galleryText,
        ios: { supportedFamilies: ['accessoryRectangular'], initialLayout: 'targets/widget/DilimBoth.tsx' },
        android: { minWidth: 180, minHeight: 40, targetCellWidth: 3, targetCellHeight: 1, initialLayout: 'targets/widget/DilimBoth.android.tsx' },
      }],
    }],
    // Health data (story 11, board 74): read steps, workouts and weight; nothing written, nothing
    // in the background. Health Connect needs Android 8 (API 26).
    ['@kingstinct/react-native-healthkit', {
      NSHealthShareUsageDescription: tr.ios.NSHealthShareUsageDescription,
      NSHealthUpdateUsageDescription: false,
      background: false,
    }],
    'react-native-health-connect',
    // Firebase Apple SDK 13+ comes only through Swift Package Manager and needs dynamic frameworks
    // (rnfirebase.io: "static" fails pod install); only in a Firebase build.
    ['expo-build-properties', { android: { minSdkVersion: 26 }, ...(firebase ? { ios: { useFrameworks: 'dynamic' } } : {}) }],
    // D157 (2): no IDFA (FirebaseAnalyticsCore without AdSupport), so no tracking prompt; the
    // other switches (advertising id, personalisation, collection off by default) are in firebase.json.
    // iOS dSYMs: autolinking adds the app target's "[CP-User] [RNFB] Crashlytics Configuration"
    // phase, which uploads the app's dSYM on every Release build (f114; Release makes dwarf-with-dsym).
    ...(firebase
      ? ['@react-native-firebase/app', '@react-native-firebase/crashlytics', ['@react-native-firebase/analytics', { ios: { withoutAdIdSupport: true } }] as [string, object]]
      : []),
    // The occasion icons the theme screen offers (D150, board 31; art in assets/icons/, f97): iOS
    // 1024 px without alpha, Android the same art as a foreground on the lime tile. The default
    // icon above is `default.png`; src/theme/appIcons.ts lists the names.
    ['expo-alternate-app-icons', APP_ICONS.map((name) => ({
      name,
      ios: `./assets/icons/${name.toLowerCase()}.png`,
      android: { foregroundImage: `./assets/icons/${name.toLowerCase()}-foreground.png`, backgroundColor: colors.accent },
    }))],
  ],
  experiments: { typedRoutes: true },
})));
