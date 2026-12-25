import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { FileDown, Quote, X } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import type { MenuItem } from '../../ui/MenuButton';
import { RECITALS_LABEL, RecitalsOpener } from '../recitals/RecitalsCommand';
import { actHeading } from '../../../utils/sources';
import { hasRecitals } from '../../../utils/sources/recital';
import { actIdentity } from '../../../utils/normaMeta';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import { useVariante } from '../../../spike/variante';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import type { ArticleData } from '../../../types';
import type { BesideRef } from '../../../utils/practice';
import { ArticleTabContent } from '../search/ArticleTabContent';
import { DecisionEntryView } from '../decisions/DecisionEntryView';
import { DecisionSearchTabView } from '../decisions/DecisionSearchTabView';
import { subjectOf, titleOf, type Subject } from './practiceView';
import { useDossierItemId } from './inDossier';
import { closePracticeWindow } from './practiceSwitch';
import { retryRowText, useRowText } from './useRowText';
import { RowTextStatus } from './RowTextStatus';
import { ActHeadSlotsContext, type ActHeadSlots } from './actHeadSlots';
import { WindowCommands } from './WindowCommands';
import { useHostDossier } from './readingHost';
import { useWindowPanel } from './windowPanel';

/** The bar of practices floats over the results area (`fixed bottom-6`): a window's scrolling body
 *  keeps the same bottom padding as the column (spec §3.4). */
const BODY_PADDING_BOTTOM = 'pb-[calc(var(--practice-bar-height,3.75rem)+2.25rem)]';

/** A norm cited in a window's text: `askerId` is the window, which the cited article opens beside. */
type OnCrossReference = (articleNumber: string, normaData: ArticleData['norma_data'], askerId?: string) => void;

export interface ReadingWindowProps {
  /** The practice the window belongs to: it finds the subject there and, as `findHostId`, is the
   *  id the find window knows the window's text by (spec §6.6). */
  practiceId: string;
  besideRef: BesideRef;
  onCrossReference: OnCrossReference;
  /** The window ends at the page's right edge, under Layout's full-screen toggle: its header leaves
   *  that corner free, so the × is never under or touching it. */
  clearTopRight?: boolean;
  /** «Esporta PDF della norma» of the window's row of commands (an article's window on the «lettura pulita»). */
  onViewPdf?: (urn: string) => void;
}

/** The window's row of commands is drawn by the window itself, never hosted by the article's bar: a text still coming,
 *  failed or gone from the table must keep its «Chiudi la finestra». */
const NO_FRONT = { act: '', identity: '' };
const NO_HOST = () => undefined;

/**
 * A light window beside the practice's table (spec §4.1): a header with the title and «Chiudi», a
 * scrolling body, and the body of its kind. Closing it leaves the subject in the table (D7). It
 * fills the column its row gives it.
 */
