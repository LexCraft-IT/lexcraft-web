import type { ReactNode } from 'react';
import { IconButton } from '../../ui/IconButton';
import { cn } from '../../../lib/utils';

export interface ActCommandBarProps {
  /** The stepper, the chips and the loading: what the caller draws at the left. */
  children: ReactNode;
  /** The places the open article's bar draws its version and its tools in (`actHeadSlots`). */
  setStatusSlot: (el: HTMLElement | null) => void;
  setToolsSlot: (el: HTMLElement | null) => void;
  /** A window's «Chiudi la finestra», after the tools: a window keeps its own way out in sight. The act's sheet has
   *  none: its commands are entries of the article's «Altre azioni» (`actHeadSlots`, R5). */
  end?: { icon: ReactNode; label: string; title: string; onClick: () => void };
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
 * beside it — the stepper (`children`) and the open article's tools, drawn here by its bar; a window's «Chiudi» last.
 */
export function ActCommandBar({ children, setStatusSlot, setToolsSlot, end, structure, head, windowHeader, className }: ActCommandBarProps) {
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
        {end && <IconButton size="sm" onClick={end.onClick} aria-label={end.label} title={end.title} icon={end.icon} />}
      </div>
      {structure}
    </>
  );
}
