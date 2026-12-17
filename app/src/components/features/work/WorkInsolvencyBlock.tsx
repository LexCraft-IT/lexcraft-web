import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { workService } from '../../../services/workService';
import type { WorkProceeding } from '../../../types/work';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { MUTED, ReadError, ReadSkeleton, WriteError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { INSOLVENCY_FIELDS, isInsolvencyType } from './WorkRegisterFields';

/**
 * «Procedura concorsuale» on a proceeding of type «Concorsuale», or on any proceeding that already has these data (one
 * whose type was changed since): the four fields where the proceeding's own are, in the same style. The server writes
 * them whole (`PUT`, a field left out is emptied), so a save sends the four with the ones not touched as last read;
 * «Svuota» puts them in the trash. A proceeding that is neither draws nothing, and a read that fails there says nothing.
 */
export function WorkInsolvencyBlock({ proceeding }: { proceeding: WorkProceeding }) {
  const eager = isInsolvencyType(proceeding.type);
  // The answer is wrapped: «none written» is a null row, and `useWorkRead` takes a null answer for one not read yet.
  const read = useWorkRead(async () => ({ row: await workService.insolvency(proceeding.code) }), `insolvency-${proceeding.code}`);
  const save = useWorkWrite();
  const empty = useWorkWrite();
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const data = read.data?.row ?? null;
  if (!eager && !data) return null;
  const onSave = async (patch: Record<string, unknown>) => {
    const whole = {
      procedureType: data?.procedureType ?? null,
      rank: data?.rank ?? null,
      claimStatus: data?.claimStatus ?? null,
      notes: data?.notes ?? null,
      ...patch,
    };
    return (await save.run(() => workService.putInsolvency(proceeding.code, { version: data?.version ?? 0, ...whole } as Parameters<typeof workService.putInsolvency>[1]), 'Non riesco a salvare i dati della procedura. Riprova.')) !== undefined;
  };
  const headingId = `work-insolvency-${proceeding.code}`;
  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <h4 id={headingId} className={`text-xs font-semibold ${MUTED}`}>Procedura concorsuale</h4>
      {read.failed && !data && <ReadError what="i dati della procedura" onRetry={read.retry} />}
      {read.loading && !read.failed && <ReadSkeleton rows={1} />}
      {!read.loading && !(read.failed && !data) && (
        <>
          {!data && <p className={`text-sm ${MUTED}`}>Nessun dato della procedura.</p>}
          <WorkRegisterRecord
            model="WorkInsolvency"
            fields={INSOLVENCY_FIELDS}
            values={(data ?? {}) as unknown as Record<string, unknown>}
            version={data?.version ?? 0}
            onSave={onSave}
            busy={save.busy}
            error={save.error}
            editLabel={data ? `Modifica i dati della procedura di ${proceeding.code}` : `Scrivi i dati della procedura di ${proceeding.code}`}
            idPrefix={`insolvency-${proceeding.code}`}
          />
          {data && (
            <div>
              <Button size="lg" variant="quiet" icon={<Trash2 size={16} aria-hidden />} loading={empty.busy} onClick={(e) => setAsking(e.currentTarget)}>
                Svuota<span className="sr-only"> i dati della procedura di {proceeding.code}</span>
              </Button>
            </div>
          )}
          <WriteError message={empty.error} />
        </>
      )}
      <ConfirmDialog
        open={asking !== null}
        variant="danger"
        focusCancel
        title="Svuotare i dati della procedura?"
        message="Il tipo, il rango, lo stato della domanda e le note si tolgono dal procedimento. Il debitore, il curatore, il credito e le date restano dove sono."
        confirmLabel="Svuota"
        origin={asking}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          setAsking(null);
          if (data) void empty.run(() => workService.trashInsolvency(proceeding.code, data.version), 'Non riesco a svuotare i dati della procedura. Riprova.');
        }}
      />
    </section>
  );
}
