// The only place these values live. Imported by app.config.ts (Node) and by the app,
// so nothing here may import React Native.

export const config = {
  productName: 'Dilim AI',
  slug: 'dilim-ai',
  scheme: 'dilimai',
  bundleId: 'com.dilimai.app',
  /** Provisional (decisions.md D5): "Beslenme koçu" is the other value. */
  personaTitle: 'Diyetisyen' as 'Diyetisyen' | 'Beslenme koçu',
  signUp: { questions: 9, minutes: 2 },
  /** Provisional (decisions.md D4). */
  trialDays: 7,
  /** Shown only until the store answers with its own prices. */
  fallbackPrices: { yearly: 849.99, monthly: 149.99, currency: 'TRY' },
  guaranteeDays: 30,
  /** Sign-in providers; a button shows only when its provider is on (D26). The e-mail code is for
   * development builds only (D115). */
  authProviders: { apple: false, google: false, email: __DEV__ },
  /** The e-mail code: a new one after 60 seconds (FR-010); its lifetime is `otp_expiry` in
   * supabase/config.toml, change both together. */
  emailCode: { length: 6, resendSeconds: 60, expirySeconds: 3600 },
  /** Version of each consent text, stored with every consents row (data-model.md). */
  consentTextVersions: {
    terms: '2026-12-17',
    health_data: '2026-12-17',
    marketing: '2026-12-17',
  },
  /** Not decided yet (CLAUDE.md, open decision 4). */
  inviteReward: null as string | null,
  /** Not decided yet. */
  supportEmail: null as string | null,
  /** Development-only health provider (D89): real HealthKit/Health Connect providers come later. */
  devHealthProvider: true,
} as const;
