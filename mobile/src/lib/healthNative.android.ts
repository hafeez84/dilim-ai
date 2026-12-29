// Health Connect (story 11, T148) through react-native-health-connect. Reads only what board 74
// names: steps, workouts and weight; nothing is written. See healthNative.ios.ts for the split.
import {
  aggregateGroupByPeriod,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  type Permission,
  readRecords,
  type ReadRecordsResult,
  type RecordType,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

import type { HealthPermission, HealthProvider } from './health';
import { healthReadFrom, phoneDay, phoneMidnight, phoneSpan, type HealthRead } from './healthSync';

const types = ['Steps', 'ExerciseSession', 'Weight'] as const satisfies readonly RecordType[];
const permissions: Permission[] = types.map((recordType) => ({ accessType: 'read', recordType }));

/** Every page of a Health Connect read. */
async function readAll<T extends RecordType>(recordType: T, start: Date, end: Date) {
  const records: ReadRecordsResult<T>['records'] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(recordType, {
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
      pageToken,
    });
    records.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return records;
}

export const nativeHealthProvider: HealthProvider | null = {
  async available() {
    return (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE && (await initialize());
  },
  // Health Connect returns what the user granted: any of the three counts (a partial grant reads
  // only those), none is a refusal.
  async requestPermission(): Promise<HealthPermission> {
    await initialize();
    return (await requestPermission(permissions)).length > 0 ? 'granted' : 'denied';
  },
  async read(from, to): Promise<HealthRead> {
    await initialize();
    const granted = new Set(
      (await getGrantedPermissions()).flatMap((p) => (p.accessType === 'read' && 'recordType' in p ? [p.recordType] : [])),
    );
    const { start, end } = phoneSpan(from, to);
    const [steps, sessions, weights] = await Promise.all([
      // Aggregates merge the phone's and the watch's steps; buckets are days on the phone's clock
      // ("2026-12-28T00:00", no zone).
      granted.has('Steps')
        ? aggregateGroupByPeriod({
            recordType: 'Steps',
            timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
            timeRangeSlicer: { period: 'DAYS', length: 1 },
          })
        : [],
      granted.has('ExerciseSession') ? readAll('ExerciseSession', start, end) : [],
      granted.has('Weight') ? readAll('Weight', start, end) : [],
    ]);
    return healthReadFrom(
      {
        steps: steps.map((b) => ({ start: phoneMidnight(b.startTime.slice(0, 10)), steps: b.result.COUNT_TOTAL })),
        workouts: sessions.map((s) => ({
          start: new Date(s.startTime),
          seconds: (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 1000,
        })),
        weights: weights.map((w) => ({ at: new Date(w.time), kg: w.weight.inKilograms })),
      },
      from,
      to,
      phoneDay,
    );
  },
  async steps(start, end) {
    await initialize();
    const total = await aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
    });
    return total.COUNT_TOTAL;
  },
};
