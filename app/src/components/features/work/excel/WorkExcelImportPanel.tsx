import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { Expand } from '../../../ui/Expand';
import { CARD_RADIUS, CONTROL_BORDER } from '../../../ui/controlStyles';
import { ApplyingNote, WorkExcelPreviewBody } from './WorkExcelPreviewBody';
import { MUTED } from './workExcelStyles';
import type { WorkExcelImportFlow } from './useWorkExcelImport';

/**
 * «Importa» of the practices' page, when what is imported is a workbook (T199, PR F): a space at the top of the list
 * (`Expand`, never over it, as the dossier's import). The shell's dialog has just opened to choose the file, and this says so;
 * then the server's preview, in the same words as Work's settings (`WorkExcelPreviewBody`), with the choices a firm's workbook
 * leaves to the lawyer; «Importa» writes it, all or nothing, and the space says what came in. It opens on the flow's start
 * (`useWorkExcelImport`, owned by the page) and closes with «Annulla» or «Chiudi». While the server works Esc does not close.
 */
export function WorkExcelImportPanel({ flow }: { flow: WorkExcelImportFlow }) {
  const { active, view } = flow;
  // What was drawn stays drawn while the space closes; a new flow starts afresh.
  const [shown, setShown] = useState(view);
  if (active && view !== shown) setShown(view);
  const { preview, picks, busy, done, failure } = shown;
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  // The preview's title takes the focus when it comes; the outcome's «Chiudi» when there is one and no preview.
  const previewId = flow.preview?.previewId;
  const ended = flow.preview === null && (flow.done !== null || flow.failure !== null);
  useEffect(() => {
    if (previewId !== undefined) heading.current?.focus({ preventScroll: true });
  }, [previewId]);
  useEffect(() => {
    if (ended) next.current?.focus({ preventScroll: true });
  }, [ended]);

  const waiting = busy === 'preview' && !preview;
  const outcome = !preview ? (done ?? failure) : null;
  const refused = preview && failure;

  return (
    <Expand
      open={active}
      onClose={flow.busy ? undefined : flow.cancel}
      role="region"
      aria-label="Importa un foglio Excel"
      className={cn('bg-card', CARD_RADIUS, CONTROL_BORDER)}
    >
      <div className="grid gap-4 p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-50">
          <FileSpreadsheet size={18} aria-hidden className="text-slate-500 dark:text-slate-400" />
          Importa un foglio Excel
        </h2>

        {waiting && <p role="status" className="text-sm font-medium text-slate-800 dark:text-slate-200">Scegli il file nella finestra che si è aperta: il foglio può essere in formato LexCraft o quello dello scadenzario dello studio.</p>}

        {preview && (
          <section className="grid gap-3" aria-labelledby="pratiche-excel-preview">
            <h3 id="pratiche-excel-preview" ref={heading} tabIndex={-1} className="text-sm font-semibold text-ink-900 outline-none dark:text-ink-50">
              Anteprima: non è stato ancora scritto nulla
            </h3>
            <WorkExcelPreviewBody preview={preview} picks={picks} missing={flow.missing} onPickPerson={flow.pickPerson} onPickSubject={flow.pickSubject} />
            <ApplyingNote running={busy === 'apply'} />
            {refused && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">{failure}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="quiet" disabled={busy !== null} onClick={flow.cancel}>Annulla</Button>
              <Button
                type="button"
                loading={busy === 'apply'}
                disabled={busy !== null || !preview.canApply || flow.missing > 0 || preview.totals.create + preview.totals.update === 0}
                onClick={() => void flow.apply()}
              >
                Importa
              </Button>
            </div>
            {preview.canApply && preview.totals.create + preview.totals.update === 0 && <p className={MUTED}>Nel file non c’è niente da importare.</p>}
          </section>
        )}

        {outcome && (
          <>
            <p role={failure ? 'alert' : 'status'} className={cn('text-sm font-medium', failure ? 'text-red-700 dark:text-red-300' : 'text-slate-800 dark:text-slate-200')}>{outcome}</p>
            <div className="flex justify-end">
              <Button ref={next} type="button" variant={failure ? 'secondary' : 'primary'} onClick={flow.cancel}>Chiudi</Button>
            </div>
          </>
        )}
      </div>
    </Expand>
  );
}
