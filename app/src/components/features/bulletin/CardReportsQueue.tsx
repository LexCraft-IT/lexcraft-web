import { useCallback, useEffect, useRef, useState } from 'react';
import { forumModerationService } from '../../../services/forumModerationService';
import type { ReportedCard, ReportedCardBody, ReportQueueStatus, ReportReason } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { AiMark } from '../../ui/AiLabel';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { ClozeText } from '../studia/CardContent';
import { StateChip } from '../studia/StateChip';
import { FORMATO_LABEL, MATERIA_LABEL, cardTitle, formatOf, motivoNascosta, veroLabel } from '../studia/studiaLabels';
import { Pill } from './CommunityThreadView';
import { DecisionForm } from './DecisionForm';
import { ForumSpace } from './ForumSpace';
import { ONLINE_SECTION_NOTES, isOnlineSection } from '../../../services/api';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import { REPORT_REASONS, REPORT_REASON_LABEL } from './reportReasons';

const STATUS: Record<ReportQueueStatus, string> = { pending: 'Da decidere', resolved: 'Accolte', dismissed: 'Archiviate' };
const EMPTY: Record<ReportQueueStatus, string> = {
  pending: 'Nessuna scheda da decidere.',
  resolved: 'Nessuna segnalazione accolta.',
  dismissed: 'Nessuna segnalazione archiviata.',
};

const moment = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/**
 * «Schede di Learn» (`/forum/moderazione/schede`): the reports on the community's cards, one entry per card, the oldest
 * first. A subject's moderators read their subjects' cards alone; the server decides, everyone else reads a 403.
 */
