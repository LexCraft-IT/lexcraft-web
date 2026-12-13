import type { JSONContent } from '@tiptap/core';
import type { TemplateInline, TemplateList, TemplateMark, TemplateParagraph, TemplateTable, TemplateText } from '../../../../../types/workTemplates';

/**
 * A template's text between the core's tree (`TemplateText`) and the editor's document. Pure. What the editor holds beyond
 * the tree cannot be: its schema (`extensions.ts`) has the same nodes and no other.
 */
type Json = JSONContent;

const toInline = (node: TemplateInline): Json => {
  if (node.type === 'break') return { type: 'hardBreak' };
  const marks = node.marks?.length ? { marks: node.marks.map((type) => ({ type })) } : {};
  if (node.type === 'text') return { type: 'text', text: node.text, ...marks };
  if (node.type === 'field') return { type: 'field', attrs: { name: node.name }, ...marks };
  return { type: 'ask', attrs: { label: node.label, long: node.long === true }, ...marks };
};
const toParagraph = (paragraph: TemplateParagraph): Json => {
  // ProseMirror has no empty text node.
  const content = paragraph.content.filter((node) => node.type !== 'text' || node.text !== '').map(toInline);
  return { type: 'paragraph', attrs: { style: paragraph.style, align: paragraph.align ?? null }, ...(content.length ? { content } : {}) };
};
const EMPTY: TemplateParagraph = { type: 'paragraph', style: 'text', content: [] };
const toList = (list: TemplateList): Json => ({
  type: list.ordered ? 'orderedList' : 'bulletList',
  content: list.items.map((item) => {
    // The editor's item starts with a paragraph.
    const blocks = item.content[0]?.type === 'paragraph' ? item.content : [EMPTY, ...item.content];
    return { type: 'listItem', content: blocks.map((block) => (block.type === 'list' ? toList(block) : toParagraph(block))) };
  }),
});
const toTable = (table: TemplateTable): Json => ({
  type: 'table',
  content: table.rows.map((row, at) => ({ type: 'tableRow', content: row.map((cell) => ({ type: at === 0 && table.headerRow ? 'tableHeader' : 'tableCell', content: cell.map(toParagraph) })) })),
});

export function toEditor(text: TemplateText): Json {
  return {
    type: 'doc',
    content: text.content.map((block) => (block.type === 'paragraph' ? toParagraph(block) : block.type === 'list' ? toList(block) : block.type === 'table' ? toTable(block) : { type: 'pageBreak' })),
  };
}

const MARKS: readonly string[] = ['bold', 'italic', 'underline'];
const fromInline = (node: Json): TemplateInline[] => {
  if (node.type === 'hardBreak') return [{ type: 'break' }];
  const used = (node.marks ?? []).map((mark) => mark.type).filter((type) => MARKS.includes(type)) as TemplateMark[];
  const marks = used.length ? { marks: used } : {};
  if (node.type === 'text') return [{ type: 'text', text: node.text ?? '', ...marks }];
  if (node.type === 'field') return [{ type: 'field', name: String(node.attrs?.name ?? ''), ...marks }];
  if (node.type === 'ask') return [{ type: 'ask', label: String(node.attrs?.label ?? ''), ...(node.attrs?.long ? { long: true } : {}), ...marks }];
  return [];
};
const fromParagraph = (node: Json): TemplateParagraph => ({
  type: 'paragraph',
  style: (node.attrs?.style ?? 'text') as TemplateParagraph['style'],
  ...(node.attrs?.align ? { align: node.attrs.align as NonNullable<TemplateParagraph['align']> } : {}),
  content: (node.content ?? []).flatMap(fromInline),
});
const isList = (node: Json) => node.type === 'bulletList' || node.type === 'orderedList';
const fromList = (node: Json): TemplateList => ({
  type: 'list',
  ordered: node.type === 'orderedList',
  items: (node.content ?? []).map((item) => ({ content: (item.content ?? []).map((block) => (isList(block) ? fromList(block) : fromParagraph(block))) })),
});
function fromTable(node: Json): TemplateTable {
  const rows = (node.content ?? []).map((row) => (row.content ?? []).map((cell) => (cell.content ?? []).map(fromParagraph)));
  // A table pasted with merged cells comes with short rows: filled, since every row has as many cells.
  const width = Math.max(1, ...rows.map((row) => row.length));
  const first = node.content?.[0]?.content ?? [];
  return { type: 'table', headerRow: first.length > 0 && first.every((cell) => cell.type === 'tableHeader'), rows: rows.map((row) => [...row, ...Array.from({ length: width - row.length }, () => [EMPTY])]) };
}

export function fromEditor(doc: Json): TemplateText {
  return {
    schemaVersion: 1,
    content: (doc.content ?? []).map((block) => (isList(block) ? fromList(block) : block.type === 'table' ? fromTable(block) : block.type === 'pageBreak' ? { type: 'pageBreak' as const } : fromParagraph(block))),
  };
}

export const EMPTY_TEXT: TemplateText = { schemaVersion: 1, content: [EMPTY] };
