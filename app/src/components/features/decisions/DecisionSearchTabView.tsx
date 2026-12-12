import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import type { DecisionSearchQuery } from '../../../types/decisions';
import { MASK_MAX_CHARS, maskHasWords, maskLimitError, readExpertSyntax, writeExpertSyntax, type SearchMask } from '../../../utils/searchMask';
import { DecisionResultList } from './DecisionResultList';

/** The courts a topic searches by words (design 2026-12-12-case-law-search §B, core #898), each its own group (G-736). */
const COURTS: ReadonlyArray<{ id: 'cassazione' | 'corte_costituzionale' | 'giustizia_amministrativa'; name: string; limits: string }> = [
  { id: 'cassazione', name: 'Cassazione', limits: 'archivio pubblico, ultimi cinque anni' },
  { id: 'corte_costituzionale', name: 'Corte costituzionale', limits: 'dati aperti, dal 1956' },
  // core #899 (G-737): the portal's own search, the Consiglio di Stato, the C.G.A.R.S. and every TAR
  { id: 'giustizia_amministrativa', name: 'Giustizia amministrativa', limits: 'Consiglio di Stato e TAR, dal portale' },
];

/**
 * A decision search in its window (or the phone's reader): a topic, optionally narrowed to an article, searched in
 * every court that offers a search by words, one group per court (the owners' walkthrough of 12 December 2026: «Solo
 * la Cassazione, ultimi cinque anni» was not enough; G-736 «Raggruppati per corte»). Each court can be switched off.
 * «Maschera» narrows the words as a legal database does (G-738): every word, a phrase, none of these words, in a form
 * or in the expert syntax (`+parola -parola "frase"`), read in the browser into the same three fields. «Solo il tema»
 * drops the article for this copy of the view (the window's query stays as it was opened). A decision opened from a
 * list sits beside this window; a results list is not an article, so there is no way back to give it.
 */
