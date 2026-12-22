import { useRef, useState } from 'react';
import { Button } from '../../../ui/Button';
import { Modal } from '../../../ui/Modal';
import { workService } from '../../../../services/workService';
import type { DuplicatePair, MergeResult, SubjectCard, SubjectRow } from '../../../../types/work';
import { MUTED, PANEL, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { DUPLICATE_BY, KIND_LABEL, SUBJECT_FIELDS, type SubjectFieldKey } from './rubricaLabels';

interface Merge { keep: SubjectRow; drop: SubjectRow; origin: HTMLElement; cards: [SubjectCard, SubjectCard] | null; failed: boolean }
interface Done { keep: string; result: MergeResult }

/** What a merge left aside, as «label: value»: the values `into` already had and kept. */
function leftAsideLines(result: MergeResult): string[] {
  const labels = new Map<string, string>(SUBJECT_FIELDS.map((f) => [f.key, f.label]));
  return (Object.entries(result.leftAside) as [SubjectFieldKey | 'kind' | 'name', unknown][])
    .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
    .map(([key, value]) => `${labels.get(key) ?? (key === 'name' ? 'Nome' : 'Tipo')}: ${String(value)}`);
}

type Outcome = 'same' | 'moves' | 'lost';
/** What the merge does with a field: the dropped value is lost when the kept subject already has another one. */
function outcomeOf(keep: string | null, drop: string | null): Outcome | null {
  if (!drop || drop.trim() === '') return null;
  if (!keep || keep.trim() === '') return 'moves';
  return keep.trim() === drop.trim() ? 'same' : 'lost';
}
const OUTCOME_TEXT: Record<Outcome, string> = { same: 'uguale', moves: 'passa a quello che tieni', lost: 'andrà perso' };

/** Before a merge: both subjects field by field, and which values are lost. No choice per field: the one kept wins. */
function MergeCompare({ keep, drop }: { keep: SubjectCard; drop: SubjectCard }) {
  const rows = SUBJECT_FIELDS.filter(({ key }) => keep[key] || drop[key]);
  return (
    <div className="grid gap-2 text-sm">
      <p>«{drop.name}» va nel cestino e le sue parti passano a «{keep.name}». Non si disfa da qui. Ecco cosa hanno i due:</p>
      {rows.length === 0 ? (
        <p className={MUTED}>Nessuno dei due ha codici, contatti o indirizzo.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left max-sm:block sm:min-w-[28rem]">
            <thead className="max-sm:sr-only">
              <tr className="text-xs text-slate-600 dark:text-slate-400">
                <th scope="col" className="py-1 pr-2 font-semibold">Campo</th>
                <th scope="col" className="py-1 pr-2 font-semibold">Tieni: {keep.name}</th>
                <th scope="col" className="py-1 pr-2 font-semibold">Cestino: {drop.name}</th>
                <th scope="col" className="py-1 font-semibold">Esito</th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {rows.map(({ key, label }) => {
                const outcome = outcomeOf(keep[key], drop[key]);
                return (
                  <tr key={key} className="border-t border-slate-200 align-top max-sm:block max-sm:py-2 dark:border-slate-800">
                    <th scope="row" className="py-1 pr-2 font-medium max-sm:block">{label}</th>
                    <td data-label="Tieni" className="break-words py-1 pr-2 max-sm:block max-sm:py-0.5 max-sm:before:block max-sm:before:text-xs max-sm:before:text-slate-600 max-sm:before:content-[attr(data-label)] dark:max-sm:before:text-slate-400">{keep[key] || '—'}</td>
                    <td data-label="Cestino" className="break-words py-1 pr-2 max-sm:block max-sm:py-0.5 max-sm:before:block max-sm:before:text-xs max-sm:before:text-slate-600 max-sm:before:content-[attr(data-label)] dark:max-sm:before:text-slate-400">{drop[key] || '—'}</td>
                    <td data-label="Esito" className={`py-1 max-sm:block max-sm:py-0.5 max-sm:before:block max-sm:before:text-xs max-sm:before:text-slate-600 max-sm:before:content-[attr(data-label)] dark:max-sm:before:text-slate-400 ${outcome === 'lost' ? 'font-semibold text-amber-800 dark:text-amber-300' : ''}`}>{outcome ? OUTCOME_TEXT[outcome] : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** What tells a row from its twin among what the list gives: the tax code, else the practices it is in. */
const detailOf = (row: SubjectRow): string =>
  row.taxCode ? `codice fiscale ${row.taxCode}` : row.roles.length > 0 ? `in ${new Set(row.roles.map((r) => r.practice)).size} ${new Set(row.roles.map((r) => r.practice)).size === 1 ? 'pratica' : 'pratiche'}` : '';

/** «Tieni «Nome» (dettaglio)»; when nothing tells the two apart, «Tieni il primo» or «Tieni il secondo». */
function keepLabel(row: SubjectRow, twin: SubjectRow, ordinal: 'primo' | 'secondo'): string {
  const detail = detailOf(row);
  if (row.name === twin.name && detail === detailOf(twin)) return `Tieni il ${ordinal}`;
  return `Tieni «${row.name}»${detail ? ` (${detail})` : ''}`;
}

/**
 * The pairs the core proposes (the same name, the same tax code). A proposal is never applied by itself: the lawyer says
 * which of the two stays, and what is left aside is shown after.
 */
export function RubricaDuplicates() {
  const { data, failed, loading, retry } = useWorkRead(() => workService.subjectDuplicates(), 'subject-duplicates');
  const [ask, setAsk] = useState<Merge | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const { busy, error, run } = useWorkWrite();

  const cancel = useRef<HTMLButtonElement>(null);
  /** Opens the confirmation with both cards read: what tells the two apart is seen before the merge, not after. */
  const open = (keep: SubjectRow, drop: SubjectRow, origin: HTMLElement) => {
    const asked: Merge = { keep, drop, origin, cards: null, failed: false };
    setAsk(asked);
    Promise.all([workService.subject(keep.id), workService.subject(drop.id)]).then(
      (cards) => setAsk((now) => (now === asked ? { ...asked, cards } : now)),
      () => setAsk((now) => (now === asked ? { ...asked, failed: true } : now)),
    );
  };
  const merge = async () => {
    if (!ask || !ask.cards) return;
    const { keep, drop } = ask;
    setAsk(null);
    const result = await run(() => workService.mergeSubject(drop.id, { into: keep.id, version: drop.version, intoVersion: keep.version }), 'Non riesco a unire i due soggetti. Riprova.');
    if (result) setDone({ keep: keep.name, result });
  };

  if (loading) return <ReadSkeleton />;
  if (failed && !data) return <ReadError what="i doppioni" onRetry={retry} />;
  const pairs: DuplicatePair[] = data ?? [];
  const lines = done ? leftAsideLines(done.result) : [];
  return (
    <div className="grid gap-3">
      <p className={`text-sm ${MUTED}`}>Coppie che sembrano lo stesso soggetto. Scegli quale tenere: l&apos;altro va nel cestino, le sue parti passano a quello che tieni e il suo nome resta tra i nomi alternativi.</p>
      {done && (
        <div role="status" className={`${PANEL} grid gap-1 text-sm`}>
          <p className="font-medium">Uniti in «{done.keep}».</p>
          <p>Parti spostate: {done.result.movedParties}. Parti già presenti e messe nel cestino: {done.result.trashedParties}.</p>
          {lines.length > 0 && (
            <>
              <p>Non copiati perché «{done.keep}» aveva già un valore:</p>
              <ul className="list-disc pl-5">{lines.map((l) => <li key={l} className="break-words">{l}</li>)}</ul>
            </>
          )}
        </div>
      )}
      <WriteError message={error} />
      {pairs.length === 0 ? (
        <p role="status" className={`text-sm ${MUTED}`}>Nessun doppione.</p>
      ) : (
        <ul className="grid gap-3">
          {pairs.map((pair) => (
            <li key={`${pair.a.id}-${pair.b.id}`} className={`${PANEL} grid gap-2`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{DUPLICATE_BY[pair.by]}</p>
              <ul className="grid gap-1 text-sm">
                {[pair.a, pair.b].map((row) => (
                  <li key={row.id}><span className="font-medium">{row.name}</span> <span className={MUTED}>· {KIND_LABEL[row.kind]}{detailOf(row) ? ` · ${detailOf(row)}` : ''}</span></li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button size="lg" variant="secondary" disabled={busy} onClick={(e) => open(pair.a, pair.b, e.currentTarget)}>{keepLabel(pair.a, pair.b, 'primo')}</Button>
                <Button size="lg" variant="secondary" disabled={busy} onClick={(e) => open(pair.b, pair.a, e.currentTarget)}>{keepLabel(pair.b, pair.a, 'secondo')}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal
        isOpen={ask !== null}
        onClose={() => setAsk(null)}
        role="alertdialog"
        variant="danger"
        size="lg"
        title="Unire i due soggetti?"
        initialFocusRef={cancel}
        growFrom={ask?.origin ?? null}
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <Button ref={cancel} size="lg" variant="secondary" onClick={() => setAsk(null)}>Annulla</Button>
            <Button size="lg" variant="danger" disabled={!ask?.cards} onClick={merge}>Unisci</Button>
          </div>
        )}
      >
        {ask?.cards ? <MergeCompare keep={ask.cards[0]} drop={ask.cards[1]} /> : ask?.failed ? (
          <p role="alert" className="text-sm">Non riesco a leggere i dati dei due soggetti, quindi non posso mostrarti cosa andrebbe perso. Chiudi e riprova.</p>
        ) : <ReadSkeleton rows={3} />}
      </Modal>
    </div>
  );
}
