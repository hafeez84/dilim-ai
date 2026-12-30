// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { parseLegal } from './legalDoc.ts';
import { LEGAL_DOCS, LEGAL_TEXTS } from './legalTexts.ts';

Deno.test('legalTexts.ts is legal/<lang>/*.md as it is now (run python3 scripts/legal_texts.py)', () => {
  for (const lang of ['tr', 'en', 'de'] as const) {
    for (const doc of LEGAL_DOCS) {
      const file = Deno.readTextFileSync(new URL(`../../../legal/${lang}/${doc}.md`, import.meta.url));
      deepEqual(LEGAL_TEXTS[lang][doc] === file, true, `${lang}/${doc}.md differs`);
    }
  }
});

Deno.test('parseLegal: headings, paragraphs, list items with their next lines, bold, tables', () => {
  const md = [
    '# Başlık',
    '',
    'Sürüm: 2026-12-30. Bu metin',
    'iki satırdır.',
    '',
    '## 1. Bölüm',
    '',
    '- Birinci madde',
    '  devam eder.',
    '- **Kalın** ve düz.',
    '',
    '| Veri | Örnek |',
    '|---|---|',
    '| Konum | yalnızca il |',
  ].join('\n');
  deepEqual(parseLegal(md), [
    { kind: 'p', spans: [{ text: 'Sürüm: 2026-12-30. Bu metin iki satırdır.', bold: false }] },
    { kind: 'h2', text: '1. Bölüm' },
    { kind: 'li', spans: [{ text: 'Birinci madde devam eder.', bold: false }] },
    { kind: 'li', spans: [{ text: 'Kalın', bold: true }, { text: ' ve düz.', bold: false }] },
    { kind: 'row', title: [{ text: 'Konum', bold: false }], cells: [{ label: 'Örnek', spans: [{ text: 'yalnızca il', bold: false }] }] },
  ]);
});

Deno.test('parseLegal: every text has no Markdown left over that the screen would show raw', () => {
  for (const lang of ['tr', 'en', 'de'] as const) {
    for (const doc of LEGAL_DOCS) {
      for (const block of parseLegal(LEGAL_TEXTS[lang][doc])) {
        const texts = block.kind === 'h2' ? [block.text] : (block.kind === 'row' ? [...block.title, ...block.cells.flatMap((c) => c.spans)] : block.spans).map((s) => s.text);
        for (const text of texts) deepEqual(/\*\*|`|^#|^\||^- /.test(text), false, `${lang}/${doc}: ${text}`);
      }
    }
  }
});