export function ReadingWindow({ practiceId, besideRef, onCrossReference, clearTopRight = false, onViewPdf }: ReadingWindowProps) {
  const practice = useAppStore((s) => s.practices.find((p) => p.id === practiceId));
  const subject = subjectOf(practice, besideRef);
  const title = titleOf(subject);

  // Asked for again (a link, the way back), the window takes focus: one request, taken atomically
  // (gotcha 14), so a second invocation finds nothing.
  const sectionRef = useRef<HTMLElement>(null);
  const focusRequested = useAppStore((s) => s.windowFocusRequest === besideRef.id);
  const takeFocusRequest = useAppStore((s) => s.takeWindowFocusRequest);
  useEffect(() => {
    if (focusRequested && takeFocusRequest(besideRef.id)) sectionRef.current?.focus({ preventScroll: true }); // the window is already on screen: the page stays where it is
  }, [focusRequested, takeFocusRequest, besideRef.id]);

  // «Lettura pulita» (ramo banco): an article's window has the single reading's row of commands in place of its title bar.
  const variante = useVariante();
  const isDesktop = useIsDesktop();
  const hostDossier = useHostDossier();
  const act = useAppStore((s) => (subject?.kind === 'article' ? s.practices.find((p) => p.id === practiceId)?.acts.find((a) => a.id === subject.actId) : undefined));
  const banco = variante === 'b' && isDesktop && !hostDossier && subject?.kind === 'article' && act !== undefined;
  // The window the shared panel follows is the one pressed or focused last (`ReadingRow`).
  const panel = useWindowPanel();
  // The darker edge says «the panel follows this window»: none without a panel drawn.
  const active = banco && panel?.host != null && panel.activeId === besideRef.id;
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const [toolsSlot, setToolsSlot] = useState<HTMLElement | null>(null);
  // The act over the text and, under it, since when the text is in force: a window's row of commands has room for neither.
  const [headStatus, setHeadStatus] = useState<HTMLElement | null>(null);
  // The act's own commands (R5, G-812): entries of the article's «Altre azioni», as on the act's sheet.
  const openRecitals = useRef<(() => void) | null>(null);
  const norma = act?.norma;
  const actItems = useMemo<MenuItem[]>(() => (norma ? [
    ...(hasRecitals(norma) ? [{ label: RECITALS_LABEL, icon: Quote, onSelect: () => openRecitals.current?.(), separatorBefore: true }] : []),
    ...(norma.urn && onViewPdf ? [{ label: 'Esporta PDF della norma', icon: FileDown, onSelect: () => onViewPdf(norma.urn as string), separatorBefore: !hasRecitals(norma) }] : []),
  ] : []), [norma, onViewPdf]);
  const slots = useMemo<ActHeadSlots | null>(
    // The window draws the act's line itself, over the text (below): `front` unused, `bar` null.
    () => (banco ? { status: statusSlot, headStatus, setHeadStatus: NO_HOST, front: NO_FRONT, tools: toolsSlot, actItems, bar: null, hostBar: NO_HOST } : null),
    [banco, statusSlot, headStatus, toolsSlot, actItems],
  );

  const window_ = (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-label={title}
      data-testid="reading-window"
      data-window-id={besideRef.id}
      data-active={active ? '' : undefined}
      onPointerDownCapture={banco ? () => panel?.activate(besideRef.id) : undefined}
      onFocusCapture={banco ? () => panel?.activate(besideRef.id) : undefined}
      className={cn(
        'flex h-full focus:outline-none min-w-0 flex-col overflow-hidden rounded-lg border shadow-sm border-slate-200 bg-card dark:border-slate-700 dark:bg-slate-800',
        banco && 'practice-act',
      )}
    >
      {banco && subject?.kind === 'article' && act ? (
        <WindowCommands
          practiceId={practiceId}
          besideRef={besideRef}
          act={act}
          article={subject.article}
          title={title}
          setStatusSlot={setStatusSlot}
          setToolsSlot={setToolsSlot}
        />
      ) : (
        <header
          data-reading-window-header
          // The window's handle: the arrows go to the next window, Alt and the arrows move it, a drag places it (`WindowStrip`).
          tabIndex={0}
          role="group"
          aria-label={`${title}: frecce per passare alla finestra accanto, Alt e frecce per spostarla`}
          className={cn(
            'flex min-h-[44px] flex-shrink-0 cursor-grab items-center gap-2 border-b border-slate-100 px-3 py-1 focus-visible:outline focus-visible:outline-[1.5px] focus-visible:-outline-offset-2 focus-visible:outline-(--focus-line) dark:border-slate-700',
            clearTopRight && 'md:pr-12',
          )}
        >
          <h3 title={title} data-page-title="" className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
            {title}
          </h3>
          <IconButton
            // The last one brings the overview back through the passage (L-62); the focus goes to what is left.
            onClick={() => closePracticeWindow(practiceId, besideRef)}
            aria-label={`Chiudi la finestra ${title}`}
            title="Chiudi la finestra"
            icon={<X aria-hidden />}
            className="shrink-0"
          />
        </header>
      )}
      <ScrollArea data-reading-window-body className="flex-1" viewClassName={cn('pt-3', banco ? 'px-[var(--banco-inset,0.75rem)]' : 'px-3', BODY_PADDING_BOTTOM)} label="Scorrimento del testo">
        {banco && norma && (
          <header data-window-act="" className="mb-2 max-w-reading">
            <p className="flex flex-wrap gap-x-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <span>{actHeading(norma)}</span>
              {/\d/.test(actIdentity(norma)) && actIdentity(norma) !== actHeading(norma) && <span className="font-medium normal-case tracking-normal">{actIdentity(norma)}</span>}
            </p>
            <div ref={setHeadStatus} className="flex min-w-0 flex-wrap items-center text-sm text-slate-600 empty:hidden dark:text-slate-400" />
          </header>
        )}
        <ReadingWindowBody practiceId={practiceId} besideRef={besideRef} subject={subject} onCrossReference={onCrossReference} hostTitle={title} />
      </ScrollArea>
    </section>
  );
  if (!banco) return window_;
  // The sheet's rules (`banco.css`) are keyed on an overview's act: the window is one, for them.
  return (
    <ActHeadSlotsContext.Provider value={slots}>
      {norma && <RecitalsOpener act={norma} openRef={openRecitals} />}
      <div data-layout="overview" data-banco-window="" className="h-full min-w-0">{window_}</div>
    </ActHeadSlotsContext.Provider>
  );
}

