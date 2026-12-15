import { useId, useMemo, type ReactNode, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Expand } from '../../ui/Expand';

export interface MarginVoiceProps {
  /** Names it for the stylesheet and the tests (`data-margin-voice`) and in the session's memory of what is open. */
  id: string;
  /** Its title, in the reader's serif: «Giurisprudenza», «Le tue note». */
  title: string;
  /** How much it holds, beside its title (zero too: «nothing yet»); absent for a voice that is a fact, not a list. */
  count?: number;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}

const stay = () => {};

/**
 * A voice of «A margine» (R4, G-811): what stands beside a source's text is one column of voices, one under the other,
 * never tabs — behind a tab a voice with nothing in it is found empty only once it is opened. Each voice says how much
 * it holds beside its title and opens and closes on its own (the accordion pattern: the heading holds the toggle).
 * Closed, what it draws stays drawn, hidden (`Expand`, `keepMounted`): a note half written, a list already read, the
 * glosses' own place.
 */
export function MarginVoice({ id, title, count, open, onToggle, children }: MarginVoiceProps) {
  const panelId = useId();
  // Opening, the focus stays where it is: on the heading pressed, or in the text when a sign or a tool asked for the
  // voice (a note's field then takes the caret by itself). And the page does not move: whoever asks for a voice from
  // elsewhere brings it into view.
  const focusWhereItIs = useMemo<RefObject<HTMLElement | null>>(() => ({
    get current() { return document.activeElement instanceof HTMLElement ? document.activeElement : null; },
  }), []);
  return (
    <section data-margin-voice={id} className="border-t border-slate-200 first:border-t-0 dark:border-slate-800">
      <h3>
        {/* bare-button: the voice's heading, the accordion's whole row (its title, its count, the chevron). */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          // The count is read with the title («Glosse, 3»); nothing, or none, the title alone.
          aria-label={count ? `${title}, ${count}` : undefined}
          onClick={() => onToggle(!open)}
          className="group/voice flex min-h-[44px] w-full items-baseline gap-2 rounded-sm py-2.5 text-left lg:min-h-0"
        >
          <span className="min-w-0 flex-1 font-serif text-lg font-medium leading-[22px] text-slate-900 decoration-slate-300 underline-offset-[3px] group-hover/voice:underline dark:text-slate-50 dark:decoration-slate-700">
            {title}
          </span>
          {count !== undefined && (
            <span aria-hidden className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">{count}</span>
          )}
          <ChevronDown
            size={14}
            aria-hidden
            className={cn('shrink-0 self-center text-slate-500 transition-transform duration-(--dur-pop) dark:text-slate-400', open && 'rotate-180')}
          />
        </button>
      </h3>
      <Expand id={panelId} open={open} keepMounted initialFocusRef={focusWhereItIs} reveal={stay}>
        <div data-margin-voice-body="" className="pb-3.5 text-[13px] leading-[19px] text-slate-600 dark:text-slate-400">{children}</div>
      </Expand>
    </section>
  );
}
