import { useId, useState } from 'react';
import { AlertCircle, Copy, ExternalLink, FolderPlus, Link2, Loader2, MoreHorizontal, RotateCw, Search } from 'lucide-react';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { SkeletonText } from '../../ui/Skeleton';
import { Toast, type ToastProps } from '../../ui/Toast';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { cn } from '../../../lib/utils';
import { PAGE_TITLE } from '../../layout/PageFrame';
import type { DecisionIdentity, DecisionReference, FetchDecisionAnswer, FoundDecision } from '../../../types/decisions';
import {
  decisionPath,
  describeNotice,
  formatDecisionCitation,
  decisionHeadingParts,
  formatDecisionHeading,
  formatDecisionShort,
  httpsUrl,
  notFoundMessage,
} from '../../../utils/decisionLinks';
import { hasDecisionText } from '../../../utils/decisionText';
import { eduLanguageName, isEduCourt } from '../../../utils/eduCourt';
import { sourceDownMessage } from '../../../utils/officialSource';
import { formatDateItalianLong, withPreposition } from '../../../utils/dateUtils';
import { AddToDossierPopover } from '../dossier/AddToDossierPopover';
import { sentenzaFromDecision } from '../dossier/dossierUtils';
import { useHostDossier } from '../practice/readingHost';
import { addToThisDossier } from '../practice/inDossier';
import { useDecisionDownloads } from './useDecisionDownloads';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import { HomonymChoice } from './HomonymChoice';
import { SourceFailureActions } from './SourceFailureActions';
import { DecisionAnchorsWithoutText } from './DecisionAnchorsWithoutText';
import { DecisionTextView } from './DecisionTextView';
import { DecisionCardContext } from './decisionCardContext';
import { useVariante } from '../../../spike/variante';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { ConnectOnlinePanel } from '../../../features/onlineAccess/ConnectOnlinePanel';
import { ONLINE_SIGN_IN_FONTE } from '../../../services/localOnline';
import { useDossierWords } from '../../../hooks/useDossierWords';

export interface DecisionViewProps {
  /** null while the decision is being fetched */
  answer: FetchDecisionAnswer | null;
  reference: DecisionReference;
  onRetry: () => void;
  onChooseCandidate: (identity: DecisionIdentity) => void;
  onOpenPalette: () => void;
  /** Extra buttons beside the decision's own actions. */
  actions?: React.ReactNode;
  /** Replaces the plain text (the reading surface, later). */
  textSlot?: React.ReactNode;
  /** Beside the reader's anchors when the decision was found without its text (general discussions). */
  noTextSlot?: React.ReactNode;
  /**
   * `heading`: the decision named in full over it, an h4 (the practice's name is an h3). `line`: a host whose row already
   * names it (the dossier, D7a) — the same words as a quiet line of details, never a second, heavier title.
   */
  title?: 'heading' | 'line';
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
      <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

type ShowToast = (message: string, type: ToastProps['type']) => void;

/** A link to a decision that a plain click handles in place; a modified click (ctrl, meta, shift,
 *  middle button) is left to the browser, so it opens in a new browser tab as a link should. */
function DecisionChoice({ identity, onChoose, className, children }: {
  identity: DecisionIdentity;
  onChoose: (identity: DecisionIdentity) => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={decisionPath(identity)}
      className={className}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onChoose(identity);
      }}
    >
      {children}
    </a>
  );
}

