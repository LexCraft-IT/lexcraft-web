import type { ReactNode, Ref } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { MenuButton } from '../../ui/MenuButton';
import { Highlighter, MessageSquare, MoreHorizontal, PanelRight, Search, StickyNote } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { scrollToTopUnder } from '../../../utils/scrollParent';
import { Z_INDEX } from '../../../constants/zIndex';
import { NotesHighlightsButtons } from '../search/NotesHighlightsButtons';
import { HighlighterButton } from '../search/HighlighterButton';
import { NoteToolButton } from '../search/NoteToolButton';
import { DiscussionButton } from '../search/DiscussionButton';
import { FindInTextButton } from '../search/FindInTextButton';
import { toolbarToggleClass } from '../search/toolbarToggle';

/**
 * The decision's tools at one size (LC117): `IconButton`'s small square, 32 px from md and 44 on a phone, as the notes,
 * highlights, glosses and find buttons beside them. Icons only, nine in a row: the 32 of a tight row, not the article's 36.
 */
const TOOL = toolbarToggleClass(false);

export interface DecisionReadingToolbarProps {
  notesCount: number;
  highlightsCount: number;
  isNotesOpen: boolean;
  isHighlightsOpen: boolean;
  notesButtonRef?: Ref<HTMLButtonElement | null>;
  highlightsButtonRef?: Ref<HTMLButtonElement | null>;
  onToggleNotes: () => void;
  onToggleHighlights: () => void;
  /** The discussion button's toggle: the toolbar is drawn for a found decision, which always takes discussions. */
  onToggleDiscussion: () => void;
  isDiscussionOpen?: boolean;
  /** «Cerca nel testo», over a decision with text read in the workspace. `isFindOpen`: the floating find window is open
   *  and scoped to this tab. Without `onToggleFind` (a reading place with no tab, the dossier: the find window has no
   *  text of it to search) no button is drawn. */
  isFindOpen?: boolean;
  /** `opener`: what opened it when it is not the find button (a phone's «⋯»), where the focus goes back. */
  onToggleFind?: (wasPressed: boolean, opener?: HTMLElement | null) => void;
  findButtonRef?: Ref<HTMLButtonElement>;
  /** «Passaggi chiave» (`KeyPassagesMenu`), first in the bar when the decision has any. */
  keyPassages?: ReactNode;
  /** Spike (scrivania), variant B: «Passaggi chiave», «Note», «Evidenziazioni» and «Glosse» are the tabs of the panel
   *  beside the text, not buttons here; the bar keeps the pens and «Cerca nel testo», with its words. */
  marginInTabs?: boolean;
  /** The parts of the text (Epigrafe, Motivazione, Dispositivo), as jumps at the bar's start (R6): each brings its
   *  part to the top of the page. Two or more, else none is drawn. */
  parts?: readonly string[];
  /** «A margine» shown or not, and its switch (⌘. too): the decision's column of voices beside or above the text. */
  margin?: { shown: boolean; onToggle: () => void; shortcut?: boolean };
}

/**
 * The decision's reading toolbar: the article's own notes and highlights buttons
 * (`NotesHighlightsButtons`) in the same glass bar. `ReadingToolbar` as a whole needs an article's
 * props (quick norm, dossier, copy, export, version, compare), so only these two are drawn, with
 * the article's discussion button (`DiscussionButton`), and the decision's own «Passaggi chiave».
 */
