/**
 * The privacy notice of the web (T196), approved by the owners on 16 December 2026: `informativa.md` here is the
 * published copy of the core's `docs/privacy/informativa-web.md`, and the two change together, as one text.
 *
 * The notice is plain Markdown, and only this much of it: `# ` the title (the page's own, `noticeTitle`),
 * `## ` a section, `- ` a list item (the indented lines after it continue it), a table (`| a | b |`, its second line
 * the dashes), anything else a paragraph, its lines joined. Inside a line, `**bold**` and `` `code` ``. What is not
 * understood is drawn as written, as text: nothing of the notice is ever dropped.
 */
import notice from './informativa.md?raw';

export type Inline = { kind: 'text' | 'bold' | 'code'; text: string };

export type Block =
  | { kind: 'section'; id: string; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] };

/** `## 6. Cookie e memoria del browser` → `sezione-6`; a heading with no number by its words. */
export function sectionId(heading: string): string {
  const number = /^(\d+)\./.exec(heading);
  if (number) return `sezione-${number[1]}`;
  return heading
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

const isTableLine = (line: string) => line.trim().startsWith('|');
const isRule = (line: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(line.trim());

export function parseNotice(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') {
      i += 1;
    } else if (line.startsWith('# ')) {
      i += 1;
    } else if (line.startsWith('## ')) {
      const text = line.slice(3).trim();
      blocks.push({ kind: 'section', id: sectionId(text), text });
      i += 1;
    } else if (isTableLine(line) && i + 1 < lines.length && isRule(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableLine(lines[i])) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      blocks.push({ kind: 'table', head, rows });
    } else if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].startsWith('- ') || (items.length > 0 && /^\s+\S/.test(lines[i])))) {
        if (lines[i].startsWith('- ')) items.push(lines[i].slice(2).trim());
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i += 1;
      }
      blocks.push({ kind: 'list', items });
    } else {
      const parts: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].startsWith('#') &&
        !lines[i].startsWith('- ') &&
        !isTableLine(lines[i])
      ) {
        parts.push(lines[i].trim());
        i += 1;
      }
      // A line that opens no block it can read (`### x`, a `|` with no rule under it) is a paragraph of its own, as
      // written: never dropped, and never a loop that does not move on.
      if (parts.length === 0) {
        parts.push(lines[i].trim());
        i += 1;
      }
      blocks.push({ kind: 'paragraph', text: parts.join(' ') });
    }
  }
  return blocks;
}

/** `**bold**` and `` `code` ``; the rest is text, an unmatched mark included. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const pattern = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) out.push({ kind: 'text', text: text.slice(last, match.index) });
    out.push(match[1] !== undefined ? { kind: 'bold', text: match[1] } : { kind: 'code', text: match[2] });
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

/** The notice's date line («Versione del …»), shown under the title. */
export function noticeVersion(markdown: string = notice): string | null {
  return /^Versione del [^\n]+$/m.exec(markdown.replace(/\r\n?/g, '\n'))?.[0]?.trim() ?? null;
}

/** The notice's own title, its `# ` line: the page's heading. */
export function noticeTitle(markdown: string = notice): string {
  return /^# (.+)$/m.exec(markdown.replace(/\r\n?/g, '\n'))?.[1].trim() ?? 'Informativa privacy';
}

export const NOTICE_BLOCKS: Block[] = parseNotice(notice).filter(
  (block) => !(block.kind === 'paragraph' && block.text === noticeVersion()),
);
export const NOTICE_MARKDOWN = notice;