function FoundView({ answer, onToast, actions, textSlot, noTextSlot, title = 'heading' }: {
  answer: FoundDecision;
  onToast: ShowToast;
  actions?: React.ReactNode;
  textSlot?: React.ReactNode;
  noTextSlot?: React.ReactNode;
  title?: 'heading' | 'line';
}) {
  const heading = decisionHeadingParts(answer.identita, answer.attributi);
  // The court's line describes the title: focused after a choice, the decision is said with its court and section.
  const courtId = useId();
  // The source's own page, only ever over https: the address comes from our server, built on fixed
  // bases, so this is defence in depth.
  const sourceUrl = httpsUrl(answer.fonte.url);
  const [adding, setAdding] = useState(false);
  const words = useDossierWords();
  // In a dossier's «Lettura» (LC55): «Aggiungi a questo dossier», no choice of dossier.
  const hostDossier = useHostDossier();
  // Spike (scrivania), variant B: with a reading surface to draw it, the card is the first tab of the panel beside the text.
  const variante = useVariante();
  const desktop = useIsDesktop();
  const hasText = hasDecisionText(answer.testo);
  // the ECtHR's text is English or French: said in Italian above it, and told to the browser around it
  const originalLanguage = isEduCourt(answer.identita.corte) ? eduLanguageName(answer.attributi.lingua_testo) : null;
  const cardInPanel = variante === 'b' && desktop && hasText && textSlot !== undefined;

  const copy = async (text: string, done: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(done, 'success');
    } catch (error) {
      // no clipboard (a page that is not secure, an old browser), or the browser refused
      console.error(`copying the ${what} failed`, error);
      onToast('Copia non riuscita', 'error');
    }
  };

  const downloads = useDecisionDownloads(answer, answer.identita);
  const moreItems: MenuItem[] = [
    { label: 'Copia citazione', icon: Copy, onSelect: () => { void copy(formatDecisionCitation(answer.identita, answer.attributi), 'Citazione copiata', 'citation'); } },
    { label: 'Copia collegamento', icon: Link2, onSelect: () => { void copy(window.location.origin + decisionPath(answer.identita), 'Collegamento copiato', 'link'); } },
    ...downloads.items.map((item, i) => (i === 0 ? { ...item, separatorBefore: true } : item)),
  ];

  const card = (
      <div data-spike-dechead="" className="space-y-5">
      {/* h4: the practice's name is an h3 and the acts' titles are h4 too; a line of details where the host's row names
          the decision (`title`). Focusable by script, so an entry that takes over from one merged into it can put the
          reader's focus on the decision. */}
      {title === 'line' ? (
        <p data-decision-heading className="text-sm text-slate-600 dark:text-slate-400">
          {formatDecisionHeading(answer.identita, answer.attributi)}
        </p>
      ) : (
        // The frontispiece (R6, G-813), as an article's: the court and its section over the title, the decision's name
        // in large, what follows it (the days, the parties, the ECLI) under a rule. The whole citation stays in the
        // window's frame and in «Copia citazione».
        <header data-decision-front="" className="space-y-1.5">
          <p id={courtId} data-decision-court className="flex flex-wrap gap-x-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>{heading.court}</span>
            {heading.section && <span className="font-medium normal-case tracking-normal">{heading.section}</span>}
          </p>
          {/* h4: the practice's name is an h3 and the acts' titles are h4 too. Focusable by script, so an entry that
              takes over from one merged into it can put the reader's focus on the decision. */}
          <h4 tabIndex={-1} data-decision-heading aria-describedby={courtId} className={cn('rounded focus:outline-none', PAGE_TITLE)}>
            {heading.title}
          </h4>
          {heading.after.length > 0 && (
            <p data-decision-state className="border-t border-slate-200 pt-2 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
              {capitalised(heading.after.join(' · '))}
            </p>
          )}
        </header>
      )}
      {answer.avvisi.map((notice, i) => (
        <Alert key={i}>{describeNotice(notice, answer.attributi)}</Alert>
      ))}
      {/* The ECtHR: the Court's own text, in one of its two official languages; no translation is shown. */}
      {originalLanguage && hasText && (
        <p data-decision-language className="text-sm text-slate-600 dark:text-slate-400">
          Testo originale in {originalLanguage}. La Corte pubblica le sentenze in inglese o in francese: qui non sono riprodotte traduzioni.
        </p>
      )}
      {/* The commands (R6, as the article's bar): the dossier in words, the rest in «Altre azioni» — the citation, the
          link, the downloads; the source's own copy, last, for every court (collaudo F25). */}
      <div data-spike-decactions="" className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          // 14 px in a dossier's «Lettura», as its rows' commands (the tests of 16-11): `md`; 12 elsewhere: `sm`.
          size={hostDossier ? 'md' : 'sm'}
          icon={<FolderPlus size={16} />}
          className={TOUCH_TARGET_RESPONSIVE}
          aria-expanded={hostDossier ? undefined : adding}
          onClick={() => (hostDossier
            ? addToThisDossier(hostDossier.id, { sentenza: sentenzaFromDecision(answer.identita, answer.attributi) }, onToast, 'Aggiunta')
            : setAdding(true))}
        >
          {hostDossier ? `Aggiungi a ${words.this}` : words.add}
        </Button>
        <MenuButton label="Altre azioni sulla decisione" title="Altre azioni" align="left" triggerClassName={cn(buttonClassName('secondary', 'sm'), TOUCH_TARGET_RESPONSIVE)} items={moreItems}>
          {/* A PDF being written or fetched: the menu is closed by then, so its trigger says it. */}
          {downloads.writing || downloads.busy
            ? <Loader2 size={16} className="animate-spin" aria-hidden />
            : <MoreHorizontal size={16} aria-hidden />}
        </MenuButton>
        <span aria-live="polite" className="sr-only">{downloads.writing || downloads.busy ? 'Preparazione del PDF…' : ''}</span>
        {/* The source's own page stays a link (a new tab, a middle click), only ever over https (`httpsUrl`). */}
        {sourceUrl && (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className={`${buttonClassName('secondary', 'sm')} ${TOUCH_TARGET_RESPONSIVE}`}>
            <ExternalLink size={16} aria-hidden /> Apri sulla fonte
          </a>
        )}
        {actions}
      </div>
      {downloads.message && <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">{downloads.message}</p>}
      {/* «Aggiungi alla pratica» opens under the commands, in the page (LC125, L-73). The item keeps the identity and
          the citation computed from what it keeps (source convention, Q9), never the text. */}
      <AddToDossierPopover
        isOpen={adding}
        onClose={() => setAdding(false)}
        sentenza={sentenzaFromDecision(answer.identita, answer.attributi)}
        onAdded={(_dossierId, title) => onToast(`Aggiunta a «${title}»`, 'success')}
        onDuplicate={(title) => onToast(`Già presente in «${title}»`, 'info')}
      />
      </div>
  );

  return (
    <article data-spike-decision="" data-card-in-panel={cardInPanel ? '' : undefined} className="space-y-5">
      {/* Spike (scrivania): the heading and the commands are one value (`card`), so a trial layout can place them. */}
      {!cardInPanel && card}
      {/* Found without its text: the notice above says so, no empty block is drawn, and the reader's
          notes and highlights on it are listed instead of dropped. */}
      {hasText
        ? (
          <DecisionCardContext.Provider value={cardInPanel ? card : null}>
            {originalLanguage
              // an element around the text, no character of it (root rule 23): the language for a screen reader
              ? <div lang={answer.attributi.lingua_testo}>{textSlot ?? <DecisionTextView testo={answer.testo} />}</div>
              : textSlot ?? <DecisionTextView testo={answer.testo} />}
          </DecisionCardContext.Provider>
        )
        : (
          <>
            {noTextSlot}
            <DecisionAnchorsWithoutText identity={answer.identita} />
          </>
        )}
      {/* The page carries no licence line; the Corte costituzionale's PDF does (owner, 8 Oct
          2026): fonte.licenza stays in the data and goes into that footer. */}
      <footer className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Fonte: {answer.fonte.nome}
        {/* the Court asks that the source be acknowledged so (its «Copyright and Disclaimer») */}
        {isEduCourt(answer.identita.corte) && ' · © ECHR-CEDH'}
      </footer>
    </article>
  );
}

