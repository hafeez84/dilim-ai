# f90 dependabot
- 9 open alerts: node-forge 13,14,15 (1.4.5 -> 1.6.0), domutils 7-12 (3.2.2 -> 4.1.2).
- Fix: mobile/package.json overrides domutils 4.1.2, node-forge 1.6.0 (+ lockfile). No SDK move.
- node-forge: dev/build only (@expo/cli code signing). Not in app or functions.
- domutils: via react-native-svg > css-select; css-select used only by SvgCss with its own adapter (no domutils call); app uses SvgXml. Run-time bundle but not exercised. `expo export --platform ios` bundles OK.
- npm audit before: 4 high (build-state/f90-audit-before.txt); after: 0.
- expo-doctor: 1 failed check (patch mismatches @expo/ui, expo, expo-linking...), same as before my change (not touched).
- Gate: local supabase stack was down; waiting. check.sh w/o --db gave only DB-dependent test failures.
- Gate: stack came up; 'bash scripts/check.sh' (no --db, f89 may be mid-test) -> all checks passed.