export function CardReportsQueue() {
  const [status, setStatus] = useState<ReportQueueStatus>('pending');
  const [rows, setRows] = useState<ReportedCard[]>([]);
  const [page, setPage] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [trouble, setTrouble] = useState<'failed' | 'forbidden' | 'online' | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only the last read asked for is drawn.
  const asked = useRef(0);

  const load = useCallback(async (of: ReportQueueStatus, next: number) => {
    const turn = ++asked.current;
    setLoading(true);
    setTrouble(null);
    try {
      const answer = await forumModerationService.cardReports({ status: of, page: next });
      if (turn !== asked.current) return;
      setRows((prev) => (next === 1 ? answer.data : [...prev, ...answer.data.filter((one) => !prev.some((held) => held.cardId === one.cardId))]));
      setPage(answer.pagination);
    } catch (error) {
      // In the desktop app the moderation is an online section: said calmly, as the other areas say it.
      if (turn === asked.current) setTrouble(isOnlineSection(error) ? 'online' : statusOf(error) === 403 ? 'forbidden' : 'failed');
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const reads = asked;
    void load('pending', 1);
    return () => { reads.current += 1; };
  }, [load]);

  const choose = (next: ReportQueueStatus) => {
    setStatus(next);
    setRows([]);
    setSaid(null);
    void load(next, 1);
  };
  const onDecided = (what: string) => {
    setSaid(what);
    // The entry decided on leaves the list with its buttons: the focus on the list's title, not lost with them.
    heading.current?.focus({ preventScroll: true });
    void load(status, 1);
  };

  if (trouble === 'online') return <OnlineSectionNote text={ONLINE_SECTION_NOTES.moderation} />;
  if (trouble === 'forbidden') return <p className="text-sm text-slate-700 dark:text-slate-300">Questa pagina è riservata ai moderatori del Forum.</p>;
  return (
    <section aria-labelledby="card-reports-heading" aria-busy={loading}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="card-reports-heading" ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none dark:text-slate-50">Schede di Learn</h2>
        <div className="w-44">
          <Select aria-label="Stato delle segnalazioni" value={status} onChange={(event) => choose(event.target.value as ReportQueueStatus)}>
            {(Object.keys(STATUS) as ReportQueueStatus[]).map((key) => <option key={key} value={key}>{STATUS[key]}</option>)}
          </Select>
        </div>
      </div>
      <p role="status" className="mt-1 text-sm text-slate-700 dark:text-slate-300">{loading && rows.length === 0 ? 'Caricamento delle segnalazioni…' : said}</p>
      {trouble === 'failed' && (
        <div role="alert" className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
          Impossibile caricare le segnalazioni.{' '}
          <Button type="button" variant="link" onClick={() => void load(status, 1)} className="font-semibold">Riprova</Button>
        </div>
      )}
      {!loading && !trouble && rows.length === 0 && <p className="py-12 text-center font-serif text-[22px] text-slate-900 dark:text-slate-50">{EMPTY[status]}</p>}
      {rows.length > 0 && (
        <ul aria-labelledby="card-reports-heading" className="mt-3 border-t border-slate-200 dark:border-slate-800">
          {rows.map((row) => <CardRow key={row.cardId} row={row} status={status} onDecided={onDecided} />)}
        </ul>
      )}
      {rows.length > 0 && !trouble && page.page < page.pages && (
        <Button type="button" variant="secondary" onClick={() => void load(status, page.page + 1)} disabled={loading} className="mt-4 w-full">Altre segnalazioni</Button>
      )}
    </section>
  );
}

type Action = 'hide' | 'dismiss' | 'show';
const TITLE: Record<Action, string> = { hide: 'Nascondere la scheda?', dismiss: 'Archiviare le segnalazioni?', show: 'Mostrare di nuovo la scheda?' };
const CONFIRM: Record<Action, string> = { hide: 'Nascondi', dismiss: 'Archivia', show: 'Mostra di nuovo' };
const DONE: Record<Action, string> = { hide: 'Scheda nascosta.', dismiss: 'Segnalazioni archiviate.', show: 'Scheda di nuovo visibile.' };

/** What happens next, for whoever wrote the card and for everyone else: read before deciding. */
function consequences(action: Action, hidden: boolean): Array<[who: string, what: string]> {
  if (action === 'hide' && hidden) {
    // Already hidden: accepting the new reports keeps the card as it is, with its first category.
    return [
      ['Chi l’ha scritta', 'non riceve niente: la scheda resta nascosta, con la categoria che ha già.'],
      ['Gli altri', 'continuano a non vederla. Le segnalazioni risultano accolte.'],
    ];
  }
  if (action === 'hide') {
    return [
      ['Chi l’ha scritta', 'la vede ancora, tra le sue schede, con la scritta «Nascosta dai moderatori» e la categoria scelta qui. Non vede il motivo scritto sotto e non riceve una notifica.'],
      ['Gli altri', 'non la trovano più nella pagina della comunità, sotto l’articolo né nel loro ripasso.'],
    ];
  }
  if (action === 'dismiss') {
    return [
      ['Chi l’ha scritta', 'non riceve niente.'],
      ['Gli altri', hidden ? 'continuano a non vederla: resta nascosta.' : 'continuano a vederla com’è.'],
    ];
  }
  return [
    ['Chi l’ha scritta', 'la rivede senza la scritta che è nascosta.'],
    ['Gli altri', 'la ritrovano nella pagina della comunità, sotto l’articolo e nel ripasso.'],
  ];
}

/** The reason most of the reports give: the category proposed, the first reported on a tie. */
function mostGiven(row: ReportedCard): ReportReason {
  const times = (reason: ReportReason) => row.reports.filter((report) => report.motivo === reason).length;
  return [...new Set(row.reports.map((report) => report.motivo))].sort((a, b) => times(b) - times(a))[0] ?? 'altro';
}

/** The text a report keeps is the card's institute, question, answer and explanation, in that order, a blank line between. */
const textOf = (card: ReportedCardBody) => [card.istituto, card.domanda, card.risposta, card.spiegazione].filter(Boolean).join('\n\n');

/** The card whole: its question and its answer read in full, a fill-in-the-blank with the gaps' words marked. */
function CardBody({ card }: { card: ReportedCardBody }) {
  const format = formatOf(card);
  const vero = veroLabel(card);
  return (
    <div className="mt-2 max-w-measure">
      <p className="whitespace-pre-line break-words font-serif text-[17px] leading-relaxed text-slate-900 dark:text-slate-50">
        {format === 'COMPLETAMENTO' ? <ClozeText text={card.domanda} /> : card.domanda}
      </p>
      {vero && <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">L’affermazione è <span className="font-semibold text-slate-900 dark:text-slate-50">{vero}</span>. Perché:</p>}
      <p className="mt-2 whitespace-pre-line break-words font-serif text-base leading-relaxed text-slate-800 dark:text-slate-200">{card.risposta}</p>
      {card.spiegazione && (
        <>
          <p className="mt-3 text-[13px] font-semibold text-slate-900 dark:text-slate-50">Spiegazione</p>
          <p className="whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">{card.spiegazione}</p>
        </>
      )}
      {(card.sentenze ?? []).length > 0 && (
        <>
          <p className="mt-3 text-[13px] font-semibold text-slate-900 dark:text-slate-50">Sentenze</p>
          <ul className="text-sm text-slate-700 dark:text-slate-300">
            {card.sentenze!.map((decision) => <li key={decision.decisionKey} className="break-words">{decision.etichetta}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

function CardRow({ row, status, onDecided }: { row: ReportedCard; status: ReportQueueStatus; onDecided: (said: string) => void }) {
  const { card, reports, materia } = row;
  const [action, setAction] = useState<Action | null>(null);
  const [category, setCategory] = useState<ReportReason>(() => mostGiven(row));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (next: Action) => { setError(null); setAction(next); };
  const name = card ? cardTitle(card) : 'Scheda cancellata';
  const hidden = Boolean(card?.nascosta);
  // The text as it was reported, where today's is another: edited since, or the card is gone for good.
  const today = card ? textOf(card) : null;
  const copies = [...new Set(reports.map((report) => report.testoSegnalato).filter((text): text is string => Boolean(text)))].filter((text) => text !== today);

  const decide = async (reason: string) => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      if (action === 'hide') await forumModerationService.resolveCardReports(row.cardId, { action, category, reason });
      else if (action === 'dismiss') await forumModerationService.resolveCardReports(row.cardId, { action, reason });
      else await forumModerationService.showCard(row.cardId, reason);
      setAction(null);
      onDecided(action === 'hide' && hidden ? 'Segnalazioni accolte.' : DONE[action]);
    } catch (failure) {
      // Decided meanwhile by another moderator, or the card went, or is already as asked: the list says how it stands.
      if (statusOf(failure) === 404 || statusOf(failure) === 409) {
        setAction(null);
        onDecided(getErrorMessage(failure) || 'Questa scheda è già stata decisa.');
      } else setError(getErrorMessage(failure) || 'Impossibile registrare la decisione. Riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-b border-slate-200 py-5 dark:border-slate-800">
      <article aria-label={`Scheda: ${name}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Scheda</span>
          {materia && <span>{MATERIA_LABEL[materia]}</span>}
          {card && <span>{FORMATO_LABEL[formatOf(card)]}</span>}
          {card && <StateChip stato={card.stato} />}
          {card?.generataConIa && <AiMark />}
          {card && <span>Punteggio {card.punteggio}</span>}
          {card?.nascosta && <Pill strong>Nascosta: {motivoNascosta(card.nascosta.motivo)}</Pill>}
        </div>
        <h3 className="mt-1 break-words font-serif text-[19px] leading-snug text-slate-900 dark:text-slate-50">{name}</h3>
        {card && <CardBody card={card} />}
        {!card && <p className="mt-2 text-sm italic text-slate-600 dark:text-slate-400">La scheda è stata cancellata per sempre: restano le copie del testo nelle segnalazioni, e si può solo archiviare.</p>}
        {copies.map((text) => (
          <div key={text} className="mt-3 max-w-measure border-l border-slate-300 pl-4 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">Il testo quando è stato segnalato</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-300">{text}</p>
          </div>
        ))}

        <h4 className="mt-4 text-[13px] font-semibold text-slate-900 dark:text-slate-50">{reports.length === 1 ? '1 segnalazione' : `${reports.length} segnalazioni`}</h4>
        <ul className="mt-1 grid gap-1.5 text-sm text-slate-700 dark:text-slate-300">
          {reports.map((report, index) => (
            <li key={`${report.createdAt}-${index}`}>
              <span className="font-medium">{REPORT_REASON_LABEL[report.motivo] ?? report.motivo}</span>
              <span className="text-slate-600 dark:text-slate-400"> · {moment(report.createdAt)}</span>
              {report.dettagli && <p className="max-w-measure whitespace-pre-wrap break-words">«{report.dettagli}»</p>}
              {report.notaRisoluzione && <p className="max-w-measure text-slate-600 dark:text-slate-400">Motivo della decisione{report.risoltaIl ? ` (${moment(report.risoltaIl)})` : ''}: {report.notaRisoluzione}</p>}
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {status === 'pending' && card && !hidden && <Button type="button" variant="danger" onClick={() => open('hide')} aria-expanded={action === 'hide'} aria-label={`Nascondi: ${name}`}>Nascondi</Button>}
          {/* New reports on a card already hidden: accepted (the server keeps its first category), not archived. */}
          {status === 'pending' && card && hidden && <Button type="button" variant="secondary" onClick={() => open('hide')} aria-expanded={action === 'hide'} aria-label={`Accogli le segnalazioni: ${name}`}>Accogli</Button>}
          {status === 'pending' && <Button type="button" variant="secondary" onClick={() => open('dismiss')} aria-expanded={action === 'dismiss'} aria-label={`Archivia le segnalazioni: ${name}`}>Archivia</Button>}
          {hidden && <Button type="button" variant="secondary" onClick={() => open('show')} aria-expanded={action === 'show'} aria-label={`Mostra di nuovo: ${name}`}>Mostra di nuovo</Button>}
        </div>

        <ForumSpace value={action} onClose={() => setAction(null)} title={(value) => (value === 'hide' && hidden ? 'Accogliere le segnalazioni?' : TITLE[value])} className="mt-4">
          {(value) => (
            <DecisionForm
              consequences={consequences(value, hidden)}
              confirmLabel={value === 'hide' && hidden ? 'Accogli' : CONFIRM[value]}
              danger={value === 'hide' && !hidden}
              reasonHelp="Resta nel registro della moderazione: lo leggono solo i moderatori e gli amministratori."
              busy={busy}
              error={error}
              onConfirm={(reason) => void decide(reason)}
              onCancel={() => setAction(null)}
            >
              {value === 'hide' && !hidden && (
                <Select label="Categoria" value={category} onChange={(event) => setCategory(event.target.value as ReportReason)} disabled={busy}>
                  {REPORT_REASONS.map((key) => <option key={key} value={key}>{REPORT_REASON_LABEL[key]}</option>)}
                </Select>
              )}
            </DecisionForm>
          )}
        </ForumSpace>
      </article>
    </li>
  );
}
