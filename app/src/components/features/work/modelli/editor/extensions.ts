import { Extension, InputRule, mergeAttributes, Node, type AnyExtension } from '@tiptap/core';
import { Bold } from '@tiptap/extension-bold';
import { Document } from '@tiptap/extension-document';
import { HardBreak } from '@tiptap/extension-hard-break';
import { Italic } from '@tiptap/extension-italic';
import { BulletList, ListItem, ListKeymap, OrderedList } from '@tiptap/extension-list';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Text } from '@tiptap/extension-text';
import { Underline } from '@tiptap/extension-underline';
import { UndoRedo } from '@tiptap/extensions';
import type { TemplateFieldInfo } from '../../../../../types/workTemplates';
import { ALIGNS, PARAGRAPH_CLASS, STYLES } from '../templateLook';

/**
 * The editor's schema: the nodes of the core's tree (`body.ts` there) and no other, so what is pasted keeps only what a
 * template can hold. A field and a question are whole: moved and deleted as one letter.
 */
const StyledParagraph = Paragraph.extend({
  addAttributes() {
    return {
      style: {
        default: 'text',
        parseHTML: (element: HTMLElement) => (/^H1$/.test(element.tagName) ? 'title' : /^H[2-6]$/.test(element.tagName) ? 'subtitle' : STYLES.some((s) => s.id === element.dataset.style) ? element.dataset.style : 'text'),
        renderHTML: (attributes: Record<string, unknown>) => ({ 'data-style': attributes.style, class: PARAGRAPH_CLASS[attributes.style as keyof typeof PARAGRAPH_CLASS] }),
      },
      align: {
        default: null,
        parseHTML: (element: HTMLElement) => (ALIGNS.some((a) => a.id === element.style.textAlign) ? element.style.textAlign : null),
        renderHTML: (attributes: Record<string, unknown>) => (attributes.align ? { style: `text-align:${String(attributes.align)}` } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'p' }, ...[1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}` }))];
  },
});

const CHIP = 'rounded border px-1 py-0.5 text-[0.9em]';
export const FIELD_CHIP = `${CHIP} border-primary-300 bg-primary-50 text-primary-900 dark:border-primary-700 dark:bg-primary-950 dark:text-primary-100`;
export const ASK_CHIP = `${CHIP} border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100`;

const fieldNode = (fields: readonly TemplateFieldInfo[]) => {
  const label = (name: string) => fields.find((field) => field.name === name)?.label ?? name;
  return Node.create({
    name: 'field',
    group: 'inline',
    inline: true,
    atom: true,
    addAttributes: () => ({ name: { default: '', parseHTML: (element: HTMLElement) => element.dataset.field ?? '', renderHTML: () => ({}) } }),
    // A field copied from another editor's window is read back only if the list has it.
    parseHTML: () => [{ tag: 'span[data-field]', getAttrs: (element) => (fields.some((field) => field.name === (element as HTMLElement).dataset.field) ? null : false) }],
    renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-field': node.attrs.name, class: FIELD_CHIP }), label(String(node.attrs.name))],
    renderText: ({ node }) => `{{${String(node.attrs.name)}}}`,
    /** `{{cliente.nome}}` typed whole becomes the field. */
    addInputRules() {
      return [new InputRule({
        find: /\{\{([a-z_]+(?:\.[a-z_]+)?)\}\}$/,
        handler: ({ state, range, match }) => {
          if (fields.some((field) => field.name === match[1])) state.tr.replaceWith(range.from, range.to, this.type.create({ name: match[1] }));
        },
      })];
    },
  });
};

const Ask = Node.create({
  name: 'ask',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    label: { default: '', parseHTML: (element: HTMLElement) => (element.dataset.ask ?? '').slice(0, 80), renderHTML: () => ({}) },
    long: { default: false, parseHTML: (element: HTMLElement) => element.dataset.long === 'true', renderHTML: () => ({}) },
  }),
  parseHTML: () => [{ tag: 'span[data-ask]', getAttrs: (element) => ((element as HTMLElement).dataset.ask?.trim() ? null : false) }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-ask': node.attrs.label, 'data-long': String(node.attrs.long), class: ASK_CHIP }), `${String(node.attrs.label)} ?`],
  renderText: ({ node }) => `{{?${String(node.attrs.label)}}}`,
});

const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  parseHTML: () => [{ tag: 'div[data-page-break]' }],
  renderHTML: () => ['div', { 'data-page-break': '', class: 'my-4 border-t border-dashed border-slate-400 text-center text-xs text-slate-600 dark:text-slate-400' }, 'Nuova pagina'],
});

/** Three levels of list, as the core's schema: Tab does not go deeper. */
const ThreeLevels = Extension.create({
  name: 'threeLevels',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => {
        const { $from } = editor.state.selection;
        const depth = Array.from({ length: $from.depth + 1 }, (_, at) => $from.node(at).type.name).filter((name) => name === 'listItem').length;
        // At the third level the key is taken and nothing moves; elsewhere the list's own, or the page's.
        return depth >= 3;
      },
    };
  },
});

export const templateExtensions = (fields: readonly TemplateFieldInfo[]): AnyExtension[] => [
  Document, Text, StyledParagraph, Bold, Italic, Underline, HardBreak, UndoRedo,
  BulletList.configure({ HTMLAttributes: { class: 'my-2 list-disc pl-6' } }),
  OrderedList.configure({ HTMLAttributes: { class: 'my-2 list-decimal pl-6' } }),
  ListItem.extend({ content: 'paragraph (paragraph | bulletList | orderedList)*' }),
  ListKeymap, ThreeLevels,
  Table.configure({ resizable: false, HTMLAttributes: { class: 'my-3 w-full table-fixed border-collapse' } }),
  TableRow,
  TableHeader.extend({ content: 'paragraph+' }).configure({ HTMLAttributes: { class: 'border border-slate-400 p-2 text-left align-top font-semibold' } }),
  TableCell.extend({ content: 'paragraph+' }).configure({ HTMLAttributes: { class: 'border border-slate-400 p-2 align-top' } }),
  fieldNode(fields), Ask, PageBreak,
];
