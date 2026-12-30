/// <reference types="node" />
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { type ConfigPlugin, withDangerousMod } from 'expo/config-plugins';

// Board 185 (D162): the Android widget's ring images and the slice mark (rings/, made by
// rings/make.py) become the app's drawables, which the widget names (DilimWidget.android.tsx).
// Vectors go to drawable/, the mark's bitmap to drawable-nodpi/.
export const withRings: ConfigPlugin = (expo) =>
  withDangerousMod(expo, [
    'android',
    (mod) => {
      const from = join(mod.modRequest.projectRoot, 'targets/widget/rings');
      const res = join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
      for (const file of readdirSync(from).filter((f) => f.startsWith('widget_'))) {
        const dir = join(res, file.endsWith('.xml') ? 'drawable' : 'drawable-nodpi');
        mkdirSync(dir, { recursive: true });
        copyFileSync(join(from, file), join(dir, file));
      }
      return mod;
    },
  ]);