export function DecisionSearchTabView({ tabId, query, hostTitle }: {
  tabId: string;
  query: DecisionSearchQuery;
  /** The host's title bar (a window beside): when it says what the heading would, no heading under it. A window
   *  restored from an older workspace may carry another label («Ricerca per tema»): the heading then stays. */
  hostTitle?: string;
}) {
  const formId = useId();
  const [topicOnly, setTopicOnly] = useState(false);
  const [courts, setCourts] = useState<Record<string, boolean>>({ cassazione: true, corte_costituzionale: true, giustizia_amministrativa: true });
  const [maskOpen, setMaskOpen] = useState(false);
  const [draft, setDraft] = useState<SearchMask>({});
  const [syntax, setSyntax] = useState('');
  const [mask, setMask] = useState<SearchMask | null>(null);
  const [maskError, setMaskError] = useState<string | null>(null);

  const canWiden = Boolean(query.tema && query.norma);
  const heading = query.tema ? `Tema: ${query.tema}` : query.normaLabel ?? 'Sentenze';
  // The words searched: the mask when one is applied, else the window's topic.
  const words: DecisionSearchQuery = mask ? { maschera: mask } : { tema: query.tema };
  const withArticle = !topicOnly && !mask && query.norma ? { norma: query.norma, normaLabel: query.normaLabel } : {};
  // An article narrows the Cassazione's search only: the Corte costituzionale is searched by words.
  const byWords = Boolean(mask || query.tema);

  const applyForm = (event: FormEvent) => {
    event.preventDefault();
    if (!maskHasWords(draft)) {
      setMaskError('Serve almeno una parola da trovare, non solo parole da escludere.');
      return;
    }
    const limits = maskLimitError(draft);
    if (limits) {
      setMaskError(limits);
      return;
    }
    setMaskError(null);
    setMask({ ...draft });
    setSyntax(writeExpertSyntax(draft));
  };
  const applySyntax = (event: FormEvent) => {
    event.preventDefault();
    const read = readExpertSyntax(syntax);
    if ('error' in read) {
      setMaskError(read.error);
      return;
    }
    setMaskError(null);
    setMask(read.mask);
    setDraft(read.mask);
  };
  const clearMask = () => {
    setMask(null);
    setDraft({});
    setSyntax('');
    setMaskError(null);
  };

  return (
    <div className="space-y-3">
      <header className="space-y-1">
        {/* A window's title bar already says «Tema: …»: twice read as the same title repeated (the owners'
            walkthrough, 12/12). The phone's reader is titled «Ricerca per tema» only, so it keeps this one. */}
        {hostTitle !== heading && <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{heading}</h4>}
        {query.tema && !topicOnly && !mask && query.normaLabel && (
          <p className="text-sm text-slate-600 dark:text-slate-300">e {query.normaLabel}</p>
        )}
        {mask && <p className="text-sm text-slate-600 dark:text-slate-300">Maschera: {writeExpertSyntax(mask)}</p>}
        <p className="text-xs text-slate-500 dark:text-slate-400">Le parole come sono scritte.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Corti" className="flex flex-wrap items-center gap-2">
          {COURTS.map((court) => (
            <Button
              key={court.id}
              type="button"
              size="sm"
              variant={courts[court.id] ? 'primary' : 'secondary'}
              aria-pressed={courts[court.id]}
              onClick={() => setCourts((was) => ({ ...was, [court.id]: !was[court.id] }))}
            >
              {court.name}
            </Button>
          ))}
        </div>
        {canWiden && !mask && (
          <Button variant={topicOnly ? 'primary' : 'secondary'} size="sm" aria-pressed={topicOnly} onClick={() => setTopicOnly((v) => !v)}>
            Solo il tema
          </Button>
        )}
        <Button type="button" variant="quiet" size="sm" aria-expanded={maskOpen} aria-controls={maskOpen ? formId : undefined} onClick={() => setMaskOpen((v) => !v)}>
          Maschera di ricerca
        </Button>
        {mask && (
          <Button type="button" variant="quiet" size="sm" onClick={clearMask}>
            Torna al tema
          </Button>
        )}
      </div>

      {maskOpen && (
        <div id={formId} className="space-y-3 rounded-md border border-slate-200 p-3 dark:border-slate-700">
          <form onSubmit={applyForm} className="grid gap-2 sm:grid-cols-3" aria-label="Maschera">
            <Input label="Tutte queste parole" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.tutte ?? ''} onChange={(e) => setDraft((d) => ({ ...d, tutte: e.target.value }))} />
            <Input label="Questa frase esatta" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.frase ?? ''} onChange={(e) => setDraft((d) => ({ ...d, frase: e.target.value }))} />
            <Input label="Nessuna di queste parole" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.nessuna ?? ''} onChange={(e) => setDraft((d) => ({ ...d, nessuna: e.target.value }))} />
            <div className="sm:col-span-3">
              <Button type="submit" size="sm">Cerca con la maschera</Button>
            </div>
          </form>
          <form onSubmit={applySyntax} className="flex flex-wrap items-end gap-2" aria-label="Sintassi per esperti">
            <div className="min-w-0 flex-1">
              <Input
                label="Oppure scrivila: +parola -parola &quot;frase esatta&quot;"
                value={syntax}
                aria-describedby={maskError ? `${formId}-error` : undefined}
                onChange={(e) => setSyntax(e.target.value)}
                spellCheck={false}
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">Cerca</Button>
          </form>
          {maskError && <p id={`${formId}-error`} role="alert" className="text-sm text-red-700 dark:text-red-400">{maskError}</p>}
        </div>
      )}

      {COURTS.filter((court) => courts[court.id]).map((court) => {
        // the other courts only by words: an article alone is the Cassazione's search
        if (court.id !== 'cassazione' && !byWords) return null;
        const shown: DecisionSearchQuery = court.id === 'cassazione'
          ? { ...words, ...withArticle }
          : { ...words, corte: court.id };
        return (
          <section key={court.id} aria-labelledby={`${formId}-${court.id}`} className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            <h5 id={`${formId}-${court.id}`} className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {court.name} <span className="font-normal text-slate-500 dark:text-slate-400">· {court.limits}</span>
            </h5>
            <DecisionResultList query={shown} besideId={tabId} yearsSource={`tema-${court.id}`} />
          </section>
        );
      })}
      {COURTS.every((court) => !courts[court.id]) && (
        <p className="text-sm text-slate-600 dark:text-slate-300">Scegli almeno una corte.</p>
      )}
    </div>
  );
}
