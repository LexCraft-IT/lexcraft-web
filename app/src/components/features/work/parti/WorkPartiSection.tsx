import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { workService } from '../../../../services/workService';
import type { PartyConflict, WorkParty } from '../../../../types/work';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { CONFLICT_BY, PARTY_ROLE_LABEL, SIDE_LABEL, roleText } from '../rubrica/rubricaLabels';
import { PartyAdd, PartyEdit } from './PartyForm';

/**
 * The names a conflict concerns, when the practice's parties say it without doubt: the one party with that role and
 * side. The core's conflict carries no subject, so with two parties of the same role and side no name is guessed.
 */
function conflictName(conflict: PartyConflict, parties: WorkParty[]): string | null {
  const same = parties.filter((p) => p.role === conflict.role && p.side === conflict.side);
  return same.length === 1 ? same[0].subject.name : null;
}

/**
 * The practice's «Parti»: who is in it, with role, side and order, and the warning of conflict (a warning, never a
 * block). `practice` is the practice's code. A subject already in the practice with the same role is refused by the
 * core (`party_exists`), in its own words.
 */
export function WorkPartiSection({ practice }: { practice: string }) {
  const { data, failed, loading, retry } = useWorkRead(() => workService.parties(practice), `parties:${practice}`);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ party: WorkParty; origin: HTMLElement } | null>(null);
  const { busy, error, run } = useWorkWrite();

  const items = data ? [...data.items].sort((a, b) => a.position - b.position) : [];
  const move = async (index: number, by: -1 | 1) => {
    const ids = items.map((p) => p.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    await run(() => workService.orderParties(practice, ids), 'Non riesco a cambiare l\'ordine. Riprova.');
  };
  const trash = async () => {
    if (!asking) return;
    const { party } = asking;
    setAsking(null);
    await run(() => workService.trashParty(party.id, party.version), 'Non riesco a togliere la parte. Riprova.');
  };

  return (
    <section aria-labelledby="work-parti" className="grid gap-3">
      <h3 id="work-parti" tabIndex={-1} data-focus-fallback className="text-base font-semibold text-ink-900 dark:text-ink-50">Parti</h3>
      {loading && <ReadSkeleton />}
      {failed && !data && <ReadError what="le parti" onRetry={retry} />}
      {data && data.conflicts.length > 0 && (
        <div role="note" className="grid gap-1 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="font-semibold">Da controllare: compare anche dall&apos;altra parte</p>
          <ul className="grid gap-1">
            {data.conflicts.map((c) => {
              const name = conflictName(c, items);
              const same = c.against.practice === practice;
              return (
                <li key={`${c.role}-${c.side}-${c.against.practice}-${c.against.role}-${c.by}`}>
                  {name ? <span className="font-medium">{name}</span> : 'Una parte'}, qui «{roleText(c).toLowerCase()}», {same ? 'compare anche in questa pratica' : <>compare nella pratica <PracticeLink code={c.against.practice} className="font-medium" /></>} come «{roleText(c.against).toLowerCase()}»
                  {c.by === 'same_tax_code' ? ` (${CONFLICT_BY[c.by]})` : ''}.
                </li>
              );
            })}
          </ul>
          <p className="text-xs">È un avviso: se sia un conflitto di interessi lo decidi tu.</p>
        </div>
      )}
      {data && items.length === 0 && !adding && <p className={`text-sm ${MUTED}`}>Nessuna parte: aggiungi il cliente e la controparte.</p>}
      {items.length > 0 && (
        <ol aria-label="Parti della pratica" className="divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((party, index) => (
            <li key={party.id} className="py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="break-words text-sm font-medium text-ink-900 dark:text-ink-50">{party.subject.name}</p>
                  <p className={`text-xs ${MUTED}`}>
                    {PARTY_ROLE_LABEL[party.role]} · {SIDE_LABEL[party.side]}
                    {party.label ? ` · ${party.label}` : ''}
                    {party.proceeding ? ` · procedimento ${party.proceeding}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button size="lg" variant="quiet" className="min-w-11 px-0" aria-label={`Sposta su ${party.subject.name}`} disabled={busy || index === 0} onClick={() => move(index, -1)} icon={<ArrowUp size={16} aria-hidden />}>{''}</Button>
                  <Button size="lg" variant="quiet" className="min-w-11 px-0" aria-label={`Sposta giù ${party.subject.name}`} disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} icon={<ArrowDown size={16} aria-hidden />}>{''}</Button>
                  <Button size="lg" variant="quiet" disabled={busy} aria-expanded={editing === party.id} onClick={() => setEditing(editing === party.id ? null : party.id)}>Modifica<span className="sr-only"> {party.subject.name}</span></Button>
                  <Button size="lg" variant="quiet" disabled={busy} onClick={(e) => setAsking({ party, origin: e.currentTarget })}>Togli<span className="sr-only"> {party.subject.name}</span></Button>
                </div>
              </div>
              {editing === party.id && <PartyEdit party={party} onClose={() => setEditing(null)} />}
            </li>
          ))}
        </ol>
      )}
      <WriteError message={error} />
      {adding ? (
        <PartyAdd practice={practice} onClose={() => setAdding(false)} />
      ) : (
        data && <div><Button size="lg" variant="secondary" icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>Aggiungi una parte</Button></div>
      )}
      <ConfirmDialog
        open={asking !== null}
        origin={asking?.origin ?? null}
        variant="danger"
        focusCancel
        title="Togliere la parte dalla pratica?"
        message="Il soggetto resta in rubrica. Per rimetterlo nella pratica lo aggiungi di nuovo."
        confirmLabel="Togli"
        onConfirm={trash}
        onCancel={() => setAsking(null)}
      />
    </section>
  );
}
