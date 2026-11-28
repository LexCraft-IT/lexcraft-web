// Banco (Luca 28-11): a decision named in the panel's «Giurisprudenza» opens in the tab itself, with «‹ Indietro» to the
// list; the article stays on the left. The row asks (`useCaseLawReader`), the section holds what is open and draws it.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { useAppStore } from '../../../../store/useAppStore';
import { Button } from '../../../ui/Button';
import type { DecisionReference } from '../../../../types/decisions';
import { formatDecisionShort, linkableDecisionPath, parseDecisionPath, type LooseDecisionRef } from '../../../../utils/decisionLinks';
import { DecisionView } from '../../decisions/DecisionView';
import { useDecisionAnswer } from '../../decisions/useDecisionAnswer';
import { authorityColor } from './authorityColor';

/** What a row knows of its decision, as it hands it to the reader. */
export interface CaseLawReadItem {
  label: string;
  /** Names the court for the chip's colour. */
  authority?: string | null;
  /** The decision, when our reader can hold it (a Cassazione ruling, a judgment of the Court of Justice...). */
  decision: LooseDecisionRef | null;
  date?: string | null;
  when: string | null;
  /** The ECLI, or the number of an authority we do not read. */
  detail?: string;
  badges?: string[];
  source?: string;
  externalHref?: string;
  /** The row's own short text (a massima), shown where the decision itself cannot be loaded. */
  text?: ReactNode;
}

export const CaseLawReaderContext = createContext<((item: CaseLawReadItem) => void) | null>(null);

/** The way to open a decision in the tab: null outside the panel, where a row keeps its link and its preview. */
export const useCaseLawReader = () => useContext(CaseLawReaderContext);

function referenceOf(decision: LooseDecisionRef): DecisionReference | null {
  const path = linkableDecisionPath(decision);
  if (!path) return null;
  const url = new URL(path, 'http://link.invalid');
  const [, , corte, numero, anno] = url.pathname.split('/');
  const parsed = parseDecisionPath({ corte, numero, anno }, url.searchParams);
  return parsed.ok ? parsed.reference : null;
}

/** The decision's own text and commands, as the decision's reader draws them, fetched through the session's cache. */
function LoadedDecision({ reference }: { reference: DecisionReference }) {
  const openPaletteWith = useAppStore((s) => s.openCommandPaletteWith);
  const { current, answer, retry, chooseCandidate } = useDecisionAnswer(reference);
  return (
    <DecisionView
      answer={answer}
      reference={current}
      onRetry={retry}
      onChooseCandidate={chooseCandidate}
      onOpenPalette={() => openPaletteWith(formatDecisionShort(current))}
      title="line"
    />
  );
}

export function CaseLawReading({ item, onBack }: { item: CaseLawReadItem; onBack: () => void }) {
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus({ preventScroll: true }), [item]);
  const reference = item.decision ? referenceOf(item.decision) : null;
  return (
    <div
      data-spike-caseread=""
      role="region"
      aria-label={item.label}
      className="space-y-3 py-2"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        onBack();
      }}
    >
      <Button ref={backRef} type="button" variant="quiet" size="sm" icon={<ChevronLeft size={14} aria-hidden />} onClick={onBack} className="gap-1 px-2">
        Indietro
      </Button>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn('rounded px-2 py-0.5 text-xs font-medium', authorityColor(item.authority ?? item.label))}>{item.label}</span>
        {item.detail && <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{item.detail}</span>}
        {item.when && <time dateTime={item.date ?? undefined} className="text-sm text-slate-500 dark:text-slate-400">{item.when}</time>}
        {item.badges?.map((badge) => (
          <span key={badge} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{badge}</span>
        ))}
      </div>
      {reference ? <LoadedDecision reference={reference} /> : (
        <>
          {item.text !== undefined && item.text !== null && (
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{item.text}</p>
          )}
          {item.externalHref && (
            <a
              href={item.externalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary-700 hover:underline dark:text-primary-300"
            >
              <ExternalLink size={14} aria-hidden /> Apri sulla fonte{item.source ? ` (${item.source})` : ''}
            </a>
          )}
        </>
      )}
    </div>
  );
}
