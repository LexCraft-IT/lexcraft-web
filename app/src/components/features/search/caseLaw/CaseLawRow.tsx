import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ExternalLink, FolderPlus } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { TOUCH_TARGET_RESPONSIVE } from '../../../../constants/interactions';
import { Button } from '../../../ui/Button';
import { Expand } from '../../../ui/Expand';
import { formatDateItalianLong, formatDateItalianShort } from '../../../../utils/dateUtils';
import { useVariante } from '../../../../spike/variante';
import { DECISION_PAGE_AVAILABLE, formatDecisionShort, linkableDecisionPath, type LooseDecisionRef } from '../../../../utils/decisionLinks';
import type { ReadingBackEntry } from '../../../../utils/readingBackStack';
import { DecisionLink } from '../../decisions/DecisionLink';
import { useAddToDossier, useHeldInLabel } from '../../dossier/addFromResult';
import { HeldInMark } from '../../dossier/HeldInMark';
import type { DossierSentenzaData } from '../../../../types';
import { useCaseLawReader } from './caseLawReaderContext';

/** Where the browser cannot measure (nothing is laid out yet), a text longer than this is cut. */
const UNMEASURED_LONG_TEXT = 240;

interface CaseLawRowProps {
  /** The decision the row is about: its estremi are a link that opens beside the article. */
  decision?: LooseDecisionRef | null;
  /** The estremi as a source writes them; the decision's short label when there is a decision. */
  label?: string;
  /** Added after the estremi: «n. 10/2020» of an authority we do not link. */
  detail?: string;
  /** Names the court for the chip's colour («Cass. civ.»); defaults to the label. */
  authority?: string | null;
  /** The exact deposit or decision day (`YYYY-MM-DD`) when known... */
  date?: string | null;
  /** ...else the year. */
  year?: number | null;
  /** The date as the caller words it («Ordinanza depositata il 1 settembre 2026»); replaces `date` and `year` in the text. */
  whenLabel?: string | null;
  /** The source, as a small label. */
  source?: string;
  badges?: string[];
  /** A line under the estremi: where the text comes from (a review's provenance). */
  context?: ReactNode;
  /** A page outside VisuaLex the estremi open (a new tab), when no reader of ours holds the decision. */
  externalHref?: string;
  /** Said beside an external link, so the reader knows where it goes («su EUR-Lex»). */
  externalNote?: string;
  /** Where the decision opens beside (a practice or one of its windows) and the way back. */
  besideId?: string;
  backEntry?: ReadingBackEntry;
  /** The short text (a massima, a passage, a fragment), cut at three lines with «Mostra tutto». */
  children?: ReactNode;
  /** Under the text: the decisions a passage cites, the source's credit. */
  footer?: ReactNode;
  /** The decision as a dossier keeps it (LC59): the row says «Aggiungi al dossier» and which dossiers hold it. */
  dossierItem?: DossierSentenzaData;
  /** `index` (the default): a line of an index, the day in a column. `margin`: «A margine»'s 272 px column, the name
   *  on a line of its own, «kind · day» under it, the passage at most three lines, no day column and no action. */
  layout?: 'index' | 'margin';
}

/** Whether a text cut at three lines is longer than they hold. */
function overflowsCut(el: HTMLElement): boolean {
  // nothing laid out (hidden, or no layout engine): a long text is taken to overflow
  if (el.clientHeight === 0) return (el.textContent ?? '').length > UNMEASURED_LONG_TEXT;
  return el.scrollHeight > el.clientHeight + 1;
}

function ClampedText({ children, small = false }: { children: ReactNode; small?: boolean }) {
  const textId = useId();
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  // Measured while cut and again when the width changes; once opened the answer is kept, so «Mostra meno» stays.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    setOverflows(overflowsCut(el));
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setOverflows(overflowsCut(el)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, children]);

  return (
    <>
      {/* Always open: «Mostra tutto» and «Mostra meno» change the text's height, which `Expand` follows on the
          island's timing instead of jumping (LC113). */}
      <Expand open>
        <p ref={ref} id={textId} className={cn('mt-[3px] max-w-[46rem] text-pretty font-sans text-ink-600 dark:text-ink-400', small ? 'text-[12.5px]/[18px]' : 'text-[13px]/[19px]', !expanded && 'line-clamp-3')}>
          {children}
        </p>
      </Expand>
      {overflows && (
        <Button type="button" variant="link" aria-expanded={expanded} aria-controls={textId} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Mostra meno' : 'Mostra tutto'}
        </Button>
      )}
    </>
  );
}

