// https://docs.expo.dev/guides/customizing-metro/
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// One rules module for app and server (T009): src/lib/rules.ts re-exports the server's file.
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../supabase/functions/_shared')];
// The 81 provinces with their coordinates: the city list and the nearest province (story 9, D72).
config.watchFolders.push(path.resolve(__dirname, '../supabase/seed'));

// Routes under app/dev/ exist only in development: production bundles never see the files.
if (process.env.NODE_ENV === 'production') {
  const devRoutes = new RegExp(`^${path.join(__dirname, 'app', 'dev').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[/\\\\]`);
  config.resolver.blockList = [config.resolver.blockList ?? [], devRoutes].flat();
}

module.exports = config;
