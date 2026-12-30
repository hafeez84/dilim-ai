// The only place these values live. Imported by app.config.ts (Node) and by the app,
// so nothing here may import React Native.

export const config = {
  productName: 'Dilim AI',
  slug: 'dilim-ai',
  scheme: 'dilimai',
  bundleId: 'com.dilimai.app',
  signUp: { questions: 17, minutes: 3 },
  /** Provisional (decisions.md D4). */
  trialDays: 7,
  /** Shown only until the store answers with its own prices. */
  fallbackPrices: { yearly: 849.99, monthly: 149.99, currency: 'TRY' },
  guaranteeDays: 30,
  /** Sign-in providers; a button shows only when its provider is on (D26). The e-mail code is for
   * development builds only (D115). */
  authProviders: { apple: false, google: true, email: typeof __DEV__ !== 'undefined' && __DEV__ },
  /** Google OAuth clients (decisions.md D116; IDs are not secret). The web one gives the ID token
   * Supabase checks; the iOS one is the iPhone's; Android's client is matched by package and
   * signing key and needs no ID here. */
  google: {
    webClientId: '703398994592-h8krv842gemsbqo9g24tffgqckck5j8u.apps.googleusercontent.com',
    iosClientId: '703398994592-b9kt6n9jdpj33uiepii10l0gacv9v0m4.apps.googleusercontent.com',
  },
  /** The owner's Expo account and project (decisions.md D117; not secret). The project id lets
   * getExpoPushTokenAsync find the project. */
  expo: { owner: 'h.qasemy', projectId: 'ce2a1838-f582-4341-bf8c-87e15db9159f' },
  /** The e-mail code: a new one after 60 seconds (FR-010); its lifetime is `otp_expiry` in
   * supabase/config.toml, change both together. */
  emailCode: { length: 6, resendSeconds: 60, expirySeconds: 3600 },
  /** Version of each consent text, stored with every consents row (data-model.md). terms and
   * health_data follow legal/tr/terms.md and legal/tr/health-consent.md (D156, f106). */
  consentTextVersions: {
    terms: '2026-12-30',
    health_data: '2026-12-30',
    marketing: '2026-12-17',
    /** The analytics switch of board 64 (D157, D160 (4)). */
    analytics: '2026-12-30',
    /** A yearly renewal confirmed on Today's card (board 183), under legal/tr/subscription-terms.md. */
    renewal: '2026-12-30',
  },
  /** D160 (1), legal/tr/subscription-terms.md 4: a yearly subscriber is reminded this many days
   * before the renewal (push-jobs; Today's card from the first), and a renewal not confirmed is
   * refunded when asked within `renewalRefundDays`. The server's config has the same values. */
  renewalReminderDays: [30, 7],
  renewalRefundDays: 30,
  /** The data controller (KVKK art. 10) and the public pages of legal/ (D156). The owner fills these
   * in; until then the placeholders show, and a null URL hides its link. */
  legal: {
    controllerName: '[VERİ SORUMLUSU AD SOYAD]',
    controllerAddress: '[ADRES]',
    controllerEmail: '[E-POSTA]',
    privacyUrl: null as string | null,
    termsUrl: null as string | null,
  },
  /** Not decided yet (CLAUDE.md, open decision 4). */
  inviteReward: null as string | null,
  /** Not decided yet. */
  supportEmail: null as string | null,
  /** Development-only health provider (D89): real HealthKit/Health Connect providers come later. */
  devHealthProvider: true,
} as const;