/** The kind of decision a caller's date words say («Ordinanza depositata il …» → «ordinanza»), or ''. */
function kindFrom(whenLabel: string | null | undefined): string {
  const m = /^(sentenza|ordinanza|decreto|decisione|parere|provvedimento|delibera|conclusioni)\b/i.exec(whenLabel?.trim() ?? '');
  return m ? m[1].toLowerCase() : '';
}

/** The name of a decision in a row: EB Garamond in ink, underlined under the pointer (rifinitura 2, «righe d'indice»). */
const NAME = cn(
  'font-serif text-lg/[23px] text-ink-900 dark:text-ink-50',
  'decoration-ink-300 decoration-1 underline-offset-[3px] hover:underline group-focus-within/caserow:underline dark:decoration-ink-600',
  TOUCH_TARGET_RESPONSIVE, 'inline-flex items-center',
);

/**
 * The one row of case law under an article (case-law section spec, D3), whatever the source: the
 * decision's estremi as a link that opens beside, the day when known else the year, a short text,
 * the source as a small label. The Massimario's passages, the Cassazione's hits and the Court of
 * Justice's judgments all draw it, so they read alike. Draws an `<li>`: the caller owns the `<ul>`.
 *
 * Rifinitura 2 (T184, «I risultati si leggono come un indice»): a line of an index. The day in a column of its own,
 * the name in EB Garamond, the kind of decision beside it, the passage found under it; the action at the right end,
 * shown under the pointer or the keyboard (always on a touch screen). On a phone the day goes over the name.
 */