export function DecisionReadingToolbar({
  notesCount, highlightsCount, isNotesOpen, isHighlightsOpen, notesButtonRef, highlightsButtonRef, onToggleNotes, onToggleHighlights, onToggleDiscussion, isDiscussionOpen = false,
  isFindOpen = false, onToggleFind, findButtonRef, keyPassages, marginInTabs = false, parts, margin,
}: DecisionReadingToolbarProps) {
  // A part is the text's own section (`vlx-dec-block`, its label the part's name): the jump finds it from the bar.
  const jump = (bar: HTMLElement, label: string) => {
    const text = bar.closest('[data-spike-dectext]');
    const part = [...(text?.querySelectorAll<HTMLElement>('section.vlx-dec-block') ?? [])].find((s) => s.dataset.label === label);
    if (!part) return;
    // Under the bar, which is pinned at the top of the same column: its height and its own `top`, and a little air.
    const pinnedTop = parseFloat(getComputedStyle(bar.closest<HTMLElement>('[data-pinned-head]') ?? bar).top) || 0;
    const head = bar.closest<HTMLElement>('[data-pinned-head]')?.getBoundingClientRect().height ?? 0;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    scrollToTopUnder(part, pinnedTop + head + 8, still ? 'auto' : 'smooth');
  };
  return (
    <div data-pinned-head data-spike-toolbar="decision" className={cn('glass-toolbar sticky top-0 mb-4 flex flex-wrap items-center justify-end gap-1 rounded-t-lg border border-b-2 border-slate-200/50 bg-white/80 p-2 backdrop-blur-md dark:border-slate-800/50 dark:bg-slate-900/80', Z_INDEX.sticky)}>
      {parts && parts.length > 1 && (
        // The parts first, the tools pushed to the end: one line, as the article's bar.
        <div data-decision-parts="" role="group" aria-label="Parti della decisione" className="mr-auto flex items-center gap-1">
          {parts.map((label) => (
            <Button key={label} type="button" variant="quiet" size="sm" className="h-8 px-2" onClick={(e) => jump(e.currentTarget, label)}>
              {label}
            </Button>
          ))}
        </div>
      )}
      {/* The tools, one group: beside the text it goes to the next line whole when the parts leave it no room, never a
          button alone (`scrivania.css`); elsewhere its box is not there and each wraps by itself. */}
      <div data-decision-tools="" className="contents">
      {!marginInTabs && keyPassages}
      {/* A phone has no room for them all on one line (the tests of 15-12): the spaces, the glosses and the find are
          entries of a «⋯» there, the pens stay in sight. */}
      {!marginInTabs && (
        <span className="hidden md:contents">
        <NotesHighlightsButtons
          notesCount={notesCount}
          highlightsCount={highlightsCount}
          isNotesOpen={isNotesOpen}
          isHighlightsOpen={isHighlightsOpen}
          notesButtonRef={notesButtonRef}
          highlightsButtonRef={highlightsButtonRef}
          onToggleNotes={onToggleNotes}
          onToggleHighlights={onToggleHighlights}
        />
        </span>
      )}
      {/* Spike (scrivania): the two pens in one group, as in the article's bar, so a trial layout draws them as one object. */}
      <span data-spike-pens="" className="contents">
        {/* The highlighter (H1, A4), as in the article's bar. */}
        {/* No padding in height: its icon and the ink's bar under it fill the 32 px. */}
        {/* With «A margine» beside it, the article's words: «Evidenzia», «Nota», «Glossa» (R5). The meanings' gear stays: the
            decision's bar has no «⋯» to hold «Significati dei colori…». */}
        <HighlighterButton triggerClassName={cn(TOOL, 'py-0')} labelled={marginInTabs} />
        <NoteToolButton gloss triggerClassName={TOOL} labelled={marginInTabs} />
      </span>
      {!marginInTabs && <span className="hidden md:contents"><DiscussionButton isOpen={isDiscussionOpen} onToggle={onToggleDiscussion} name="Glosse sulla decisione" /></span>}
      {onToggleFind && (
        <span className={marginInTabs ? 'contents' : 'hidden md:contents'}>
          <FindInTextButton ref={findButtonRef} isOpen={isFindOpen} onToggle={onToggleFind} labelled={marginInTabs} />
        </span>
      )}
      {!marginInTabs && (
        <span className="contents md:hidden">
          <MenuButton label="Altro sulla decisione" title="Note, evidenziazioni, glosse, cerca" triggerClassName={TOOL} items={[
            { label: notesCount ? `Le tue note (${notesCount})` : 'Le tue note', icon: StickyNote, onSelect: onToggleNotes },
            { label: highlightsCount ? `Evidenziazioni (${highlightsCount})` : 'Evidenziazioni', icon: Highlighter, onSelect: onToggleHighlights },
            { label: 'Glosse sulla decisione', icon: MessageSquare, onSelect: onToggleDiscussion },
            ...(onToggleFind ? [{ label: 'Cerca nel testo', icon: Search, onSelect: (_e: unknown, trigger: HTMLButtonElement | null) => onToggleFind(isFindOpen, trigger) }] : []),
          ]}>
            <MoreHorizontal size={18} aria-hidden />
          </MenuButton>
        </span>
      )}
      {margin && (
        // As the article's bar: the column closed and opened again (Guglielmo, 17/12: «per poter leggere meglio»).
        <IconButton
          size="sm"
          data-margin-switch=""
          onClick={margin.onToggle}
          aria-pressed={margin.shown}
          aria-label="A margine della decisione"
          aria-keyshortcuts={margin.shortcut ? 'Meta+. Control+.' : undefined}
          title={`${margin.shown ? 'Nascondi' : 'Mostra'} «A margine»${margin.shortcut ? ' (⌘.)' : ''}`}
          className="aria-pressed:bg-ink-300/70 aria-pressed:text-slate-900 dark:aria-pressed:bg-ink-700/60 dark:aria-pressed:text-white"
          icon={<PanelRight aria-hidden />}
        />
      )}
      </div>
    </div>
  );
}
