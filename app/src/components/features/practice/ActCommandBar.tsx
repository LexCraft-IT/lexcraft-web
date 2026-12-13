import type { ReactNode } from 'react';
import { FileDown } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { cn } from '../../../lib/utils';

export interface ActCommandBarProps {
  /** The stepper, the chips and the loading: what the caller draws at the left. */
  children: ReactNode;
  /** The places the open article's bar draws its version and its tools in (`actHeadSlots`). */
  setStatusSlot: (el: HTMLElement | null) => void;
  setToolsSlot: (el: HTMLElement | null) => void;
  /** «Esporta PDF della norma», when the act has a URN. */
  onViewPdf?: () => void;
  /** The act's other commands, before the PDF (its recitals, for an act of the Union). */
  commands?: ReactNode;
  /** The last command: «Rimuovi l'atto» in the act's sheet, «Chiudi la finestra» in a window. */
  end: { icon: ReactNode; label: string; title: string; onClick: () => void };
  /** The act's structure, drawn under the line. */
  structure?: ReactNode;
  /** The act's heading line drawn over the row (F11): its estremi and the article's version. */
  head?: ReactNode;
  /** A window's line is the header the find window keeps clear of. */
  windowHeader?: boolean;
  className?: string;
}

/**
 * «Lettura pulita» (Luca 28-11): the one row of commands over an article, shared by the act's sheet and by a window
 * beside it — the stepper (`children`), the open article's tools (drawn here by its bar), the PDF and the last command.
 */
export function ActCommandBar({ children, setStatusSlot, setToolsSlot, onViewPdf, commands, end, structure, head, windowHeader, className }: ActCommandBarProps) {
  return (
    <>
      {head}
      <div
        data-banco-bar=""
        data-in-head=""
        data-reading-window-header={windowHeader ? '' : undefined}
        className={cn('sticky top-0 flex min-h-12 min-w-0 items-center gap-3 bg-card', className)}
        style={{ zIndex: 20 }}
      >
        {children}
        {/* The open article's version, drawn here by its bar only when the panel with «Vigenza» is not beside the text.
            One line, cut where the bar is short (a window beside another): wrapped, it ran over the text (12/12); the
            chip's title says it whole. The 3 px inside keep the keyboard's focus ring uncut. */}
        <span ref={setStatusSlot} data-head-status="" className="-m-[3px] flex min-w-0 items-center overflow-hidden whitespace-nowrap p-[3px]" />
        <div ref={setToolsSlot} data-head-tools="" className="ml-auto flex shrink-0 items-center" />
        {commands}
        {onViewPdf && (
          <IconButton size="sm" onClick={onViewPdf} aria-label="Esporta PDF della norma" title="Esporta PDF della norma" icon={<FileDown aria-hidden />} />
        )}
        <IconButton size="sm" onClick={end.onClick} aria-label={end.label} title={end.title} icon={end.icon} />
      </div>
      {structure}
    </>
  );
}