export function CaseLawRow({
  decision, label, detail, authority, date, year, whenLabel, source, badges, context, externalHref, externalNote, besideId, backEntry, children, footer, dossierItem, layout = 'index',
}: CaseLawRowProps) {
  const target = useMemo(() => (dossierItem ? { sentenza: dossierItem } : undefined), [dossierItem]);
  const heldIn = useHeldInLabel(target);
  const adding = useAddToDossier(target);
  // Spike (scrivania), variant B: the name's preview opens under the row, in the page.
  const inlinePreview = useVariante() === 'b';
  // In the panel's tab the name opens the decision there (Luca 28-11), with «Indietro»; its source is the icon's link.
  const read = useCaseLawReader();
  const estremi = label ?? (decision ? formatDecisionShort(decision) : undefined);
  const linked = decision && DECISION_PAGE_AVAILABLE && linkableDecisionPath(decision) !== null ? decision : null;
  const when = whenLabel ?? (date ? formatDateItalianLong(date) : year ? String(year) : null);
  const day = date ? formatDateItalianShort(date) : '';
  const shownDay = day || (year ? String(year) : '');
  const kind = kindFrom(whenLabel);

  if (layout === 'margin') {
    const nameText = estremi ?? '';
    const nameClass = 'font-serif text-[16.5px]/[21px] text-ink-900 decoration-ink-300 decoration-1 underline-offset-[3px] hover:underline dark:text-ink-50 dark:decoration-ink-600';
    return (
      <li data-spike-caserow="" data-layout="margin" className="py-2.5">
        {linked ? (
          <DecisionLink to={linked} besideId={besideId} backEntry={backEntry} inlinePreview={inlinePreview} className={cn(nameClass, 'block')}>{nameText}</DecisionLink>
        ) : read && estremi ? (
          // bare-button: the name opens the decision in the panel's tab, as in the index's row.
          <button type="button" onClick={() => read({ label: estremi, authority, decision: linked, date, when, detail, badges, source, externalHref, text: children })} className={cn(nameClass, 'block text-left')}>{nameText}</button>
        ) : externalHref ? (
          <a href={externalHref} target="_blank" rel="noopener noreferrer" className={cn(nameClass, 'block')}>{nameText}</a>
        ) : (
          <span className="block font-serif text-[16.5px]/[21px] text-ink-900 dark:text-ink-50">{nameText}</span>
        )}
        <p className="font-sans text-xs/[17px] text-ink-500 dark:text-ink-400">
          {[kind, day || (year ? String(year) : '')].filter(Boolean).join(' · ') || when}
        </p>
        {context}
        {children !== undefined && children !== null && <ClampedText small>{children}</ClampedText>}
        {footer}
      </li>
    );
  }

  return (
    <li
      data-spike-caserow=""
      className={cn(
        'group/caserow relative grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 pb-[11px] pt-2.5',
        'sm:grid-cols-[6.6rem_minmax(0,1fr)_auto]',
        'hover:bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--color-ink-200)_60%,transparent)_12%,color-mix(in_oklab,var(--color-ink-200)_60%,transparent)_88%,transparent)]',
        'dark:hover:bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--color-ink-800)_60%,transparent)_12%,color-mix(in_oklab,var(--color-ink-800)_60%,transparent)_88%,transparent)]',
      )}
    >
      {shownDay ? (
        <time
          dateTime={date ?? String(year)}
          title={when ?? undefined}
          className="col-span-full whitespace-nowrap font-sans text-xs/[17px] tabular-nums text-ink-500 sm:col-span-1 sm:text-[12.5px]/[22px] dark:text-ink-400"
        >
          {shownDay}
        </time>
      ) : <span aria-hidden className="max-sm:hidden" />}
      <div className="min-w-0 font-sans text-[13px]/[19px] text-ink-600 dark:text-ink-400">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {estremi && (read ? (
            <>
              {/* bare-button: the estremi as a name that opens the decision in the tab; the link out is the icon beside it. */}
              <button
                type="button"
                onClick={() => read({ label: estremi, authority, decision: linked, date, when, detail, badges, source, externalHref, text: children })}
                className={cn(NAME, 'text-left')}
              >
                {estremi}
              </button>
              {externalHref && !(linked && source) && (
                <a
                  href={externalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Apri ${estremi}${externalNote ? ` ${externalNote}` : ''} (nuova scheda)`}
                  title={externalNote ? `Apri ${externalNote}` : 'Apri sulla fonte'}
                  className={cn('inline-flex items-center text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-50', TOUCH_TARGET_RESPONSIVE)}
                >
                  <ExternalLink size={14} aria-hidden />
                </a>
              )}
            </>
          ) : linked ? (
            <DecisionLink to={linked} besideId={besideId} backEntry={backEntry} inlinePreview={inlinePreview} className={NAME}>
              {estremi}
            </DecisionLink>
          ) : externalHref ? (
            <a href={externalHref} target="_blank" rel="noopener noreferrer" className={cn(NAME, 'gap-1')}>
              {estremi}
              {externalNote && <span className="font-sans text-xs text-ink-500 dark:text-ink-400">· {externalNote}</span>}
            </a>
          ) : (
            <span className="font-serif text-lg/[23px] text-ink-900 dark:text-ink-50">{estremi}</span>
          ))}
          {/* Spike (scrivania): the row's details in one group (`contents`), so a trial layout can move them. */}
          <span data-spike-casemeta="" className="contents">
            {kind && <span className="whitespace-nowrap text-xs text-ink-500 dark:text-ink-400">{kind}</span>}
            {detail && <span className="font-mono text-xs text-ink-500 dark:text-ink-400">{detail}</span>}
            {whenLabel && !kind && <span className="text-xs text-ink-500 dark:text-ink-400">{whenLabel}</span>}
            {whenLabel && kind && <span className="sr-only">{whenLabel}</span>}
            {badges?.map((badge) => (
              <span key={badge} className="rounded-full bg-ink-100 px-2 py-0.5 text-xs text-ink-600 dark:bg-ink-800 dark:text-ink-300">
                {badge}
              </span>
            ))}
          </span>
          {/* Spike (scrivania), the owner's requirement of 23-11: every decision read in the app, its source one click
              away on the row. Where the name opens our reader and the source has a page, the source's name is that link. */}
          {source && (linked && externalHref ? (
            <a
              data-spike-caselink=""
              href={externalHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Apri ${estremi} su ${source} (nuova scheda)`}
              className={cn('inline-flex items-center gap-1 text-xs text-ink-500 underline decoration-ink-300 underline-offset-[3px] hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-50', TOUCH_TARGET_RESPONSIVE)}
            >
              {source}
              <ExternalLink size={12} aria-hidden />
            </a>
          ) : (
            <span data-spike-casesource="" className="text-[11px] uppercase tracking-[0.06em] text-ink-500 dark:text-ink-400">{source}</span>
          ))}
          {heldIn && <HeldInMark label={heldIn} />}
        </div>
        {adding.popover}
        {context}
        {children !== undefined && children !== null && <ClampedText>{children}</ClampedText>}
        {footer}
      </div>
      {/* Named at every width but the phone's, where it is its icon: a row of case law has no «⋯» to hold it. */}
      {target ? (
        <Button
          type="button"
          variant="quiet"
          size="sm"
          onClick={adding.open}
          aria-expanded={adding.isOpen}
          aria-controls={adding.id}
          aria-label={estremi ? `Aggiungi alla pratica ${estremi}` : undefined}
          title="Aggiungi alla pratica"
          icon={<FolderPlus size={14} aria-hidden />}
          className={cn(
            '-mt-[3px] self-start gap-1 px-2 transition-opacity duration-(--dur-press)',
            '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/caserow:opacity-100 [@media(hover:hover)]:group-focus-within/caserow:opacity-100',
            adding.isOpen && '[@media(hover:hover)]:opacity-100',
          )}
        >
          <span className="max-sm:sr-only">Alla pratica</span>
        </Button>
      ) : <span aria-hidden />}
    </li>
  );
}