interface ReadingWindowBodyProps extends Omit<ReadingWindowProps, 'clearTopRight'> {
  subject: Subject | null;
  /** The host's title bar (a window's): a topic search whose heading would say the same draws none. */
  hostTitle?: string;
}

// The body by kind. A window reads under its own id (its way back, its focus); the find window
// knows its text by its practice (`findHostId`), so «Questa pratica» searches it. The phone's
// full-screen reader draws the same body (`ReadingFullScreen`).
export function ReadingWindowBody({ practiceId, besideRef, subject, onCrossReference, hostTitle }: ReadingWindowBodyProps) {
  const articleKey = besideRef.kind === 'article' ? besideRef.articleKey : '';
  const actId = subject?.kind === 'article' ? subject.actId : '';
  const textState = useRowText(practiceId, actId, subject?.kind === 'article' ? subject.article : undefined, true);
  // In a dossier's «Lettura» (LC58): the entry read, for what an application proposed on it and its notes.
  const dossierItemId = useDossierItemId(practiceId, subject?.kind === 'article' ? { norma: subject.article.norma_data }
    : subject?.kind === 'decision' ? { decisionId: subject.decisionId } : undefined);
  const readingOrigin = useMemo(
    () => ({ tabId: besideRef.id, blockId: actId, articleKey }),
    [besideRef.id, actId, articleKey],
  );

  // A norm cited in this window's text opens beside it: the window asks.
  const onCited = useCallback<NonNullable<ComponentProps<typeof ArticleTabContent>['onCrossReferenceNavigate']>>(
    (articleNumber, normaData) => onCrossReference(articleNumber, normaData, besideRef.id),
    [onCrossReference, besideRef.id],
  );

  if (!subject) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Questo testo non è più sul tavolo.</p>;
  }
  if (subject.kind === 'article') {
    const { article } = subject;
    if (textState) return <RowTextStatus state={textState} reason={article.error} onRetry={() => retryRowText(practiceId, actId, article)} />;
    return (
      <ArticleTabContent
        data={subject.article}
        onCrossReferenceNavigate={onCited}
        readingOrigin={readingOrigin}
        findHostId={practiceId}
        variant="beside"
        dossierItemId={dossierItemId}
      />
    );
  }
  if (subject.kind === 'decision') {
    return (
      <DecisionEntryView
        practiceId={practiceId}
        decisionId={subject.decisionId}
        reference={subject.reference}
        hostId={besideRef.id}
        findHostId={practiceId}
        dossierItemId={dossierItemId}
      />
    );
  }
  return <DecisionSearchTabView tabId={besideRef.id} query={subject.query} hostTitle={hostTitle} />;
}
