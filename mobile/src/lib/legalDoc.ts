// The Markdown of legal/<lang>/*.md as the legal route shows it (board 182, D160 (3)). Only what the
// texts use: one title (`# `, shown as the screen's own title, so left out here), section headings
// (`## `), paragraphs, list items (`- `, their next lines indented), **bold**, and tables, which a
// phone shows as one block per row: the first cell as its title, the others under their headings.

export type Span = { text: string; bold: boolean };
export type Block =
  | { kind: 'h2'; text: string }
  | { kind: 'p'; spans: Span[] }
  | { kind: 'li'; spans: Span[] }
  | { kind: 'row'; title: Span[]; cells: { label: string; spans: Span[] }[] };

/** `**bold**` and plain text, in order; a `code` mark (a file name in the translations) shows as plain text. */
export function spans(text: string): Span[] {
  return text
    .replace(/`([^`]*)`/g, '$1')
    .split(/\*\*(.+?)\*\*/)
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((s) => s.text !== '');
}

const cellsOf = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function parseLegal(md: string): Block[] {
  const blocks: Block[] = [];
  let lines: string[] = []; // the paragraph or list item being read
  let item = false;
  let header: string[] | null = null; // the table being read
  const flush = () => {
    if (lines.length) blocks.push({ kind: item ? 'li' : 'p', spans: spans(lines.join(' ')) });
    lines = [];
    item = false;
  };
  for (const raw of md.split('\n')) {
    const line = raw.trimEnd();
    if (line.startsWith('|')) {
      flush();
      const cells = cellsOf(line);
      if (!header) header = cells;
      else if (!cells.every((c) => /^-+$/.test(c))) {
        blocks.push({ kind: 'row', title: spans(cells[0] ?? ''), cells: cells.slice(1).map((c, i) => ({ label: header?.[i + 1] ?? '', spans: spans(c) })) });
      }
      continue;
    }
    header = null;
    if (line === '' || line.startsWith('# ')) flush();
    else if (line.startsWith('## ')) {
      flush();
      blocks.push({ kind: 'h2', text: line.slice(3).trim() });
    } else if (line.startsWith('- ')) {
      flush();
      item = true;
      lines.push(line.slice(2).trim());
    } else lines.push(line.trim());
  }
  flush();
  return blocks;
}
