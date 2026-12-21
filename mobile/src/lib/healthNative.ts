// The phone's health store (story 11): HealthKit in healthNative.ios.ts, Health Connect in
// healthNative.android.ts. Metro picks those by platform; this file is the rest (web), which has none.
import type { HealthProvider } from './health';

export const nativeHealthProvider: HealthProvider | null = null;
