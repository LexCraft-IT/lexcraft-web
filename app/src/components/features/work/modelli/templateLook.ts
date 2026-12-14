import { cn } from '../../../../lib/utils';
import type { TemplateParagraph } from '../../../../types/workTemplates';
import { SHEET_TEXT } from '../editor/sheet';

/** How a template's paragraphs look on the page: in the editor and in the preview alike. The Word file has its own styles. */
export const STYLES: ReadonlyArray<{ id: TemplateParagraph['style']; label: string }> = [
  { id: 'text', label: 'Testo' },
  { id: 'title', label: 'Titolo' },
  { id: 'subtitle', label: 'Sottotitolo' },
  { id: 'heading', label: 'Intestazione dell’atto' },
  { id: 'quote', label: 'Citazione' },
  { id: 'signature', label: 'Firma' },
];
export const ALIGNS = [
  { id: 'left', label: 'A sinistra' },
  { id: 'center', label: 'Al centro' },
  { id: 'right', label: 'A destra' },
  { id: 'justify', label: 'Giustificato' },
] as const;
export const PARAGRAPH_CLASS: Record<TemplateParagraph['style'], string> = {
  text: 'my-2',
  title: 'my-4 text-center font-bold',
  subtitle: 'mb-2 mt-4 font-bold',
  heading: 'my-2 text-center font-bold uppercase',
  quote: 'my-2 px-8 italic',
  signature: 'mb-2 mt-4 text-right',
};
/** The sheet a template is shown on where it is only read: the editor's paper and letters (`editor/sheet`), white in the dark too. */
export const SHEET = cn('bg-white text-stone-900', SHEET_TEXT);

export const NOT_APPROVED = 'Da approvare: non ancora riletto da un avvocato di LexCraft.';
