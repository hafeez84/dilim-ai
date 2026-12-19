You are a checker in the Dilim AI build harness. Project root: this folder. **You change no file** except your notes, `build-state/h1-i18n-audit.md`. Other builders work in the same folder at the same time.

## Your work package: are the app's texts complete and consistent in Turkish, English and German?

The app's texts live in `mobile/src/i18n/tr/*.json`, `en/*.json` and `de/*.json` (look at the folder; the loader is `mobile/src/i18n/index.ts` or similar). Turkish is the main language; the app speaks to the user informally ("sen", e.g. "Tabağı çek", "Bugünlük menü hakkın doldu"). Write a small script in `/tmp` (Python or Deno, not in the repository) and report what it finds:

1. **Missing keys**: every key in a `tr` file exists in the same `en` and `de` file, and the other way round. List each missing key with its file.
2. **Placeholders**: the `{{name}}` placeholders of a key are the same set in all three languages; plural keys (`_one`, `_other`) exist where the Turkish has them.
3. **Not translated**: an `en` or `de` value identical to the Turkish one (ignore numbers, brand names like "Dilim AI", units), or containing Turkish letters (ç ğ ı ö ş ü İ) in `en`.
4. **Formal Turkish**: Turkish values that address the user formally (endings like "-iniz", "-ınız", "-unuz", "-ünüz", "lütfen …-in", "siz", "Sizin", imperative "-iniz"/"-ın" forms such as "Deneyin", "Seçin", "Girin", "İzin verin"). List each with its key. Decision D96 already knows the camera texts are formal (from board 75): list them anyway, marked as known.
5. **Texts written into code**: Turkish or English sentences inside `mobile/app/` and `mobile/src/` `.tsx` files that are not taken through `t(…)` (skip comments, test files, `console.*`, route names, style values, and `accessibilityLabel` values only if they come from `t`). Show file:line and the text.

Be exact: every item you report must be checked against the file (quote the value). Do not report style opinions. Run the script, look at its output, and correct the script if it reports something false.

### Report
End `build-state/h1-i18n-audit.md` with five sections (one per check above), each a list or "none", plus the script's path and how to run it.
