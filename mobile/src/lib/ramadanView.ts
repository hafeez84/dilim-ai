// Ramadan mode's pure part on the phone (story 10). No imports, so `deno test` runs it as it is;
// ramadan.ts reads the data, and the fasting day's rules are rules.ts's.

/** D80: a user with any health condition (profiles.health_conditions) is asked first whether a
 * doctor agreed (board 124), only when switching the mode on; switching off never asks. */
export const asksDoctorFirst = (healthConditions: readonly string[], switchingOn: boolean) => switchingOn && healthConditions.length > 0;
