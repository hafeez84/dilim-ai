// The app's entry (package.json "main"): the accent kept on this phone is written into the design
// tokens before expo-router loads a single screen module (src/theme/boot.ts, D148). Imports run in
// order, so the boot module's code runs first.
import './src/theme/boot';
import 'expo-router/entry';
