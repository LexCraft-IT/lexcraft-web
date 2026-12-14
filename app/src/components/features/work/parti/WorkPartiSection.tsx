import { useState } from 'react';
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, X } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { MenuButton } from '../../../ui/MenuButton';
import { buttonClassName } from '../../../ui/buttonStyles';
import { cn } from '../../../../lib/utils';
import { workService } from '../../../../services/workService';
import type { PartyConflict, WorkParty } from '../../../../types/work';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { CONFLICT_BY, PARTY_ROLE_LABEL, SIDE_LABEL, roleText } from '../rubrica/rubricaLabels';
import { QUADRO_HEADING, QUADRO_LIST, QUADRO_SECOND } from '../workStyles';
import { PartyAdd, PartyEdit } from './PartyForm';

/** Who a conflict is about, by the subject the core names. */
const conflictName = (conflict: PartyConflict, parties: WorkParty[]): string | null =>
  parties.find((p) => p.subject.id === conflict.subjectId)?.subject.name ?? null;

/**
 * The practice's «Parti», a block of its «Quadro» (R9): who is in it, with role, side and order, and the warning of
 * conflict (a warning, never a block). `practice` is the practice's code. A row is a name over its role; what is done
 * to it — its place in the order, «Modifica», «Togli dalla pratica» — is in the row's «⋯», so the block fits the
 * Quadro's narrow column. A subject already in the practice with the same role is refused by the core
 * (`party_exists`), in its own words.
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
      <div className="flex items-baseline justify-between gap-2.5">
        <h3 id="work-parti" tabIndex={-1} data-focus-fallback className={QUADRO_HEADING}>Parti</h3>
        {data && !adding && <Button variant="link" onClick={() => setAdding(true)}>Aggiungi<span className="sr-only"> una parte</span></Button>}
      </div>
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
                <li key={`${c.subjectId}-${c.role}-${c.side}-${c.against.practice}-${c.against.role}-${c.by}`}>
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
        <ol aria-label="Parti della pratica" className={QUADRO_LIST}>
          {items.map((party, index) => (
            <li key={party.id} className="border-b border-ink-200 py-1 dark:border-ink-800">
              <div className="flex items-center gap-x-2">
                <div className="min-w-0 flex-1 py-1">
                  <p className="break-words text-sm text-ink-900 dark:text-ink-50">{party.subject.name}</p>
                  <p className={QUADRO_SECOND}>
                    {PARTY_ROLE_LABEL[party.role]} · {SIDE_LABEL[party.side]}
                    {party.label ? ` · ${party.label}` : ''}
                    {party.proceeding ? ` · procedimento ${party.proceeding}` : ''}
                  </p>
                </div>
                <MenuButton
                  label={`Azioni su ${party.subject.name}`}
                  align="right"
                  triggerClassName={cn(buttonClassName('quiet', 'lg'), 'min-w-11 px-0')}
                  items={[
                    { label: 'Sposta su', icon: ArrowUp, disabled: busy || index === 0, onSelect: () => void move(index, -1) },
                    { label: 'Sposta giù', icon: ArrowDown, disabled: busy || index === items.length - 1, onSelect: () => void move(index, 1) },
                    { label: 'Modifica', icon: Pencil, disabled: busy, onSelect: () => setEditing(editing === party.id ? null : party.id) },
                    // The confirmation grows from the row's «⋯», which has the focus back by then.
                    { label: 'Togli dalla pratica', icon: X, danger: true, separatorBefore: true, disabled: busy, onSelect: (_event, trigger) => { if (trigger) setAsking({ party, origin: trigger }); } },
                  ]}
                >
                  <MoreHorizontal size={18} aria-hidden />
                </MenuButton>
              </div>
              {editing === party.id && <PartyEdit party={party} onClose={() => setEditing(null)} />}
            </li>
          ))}
        </ol>
      )}
      <WriteError message={error} />
      {adding && <PartyAdd practice={practice} onClose={() => setAdding(false)} />}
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
