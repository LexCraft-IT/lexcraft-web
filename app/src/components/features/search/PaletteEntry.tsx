/**
 * The search menu's result as a line of an index (rifinitura 2, T184, C8): what it is (a column of small capitals),
 * its name in EB Garamond with the rubrica in italics beside it, a line of particulars, and for an article its first
 * lines under a rule — then what Enter does. «È come è fatto un repertorio: prima che cosa è, poi come si chiama,
 * poi che cosa dice.» The text is plain: nothing of a reply is drawn as HTML.
 */
import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

export function PaletteEntry({ kind, name, plain = false, rubrica, particulars, passage, action, chosen }: {
  /** What it is: «Norma», «Sentenza», «Tema». */
  kind: string;
  name: ReactNode;
  /** A sentence rather than a name («Le decisioni che citano …»): Inter, not EB Garamond. */
  plain?: boolean;
  rubrica?: string;
  particulars?: ReactNode;
  passage?: string;
  action: string;
  /** The chosen row: its key, ↵, at the end. */
  chosen?: boolean;
}) {
  return (
    <>
      <span className="col-span-full font-sans text-[11px]/4 font-semibold uppercase tracking-[0.08em] text-ink-500 md:col-span-1 md:leading-6 dark:text-ink-400">
        {kind}
      </span>
      <span className="min-w-0">
        <span className={plain
          ? 'font-sans text-[13.5px]/6 font-medium text-ink-900 dark:text-ink-50'
          : 'font-serif text-xl/6 font-medium text-ink-900 dark:text-ink-50'}
        >
          {name}
        </span>
        {rubrica && (
          <span className="block font-serif text-[17px] italic text-ink-600 md:ml-2.5 md:inline dark:text-ink-400">{rubrica}</span>
        )}
        {particulars && <span className="block font-sans text-xs/[17px] text-ink-500 dark:text-ink-400">{particulars}</span>}
        {passage && (
          <span className="mt-1.5 line-clamp-3 border-l-2 border-ink-300 pl-3 font-serif text-[16.5px]/[23px] text-ink-600 dark:border-ink-700 dark:text-ink-400">
            {passage}
          </span>
        )}
      </span>
      <span className={cn('inline-flex items-center gap-2 whitespace-nowrap font-sans text-[12.5px]/6 font-medium', chosen ? 'text-ink-900 dark:text-ink-50' : 'text-ink-600 dark:text-ink-400')}>
        {action}
        <kbd aria-hidden className={cn('min-w-[18px] rounded border border-ink-300 px-1 text-center font-sans text-[11px]/4 font-semibold text-ink-600 dark:border-ink-700 dark:text-ink-400', !chosen && 'invisible')}>↵</kbd>
      </span>
    </>
  );
}
