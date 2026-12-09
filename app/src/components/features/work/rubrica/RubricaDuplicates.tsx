import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { workService } from '../../../../services/workService';
import type { DuplicatePair, MergeResult, SubjectRow } from '../../../../types/work';
import { MUTED, PANEL, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { DUPLICATE_BY, KIND_LABEL, SUBJECT_FIELDS, type SubjectFieldKey } from './rubricaLabels';

interface Merge { keep: SubjectRow; drop: SubjectRow; origin: HTMLElement }
interface Done { keep: string; result: MergeResult }

/** What a merge left aside, as «label: value»: the values `into` already had and kept. */
function leftAsideLines(result: MergeResult): string[] {
  const labels = new Map<string, string>(SUBJECT_FIELDS.map((f) => [f.key, f.label]));
  return (Object.entries(result.leftAside) as [SubjectFieldKey | 'kind' | 'name', unknown][])
    .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
    .map(([key, value]) => `${labels.get(key) ?? (key === 'name' ? 'Nome' : 'Tipo')}: ${String(value)}`);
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

  const merge = async () => {
    if (!ask) return;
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
                <Button size="lg" variant="secondary" disabled={busy} onClick={(e) => setAsk({ keep: pair.a, drop: pair.b, origin: e.currentTarget })}>{keepLabel(pair.a, pair.b, 'primo')}</Button>
                <Button size="lg" variant="secondary" disabled={busy} onClick={(e) => setAsk({ keep: pair.b, drop: pair.a, origin: e.currentTarget })}>{keepLabel(pair.b, pair.a, 'secondo')}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={ask !== null}
        origin={ask?.origin ?? null}
        focusCancel
        title="Unire i due soggetti?"
        message={ask ? `«${ask.drop.name}» va nel cestino e le sue parti passano a «${ask.keep.name}». Non si disfa da qui.` : ''}
        confirmLabel="Unisci"
        onConfirm={merge}
        onCancel={() => setAsk(null)}
      />
    </div>
  );
}
