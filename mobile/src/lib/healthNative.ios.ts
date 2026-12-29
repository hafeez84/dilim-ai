// HealthKit (story 11, T148) through @kingstinct/react-native-healthkit. Reads only what board 74
// names: steps, workouts and weight; nothing is written. Metro picks this file on iOS,
// healthNative.android.ts on Android and healthNative.ts elsewhere (each library loads only on its
// own platform: Health Connect's module throws when loaded on iOS).
import {
  isHealthDataAvailable,
  queryQuantitySamples,
  queryStatisticsCollectionForQuantity,
  queryStatisticsForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';

import type { HealthPermission, HealthProvider } from './health';
import { healthReadFrom, phoneDay, phoneSpan, type HealthRead } from './healthSync';

const types = [
  'HKQuantityTypeIdentifierStepCount',
  'HKWorkoutTypeIdentifier',
  'HKQuantityTypeIdentifierBodyMass',
] as const;

export const nativeHealthProvider: HealthProvider | null = {
  available: async () => isHealthDataAvailable(),
  // HealthKit never says whether reading was refused (Apple hides it): a refusal reads as no data.
  async requestPermission(): Promise<HealthPermission> {
    return (await requestAuthorization({ toRead: types })) ? 'granted' : 'denied';
  },
  async read(from, to): Promise<HealthRead> {
    const { start, end } = phoneSpan(from, to);
    const date = { startDate: start, endDate: end };
    const [steps, workouts, weights] = await Promise.all([
      // Statistics merge iPhone and Watch the way the Health app does; summing samples counts twice.
      queryStatisticsCollectionForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], start, { day: 1 }, {
        filter: { date },
        unit: 'count',
      }),
      queryWorkoutSamples({ limit: 0, filter: { date } }),
      queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { limit: 0, unit: 'kg', filter: { date } }),
    ]);
    return healthReadFrom(
      {
        steps: steps.flatMap((b) => (b.startDate ? [{ start: b.startDate, steps: b.sumQuantity?.quantity ?? 0 }] : [])),
        // A workout's duration is in seconds, pauses left out.
        workouts: workouts.map((w) => ({ start: w.startDate, seconds: w.duration.quantity })),
        weights: weights.map((s) => ({ at: s.startDate, kg: s.quantity })),
      },
      from,
      to,
      phoneDay,
    );
  },
  async steps(start, end) {
    const stats = await queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], {
      filter: { date: { startDate: start, endDate: end } },
      unit: 'count',
    });
    return stats.sumQuantity?.quantity ?? 0;
  },
};
