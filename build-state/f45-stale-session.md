# f45 notes
- started; booting iPhone 17e
- repro done: blank screen forever after user deleted (valid access token, profile read -> null, hasProfile false). fix: session.tsx getUser when no profile, signOut local; sessionGone.ts + test
- walks done: deleted -> welcome (/tmp/f45-fixed-deleted.png), normal -> Today (/tmp/f45-fixed-normal.png), before: blank /tmp/f45-stale-20.png
