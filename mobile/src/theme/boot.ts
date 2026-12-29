// Runs first (index.ts): the accent kept on this phone goes into `colors` before any screen module
// reads it (D148). Synchronous, so the first frame is already right.
import * as SecureStore from 'expo-secure-store';

import { applyAccent, type Accent } from './tokens';

export const ACCENT_KEY = 'dilim.accent';

export function readSync(key: string): string | null {
  try {
    return SecureStore.getItem(key);
  } catch {
    return null;
  }
}

export const bootedAccent: Accent = readSync(ACCENT_KEY) === 'pink' ? 'pink' : 'lime';
applyAccent(bootedAccent);
