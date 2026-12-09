import { useState } from 'react';
import { Modal } from '../../../ui/Modal';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { workService } from '../../../../services/workService';
import type { SubjectCard } from '../../../../types/work';
import { plannerStore } from '../../planner/plannerStore';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton, SECTION, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { ROW_LINK } from '../workStyles';
import { CONFLICT_BY, KIND_LABEL, SUBJECT_FIELDS, roleText } from './rubricaLabels';
import { SubjectForm } from './SubjectForm';

/** The conflict warning of a card: a warning to look at, never a refusal (spec §2.4). */
export function ConflictList({ conflicts }: { conflicts: SubjectCard['conflicts'] }) {
  if (conflicts.length === 0) return null;
  return (
    <div role="note" className="grid gap-1 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
      <p className="font-semibold">Da controllare: compare anche dall&apos;altra parte</p>
      <ul className="grid gap-1">
        {conflicts.map((c) => (
          <li key={`${c.practice}-${c.role}-${c.against.practice}-${c.against.role}-${c.by}`}>
            Qui come «{roleText(c).toLowerCase()}», nella pratica <PracticeLink code={c.against.practice} className="font-medium" /> come «{roleText(c.against).toLowerCase()}»
            {c.by === 'same_tax_code' ? `: ${CONFLICT_BY[c.by]}.` : '.'}
          </li>
        ))}
      </ul>
      <p className="text-xs">È un avviso: se sia un conflitto di interessi lo decidi tu.</p>
    </div>
  );
}

/** A subject's card in a dialog: what is known, its roles, the conflicts; change, trash (or restore). */
export function SubjectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: card, failed, status, loading, retry } = useWorkRead(() => workService.subject(id), `subject:${id}`);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const { busy, error, run } = useWorkWrite();

  const trash = async (subject: SubjectCard) => {
    setAsking(null);
    const done = await run(() => workService.trashSubject(subject.id, subject.version), 'Non riesco a eliminare il soggetto. Riprova.');
    if (done !== undefined) {
      plannerStore.getState().notify('Soggetto messo nel cestino');
      onClose();
    }
  };
  const restore = async (subject: SubjectCard) => {
    const done = await run(() => workService.restoreSubject(subject.id, subject.version), 'Non riesco a ripristinare il soggetto. Riprova.');
    if (done) plannerStore.getState().notify('Soggetto ripristinato');
  };

  const gone = status === 404;
  return (
    <Modal isOpen onClose={onClose} title={card?.name ?? 'Soggetto'} size="md">
      <div className="grid gap-4">
        {loading && <ReadSkeleton />}
        {gone && <p role="alert" className="text-sm">Questo soggetto non c&apos;è più.</p>}
        {failed && !gone && <ReadError what="il soggetto" onRetry={retry} />}
        {card && editing && <SubjectForm subject={card} onCancel={() => setEditing(false)} onDone={() => setEditing(false)} />}
        {card && !editing && (
          <>
            {card.deletedAt && <p className="text-sm font-medium">Nel cestino{card.mergedIntoId ? ': è stato unito a un altro soggetto.' : '.'}</p>}
            <ConflictList conflicts={card.conflicts} />
            <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className={MUTED}>Tipo</dt>
              <dd>{KIND_LABEL[card.kind]}</dd>
              {card.aliases.length > 0 && (
                <>
                  <dt className={MUTED}>Noto anche come</dt>
                  <dd>{card.aliases.join(', ')}</dd>
                </>
              )}
              {SUBJECT_FIELDS.map(({ key, label }) => (card[key] ? (
                <div key={key} className="contents">
                  <dt className={MUTED}>{label}</dt>
                  <dd className="break-words">{card[key]}</dd>
                </div>
              ) : null))}
            </dl>
            <section aria-labelledby="subject-roles" className={SECTION}>
              <h3 id="subject-roles" className="mb-1 text-sm font-semibold">Pratiche</h3>
              {card.roles.length === 0 ? (
                <p className={`text-sm ${MUTED}`}>Non compare in nessuna pratica.</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {card.roles.map((r) => (
                    <li key={`${r.practice}-${r.proceeding ?? ''}-${r.role}`} className="flex flex-wrap items-baseline gap-x-2">
                      <PracticeLink code={r.practice} className="font-medium" />
                      <span className={MUTED}>{roleText(r)}{r.proceeding ? ` · procedimento ${r.proceeding}` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <WriteError message={error} />
            <div className="flex flex-wrap gap-2">
              {card.deletedAt ? (
                <Button size="lg" onClick={() => restore(card)} loading={busy}>Ripristina</Button>
              ) : (
                <>
                  <Button size="lg" variant="secondary" onClick={() => setEditing(true)}>Modifica</Button>
                  <Button size="lg" variant="secondary" disabled={busy} onClick={(e) => setAsking(e.currentTarget)}>Elimina</Button>
                </>
              )}
              <Button size="lg" variant="quiet" className={ROW_LINK} onClick={onClose}>Chiudi</Button>
            </div>
            <ConfirmDialog
              open={asking !== null}
              origin={asking}
              variant="danger"
              focusCancel
              title="Eliminare il soggetto?"
              message="Va nel cestino della rubrica e puoi ripristinarlo. Se compare in una pratica o in un documento, non si elimina: prima va tolto da lì."
              confirmLabel="Elimina"
              onConfirm={() => trash(card)}
              onCancel={() => setAsking(null)}
            />
          </>
        )}
      </div>
    </Modal>
  );
}
