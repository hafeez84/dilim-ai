// React Native Firebase (D157) is linked only in a Firebase build: both variables of app.config.ts
// set, at prebuild and at every native build (Gradle and CocoaPods run autolinking again).
// Without them its native code stays out and the app builds as before.
const firebase = Boolean(process.env.GOOGLE_SERVICES_JSON && process.env.GOOGLE_SERVICE_INFO_PLIST);
const off = { platforms: { ios: null, android: null } };

module.exports = {
  dependencies: firebase
    ? {}
    : { '@react-native-firebase/app': off, '@react-native-firebase/crashlytics': off, '@react-native-firebase/analytics': off },
};
