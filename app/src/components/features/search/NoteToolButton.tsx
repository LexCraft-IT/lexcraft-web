import { useCallback } from 'react';
import { MessageSquarePlus, StickyNote } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import type { NoteKind } from '../../../utils/inkTargets';
import { cn } from '../../../lib/utils';
import { TOOL_PRESSED } from './toolbarToggle';
import { readAtPress, takeAtPress, useReadingToolLife } from './readingToolLife';

export interface NoteToolButtonProps {
  /** The look of the bar's buttons, given to each half. */
  triggerClassName?: string;
  /** Classes for the wrapper, the row's flex item. */
  className?: string;
  /** Where the menu opened, when the kinds were a menu: kept for the callers, no longer read (Luca 28-11). */
  placement?: 'below' | 'above' | 'auto';
  /**
   * Whether the reader has discussions with colleagues (the article, the decision): the menu offers «Glossa» beside
   * «Nota personale». Without, the button is the toggle alone, and the tool writes personal notes.
   */
  gloss?: boolean;
  /** Each kind's word beside its icon, «Nota» and «Glossa», where the bar has room for words (from `beside`; R5, G-812). */
  labelled?: boolean;
  /**
   * Why it cannot be used now (a past text takes no note): the tools stay in their place, off, and their tooltip says
   * why (F22: they used to go without a word).
   */
  lockedReason?: string;
}

/** The kinds as the menu and the button name them, and each one's word in a bar that has words. */
const KINDS: Record<NoteKind, { name: string; description: string; word: string }> = {
  note: { name: 'Nota personale', description: 'La vedi solo tu, accanto al testo', word: 'Nota' },
  gloss: { name: 'Glossa', description: 'Una discussione con i colleghi sul passo', word: 'Glossa' },
};

/**
 * The note tool (A4, spec `2026-11-03-a4-highlighter-and-notes-design` §6), a word processor's split button beside the
 * highlighter. The left half is the tool: with words selected in a reading text it opens the editor of a note on them at
 * once; with nothing selected it turns the tool on (`aria-pressed`) — which turns the highlighter off, one tool at a
 * time —, and every selection then opens the editor as it is released, until it is pressed again or Esc. The right half,
 * where the reader has discussions, chooses what the tool writes: «Nota personale», or «Glossa» (the discussion's
 * composer); chosen with words selected, it opens that editor on them, else it turns the tool on with it. Its press
 * keeps the selection: it is read as the press starts. What it writes is the session's.
 */
export function NoteToolButton({ triggerClassName, className, gloss: glossHere = false, labelled = false, lockedReason }: NoteToolButtonProps) {
  // Not in the desktop app: there the tool writes personal notes only (G-850), and a button that says «Glossa, una
  // discussione con i colleghi» would name something else than what it does. A gloss is «Discuti con i colleghi»'s.
  const gloss = !useInDesktopApp() && glossHere;
  const on = useAppStore((s) => s.readingTool === 'note');
  const chosen = useAppStore((s) => s.noteToolKind);
  const setReadingTool = useAppStore((s) => s.setReadingTool);
  const setNoteToolKind = useAppStore((s) => s.setNoteToolKind);
  const turnOff = useCallback(() => setReadingTool(null), [setReadingTool]);
  useReadingToolLife('note', on, turnOff);
  // A gloss where the reader has none is a personal note.
  const kind: NoteKind = gloss ? chosen : 'note';

  const press = () => {
    const selected = takeAtPress();
    if (on) setReadingTool(null);
    else if (selected?.note) selected.note(kind);
    else setReadingTool('note');
  };

  // One toggle a kind (Luca 28-11: «metti direttamente il toggle glossa», no menu): pressed is the tool on with that kind.
  const pressKind = (next: NoteKind) => {
    const selected = takeAtPress();
    if (on && kind === next) {
      setReadingTool(null);
      return;
    }
    setNoteToolKind(next);
    if (selected?.note) selected.note(next);
    else setReadingTool('note');
  };
  const toggle = (k: NoteKind) => {
    const label = `Strumento nota (${KINDS[k].name.toLowerCase()})`;
    const pressed = on && kind === k && !lockedReason;
    const hint = lockedReason
      ? `${label}: ${lockedReason}`
      : pressed
        ? `${label}: acceso. Premi per spegnerlo, o Esc`
        : `${label}: ${KINDS[k].description.toLowerCase()}. Con del testo selezionato la apre su quelle parole; senza, accende lo strumento`;
    // The note's own sheet, as its lists and its marks draw it; the gloss is a comment one adds for the others.
    const Icon = k === 'gloss' ? MessageSquarePlus : StickyNote;
    return (
      // bare-button: a tool of the reading bars, in the bar's own look (`triggerClassName`: `Button`'s quiet in the article's).
      <button
        key={k}
        type="button"
        aria-pressed={lockedReason ? undefined : pressed}
        aria-label={label}
        title={hint}
        disabled={Boolean(lockedReason)}
        onPointerDown={readAtPress}
        // The selection stays where it is: the button never takes it (nor the focus) from the text.
        onMouseDown={(event) => event.preventDefault()}
        // It never reaches the card it sits in (a dossier's row).
        onClick={(event) => { event.stopPropagation(); if (gloss) pressKind(k); else press(); }}
        // 44 px wide on a phone whatever the bar's padding; a bar that keeps 44 px at every width says so in its classes.
        className={cn(
          'inline-flex min-w-[44px] items-center justify-center rounded-md transition-colors focus-visible:outline-none md:min-w-0',
          triggerClassName,
          pressed && TOOL_PRESSED,
        )}
      >
        <Icon size={16} aria-hidden />
        {/* Its word, where the bar has room for words: the name stays the tool's whole one (`aria-label`). */}
        {labelled && !lockedReason && <span aria-hidden data-tool-word="" className="hidden beside:inline">{KINDS[k].word}</span>}
      </button>
    );
  };
  return (
    <div role="group" aria-label="Strumento nota" className={cn('flex items-center', className)}>
      {toggle('note')}
      {gloss && toggle('gloss')}
    </div>
  );
}