/**
 * Who did not answer, in the page's words. `quota`: the limit of requests. `rete`: the request never
 * reached our server. `risposta <status>`: something answered that was not the route (the ingress, the
 * login gate or the framework: a 502 while VisuaLex's Python service is down). Those are ours, and are
 * never blamed on the source; only the name of a source (`cassazione`, `corte_costituzionale`) is.
 */
function unreachableMessage(fonte: string, retryAt?: string, suspended?: boolean): string {
  if (fonte === 'quota') return 'Hai raggiunto il limite di richieste: riprova tra un minuto.';
  if (fonte === 'rete') return 'Il server non ha risposto: controlla la connessione e riprova.';
  if (fonte.startsWith('risposta ')) return 'Il servizio non ha risposto correttamente: riprova tra poco.';
  return sourceDownMessage(fonte, retryAt, suspended);
}

/** «depositata il …» opening a line: «Depositata il …». */
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The body of a decision, wherever it is drawn: a row, a window or the phone's reader. */

export function DecisionView({
  answer, reference, onRetry, onChooseCandidate, onOpenPalette, actions, textSlot, noTextSlot, title,
}: DecisionViewProps) {
  const [toast, setToast] = useState<{ message: string; type: ToastProps['type'] } | null>(null);

  const retry = (
    <div className="mt-2">
      <Button variant="secondary" size="sm" icon={<RotateCw size={16} />} className={TOUCH_TARGET_RESPONSIVE} onClick={onRetry}>
        Riprova
      </Button>
    </div>
  );

  let body: React.ReactNode;
  if (!answer) {
    // the status is announced on its own: inside an aria-busy container it would not be
    body = (
      <div>
        <p className="sr-only" role="status">Caricamento della decisione…</p>
        <SkeletonText lines={8} />
      </div>
    );
  } else if (answer.esito === 'trovata') {
    body = (
      <FoundView
        answer={answer}
        onToast={(message, type) => setToast({ message, type })}
        actions={actions}
        textSlot={textSlot}
        noTextSlot={noTextSlot}
        title={title}
      />
    );
  } else if (answer.esito === 'ambigua') {
    body = (
      <HomonymChoice title={formatDecisionShort(answer.candidati[0].identita)} candidates={answer.candidati} onChoose={onChooseCandidate} />
    );
  } else if (answer.esito === 'non_trovata') {
    body = (
      <Alert>
        <p>{notFoundMessage(answer, reference)}</p>
        {answer.suggerimento && isEduCourt(answer.suggerimento.corte) && answer.suggerimento.data && (
          <p className="mt-1">
            Su questo ricorso la Corte ha pronunciato una sola sentenza, in un'altra data:{' '}
            <DecisionChoice identity={answer.suggerimento} onChoose={onChooseCandidate} className="font-medium underline">
              sentenza {withPreposition('del', formatDateItalianLong(answer.suggerimento.data))}
            </DecisionChoice>.
          </p>
        )}
        {answer.suggerimento && !isEduCourt(answer.suggerimento.corte) && (
          <p className="mt-1">
            Per le decisioni penali il numero segue l'anno di deposito: prova{' '}
            <DecisionChoice identity={answer.suggerimento} onChoose={onChooseCandidate} className="font-medium underline">
              n. {answer.suggerimento.numero}/{answer.suggerimento.anno}
            </DecisionChoice>.
          </p>
        )}
      </Alert>
    );
  } else if (answer.esito === 'fonte_non_raggiungibile' && answer.fonte === ONLINE_SIGN_IN_FONTE) {
    // The desktop app, not signed in to LexCraft online (G-659): the panel that signs in, then reads again.
    body = <ConnectOnlinePanel className="p-3" onConnected={onRetry} />;
  } else if (answer.esito === 'fonte_non_raggiungibile') {
    // Our own failures (the limit of requests, the network, an answer that was not the route's) are
    // told apart from a source that is silent, and never blamed on it (`unreachableMessage`). A source
    // that is silent includes a Corte costituzionale copy that could not be refreshed and lacks the
    // number: it confirms, it never denies.
    body = (
      <Alert>
        <p>{unreachableMessage(answer.fonte, answer.riprova_alle, answer.sospesa)}</p>
        <SourceFailureActions fonte={answer.fonte} onRetry={answer.sospesa ? undefined : onRetry} />
      </Alert>
    );
  } else if (answer.esito === 'errore_interno') {
    body = (
      <Alert>
        <p>Errore imprevisto: non è stato possibile caricare la decisione.</p>
        {retry}
      </Alert>
    );
  } else {
    // richiesta_non_valida: the route refused the request; its reasons, and the search to start over
    body = (
      <Alert>
        <p>La citazione non indica una sentenza leggibile: {Object.values(answer.errori).join('; ')}.</p>
        <div className="mt-2">
          <Button variant="secondary" size="sm" icon={<Search size={16} />} className={TOUCH_TARGET_RESPONSIVE} onClick={onOpenPalette}>
            Cerca nella barra di ricerca
          </Button>
        </div>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {body}
      {toast && <Toast message={toast.message} type={toast.type} isVisible onClose={() => setToast(null)} />}
    </div>
  );
}
