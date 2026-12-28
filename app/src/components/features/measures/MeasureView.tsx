import { useState } from 'react';
import { AlertCircle, Copy, ExternalLink, FolderPlus, Link2, MoreHorizontal, RotateCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { cn } from '../../../lib/utils';
import { SkeletonText } from '../../ui/Skeleton';
import { Toast, type ToastProps } from '../../ui/Toast';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { ConnectOnlinePanel } from '../../../features/onlineAccess/ConnectOnlinePanel';
import { ONLINE_SIGN_IN_FONTE } from '../../../services/localOnline';
import type { FetchMeasureAnswer, MeasureDocument, MeasureReference } from '../../../types/measures';
import { httpsUrl } from '../../../utils/decisionLinks';

const SOURCE_HOSTS = new Set(['www.garanteprivacy.it', 'garanteprivacy.it', 'www.consob.it', 'consob.it']);
function sourceOf(raw: string | null | undefined): string | undefined {
  const url = httpsUrl(raw);
  if (!url) return undefined;
  try {
    return SOURCE_HOSTS.has(new URL(url).hostname) ? url : undefined;
  } catch {
    return undefined;
  }
}
import {
  AUTHORITY_NAMES, foundHeading, measureAddress, measureCopyMessage, measureDay, measureHeading, saysDay, measureNotFoundMessage, measureUnreachableMessage,
} from '../../../utils/measureDisplay';
import { TextParagraphs } from '../studia/TextParagraphs';
import { AddToDossierPopover } from '../dossier/AddToDossierPopover';
import { provvedimentoFromMeasure } from '../../../utils/measureItem';
import { useDossierWords } from '../../../hooks/useDossierWords';
import { SourceFailureActions } from '../decisions/SourceFailureActions';

export interface MeasureViewProps {
  /** null while the measure is being fetched */
  answer: FetchMeasureAnswer | null;
  reference: MeasureReference;
  onRetry: () => void;
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
      <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

const LINK = `inline-flex items-center text-primary-600 hover:underline dark:text-primary-400 ${TOUCH_TARGET_RESPONSIVE}`;
const DETAIL = 'text-sm text-slate-600 dark:text-slate-400';

/** A source's title that says nothing but its kind and the day («Provvedimento del 30 marzo 2023»): the frontispiece
 *  says both. One that names its object («Ordinanza ingiunzione nei confronti di X - 30 marzo 2023») stays. */
function onlyTheDay(title: string, iso: string | undefined): boolean {
  const day = measureDay(iso);
  if (!day || !saysDay(title, iso)) return false;
  const [d, ...rest] = day.split(' ');
  const tail = rest.join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const left = title.replace(new RegExp(`(?<!\\d)${d}°?\\s+${tail}`, 'i'), '').replace(/[\s,.\-–—]+/g, ' ').trim();
  return /^(provvedimento|delibera|comunicazione|richiamo di attenzione|documento)?( del)?$/i.test(left);
}

/** What the source says about a found measure, as short lines: its kind, its days, its own title. */
function details(found: MeasureDocument): string[] {
  const { attributi } = found;
  const lines: string[] = [];
  // The source's own title, unless it only says the day the frontispiece says («Provvedimento del 30 marzo 2023»).
  if (attributi.titolo && !onlyTheDay(attributi.titolo, attributi.data ?? found.identita?.data)) lines.push(attributi.titolo);
  if (attributi.tipologia) lines.push(attributi.tipologia);
  // The day is the frontispiece's (`measureFront`, under the title): not said again here.
  const published = measureDay(attributi.data_pubblicazione);
  if (published) lines.push(`Pubblicato nel Bollettino il ${published}`);
  return lines;
}

function Found({ found, onToast }: { found: MeasureDocument; onToast: (message: string, type: ToastProps['type']) => void }) {
  // only the two authorities' own sites: the API builds the address from fixed bases, and the page keeps to them too
  const sourceUrl = sourceOf(found.fonte.url);
  const heading = foundHeading(found);
  const address = measureAddress(found.autorita, found.identita, found.attributi);
  // Only a measure with an identity is kept (a document with no day is read, never stored: design §4).
  const item = provvedimentoFromMeasure(found);
  const [adding, setAdding] = useState(false);
  const words = useDossierWords();
  const copyNotice = measureCopyMessage(found);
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
  return (
    // The page's title (`MeasurePage`) is the frontispiece; here, what the source says about the measure.
    <article className="space-y-5">
      {copyNotice && <Alert>{copyNotice}</Alert>}
      <div className="space-y-1">
        {details(found).map((line, index) => <p key={index} className={DETAIL}>{line}</p>)}
      </div>
      {/* The commands (R6, as a decision's): the dossier in words, the copies in «Altre azioni», the source a link. */}
      <div className="flex flex-wrap items-center gap-2">
        {item && (
          <Button variant="secondary" size="sm" icon={<FolderPlus size={16} />} className={TOUCH_TARGET_RESPONSIVE}
            aria-expanded={adding} onClick={() => setAdding(true)}>
            {words.add}
          </Button>
        )}
        <MenuButton label="Altre azioni sul provvedimento" title="Altre azioni" align="left" triggerClassName={cn(buttonClassName('secondary', 'sm'), TOUCH_TARGET_RESPONSIVE)} items={[
          { label: 'Copia citazione', icon: Copy, onSelect: () => { void copy(heading, 'Citazione copiata', 'citation'); } },
          ...(address ? [{ label: 'Copia collegamento', icon: Link2, onSelect: () => { void copy(window.location.origin + address, 'Collegamento copiato', 'link'); } }] : []),
        ]}>
          <MoreHorizontal size={16} aria-hidden />
        </MenuButton>
        {sourceUrl && (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm text-primary-600 hover:underline focus-visible:outline-none md:min-h-0 dark:text-primary-400">
            <ExternalLink size={16} aria-hidden /> Apri sulla fonte
          </a>
        )}
      </div>
      {/* «Aggiungi alla pratica» opens under the commands, in the page (L-73); the item keeps the identity and the citation computed from it, never the text. */}
      {item && (
        <AddToDossierPopover
          isOpen={adding}
          onClose={() => setAdding(false)}
          provvedimento={item}
          onAdded={(_dossierId, title) => onToast(`Aggiunto a «${title}»`, 'success')}
          onDuplicate={(title) => onToast(`Già presente in «${title}»`, 'info')}
        />
      )}
      {!found.identita && (
        <p className={DETAIL}>Questo documento non ha un numero né una data che lo identifichino: si legge qui, ma non si può aggiungere {words.toOne}.</p>
      )}
      {found.intestazione && (
        // The lines the portal writes above the measure: they change when the authority links a new page, so they are
        // not the measure's text (design 2026-12-12 §4).
        <details className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300">Intestazione della pagina</summary>
          <div className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <TextParagraphs body={found.intestazione} />
          </div>
        </details>
      )}
      {found.testo.testo.trim() ? (
        // The page's whole column (`width="source"`, T213): as wide as the commands and the page's heading above it, in
        // the reading type of an article or a decision from `md` (20 px), so the wide measure holds about 95 characters.
        // Under `md` as before: the reading measure, 18 px.
        <div className="max-w-reading space-y-4 font-serif text-lg leading-relaxed text-slate-900 md:max-w-none md:text-xl dark:text-slate-100">
          <TextParagraphs body={found.testo.testo} />
        </div>
      ) : (
        <Alert>La fonte non mostra il testo di questo documento: aprilo sul sito dell’autorità.</Alert>
      )}
      <footer className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Fonte: {found.fonte.nome ?? AUTHORITY_NAMES[found.autorita]}
      </footer>
    </article>
  );
}

/** The body of a measure's page: every answer of `/fetch_measure`, in Italian. */
export function MeasureView({ answer, reference, onRetry }: MeasureViewProps) {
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
        <p className="sr-only" role="status">Caricamento del provvedimento…</p>
        <SkeletonText lines={8} />
      </div>
    );
  } else if (answer.esito === 'trovata') {
    body = <Found found={answer} onToast={(message, type) => setToast({ message, type })} />;
  } else if (answer.esito === 'ambigua') {
    body = (
      <section className="space-y-3">
        <Alert>Con questi estremi esistono più provvedimenti: scegli quello citato.</Alert>
        <ul className="space-y-2">
          {answer.candidati.map((c, i) => {
            const address = measureAddress(reference.autorita, c.identita, c.attributi);
            const label = measureHeading(reference.autorita, c.identita, c.attributi);
            return (
              <li key={address ?? i}>
                {address ? <Link to={address} className={LINK}>{label}</Link> : <span>{label}</span>}
                {c.attributi.titolo && <p className={DETAIL}>{c.attributi.titolo}</p>}
              </li>
            );
          })}
        </ul>
      </section>
    );
  } else if (answer.esito === 'non_trovata') {
    body = <Alert><p>{measureNotFoundMessage(answer, reference)}</p></Alert>;
  } else if (answer.esito === 'fonte_non_raggiungibile' && answer.fonte === ONLINE_SIGN_IN_FONTE) {
    // The desktop app, not signed in to LexCraft online (G-659): the panel that signs in, then reads again.
    body = <ConnectOnlinePanel className="p-3" onConnected={onRetry} />;
  } else if (answer.esito === 'fonte_non_raggiungibile') {
    body = <Alert><p>{measureUnreachableMessage(answer.fonte, answer.riprova_alle)}</p><SourceFailureActions fonte={answer.fonte} onRetry={onRetry} /></Alert>;
  } else if (answer.esito === 'errore_interno') {
    body = <Alert><p>Errore imprevisto: non è stato possibile caricare il provvedimento.</p>{retry}</Alert>;
  } else {
    // richiesta_non_valida: the route refused the request; its reasons
    const reasons = Object.values(answer.errori ?? {});
    body = <Alert><p>L’indirizzo non indica un provvedimento leggibile{reasons.length > 0 ? `: ${reasons.join('; ')}` : ''}.</p></Alert>;
  }

  return (
    <div className="space-y-4">
      {body}
      {toast && <Toast message={toast.message} type={toast.type} isVisible onClose={() => setToast(null)} />}
    </div>
  );
}
