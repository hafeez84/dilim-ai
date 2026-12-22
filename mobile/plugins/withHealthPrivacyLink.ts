/// <reference types="node" />
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type ConfigPlugin, withAndroidManifest, withDangerousMod } from 'expo/config-plugins';

// Health Connect's permission sheet links to the app's privacy policy with an intent that has no
// address (Android 14+: VIEW_PERMISSION_USAGE through an activity alias; Android 13 and older:
// ACTION_SHOW_PERMISSIONS_RATIONALE). Expo Router only reacts to addresses, so the app opened
// where it was. A tiny activity turns that intent into the address of the privacy notice.
const ACTIVITY = 'PrivacyLinkActivity';
const ADDRESS = 'dilimai:///profile/privacy-notice';

export const withHealthPrivacyLink: ConfigPlugin = (expo) => {
  const withManifest = withAndroidManifest(expo, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (!app) return mod;
    const activities = app.activity ?? [];
    const main = activities.find((a) => a.$['android:name'] === '.MainActivity');
    // The rationale filter (Android 13 and older) moves from the main activity to the new one.
    const isRationale = (f: { action?: { $: { 'android:name': string } }[] }) =>
      f.action?.some((a) => a.$['android:name'] === 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE');
    const rationale = main?.['intent-filter']?.filter(isRationale) ?? [];
    if (main) main['intent-filter'] = main['intent-filter']?.filter((f) => !isRationale(f));
    if (!activities.some((a) => a.$['android:name'] === `.${ACTIVITY}`)) {
      activities.push({
        $: { 'android:name': `.${ACTIVITY}`, 'android:exported': 'true', 'android:theme': '@android:style/Theme.NoDisplay' },
        'intent-filter': rationale,
      });
      app.activity = activities;
    }
    for (const alias of app['activity-alias'] ?? []) {
      if (alias.$?.['android:name'] === 'ViewPermissionUsageActivity') alias.$['android:targetActivity'] = `.${ACTIVITY}`;
    }
    return mod;
  });
  return withDangerousMod(withManifest, [
    'android',
    (mod) => {
      const pkg = mod.android?.package;
      if (!pkg) return mod;
      const dir = join(mod.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
      mkdirSync(dir, { recursive: true });
      writeFileSync(
        join(dir, `${ACTIVITY}.kt`),
        `package ${pkg}

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

class ${ACTIVITY} : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("${ADDRESS}"), this, MainActivity::class.java))
    finish()
  }
}
`,
      );
      return mod;
    },
  ]);
};
