import { useEffect, useRef } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { Live } from '../WorkSettingsKit';
import { ApplyingNote, WorkExcelPreviewBody } from './WorkExcelPreviewBody';
import { MUTED } from './workExcelStyles';
import { useWorkExcelImport } from './useWorkExcelImport';

/**
 * The import of a workbook (core spec §5.10), in two steps: the file is chosen in the system's dialog and the server
 * answers what it would do, writing nothing; «Importa» then writes all of it, or nothing. The page shows the server's
 * answer as it is and decides nothing: `canApply` is the server's. A workbook in the firm's format also asks the lawyer
 * what to do with the names that are no member (`WorkExcelPreviewBody`): «Importa» waits for every choice. The flow is
 * `useWorkExcelImport`, which the page of the practices shares; nothing of the file is logged or kept.
 */

export function WorkExcelImport() {
  const { preview, busy, done, failure, missing, start, apply, cancel, picks, pickPerson, pickSubject } = useWorkExcelImport();
  const heading = useRef<HTMLHeadingElement>(null);
  const chooser = useRef<HTMLButtonElement>(null);
  const shown = useRef(false);
  // The preview takes the place of the button pressed: the focus goes to its title, and back to the button when it closes.
  useEffect(() => {
    if (preview) heading.current?.focus();
    else if (shown.current) chooser.current?.focus();
    shown.current = preview !== null;
  }, [preview]);

  return (
    <div className="grid gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
      <div className="grid gap-1">
        <h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Importa da Excel</h4>
        <p className={MUTED}>Parti da un file esportato da qui, o dal foglio dello scadenzario dello studio. Prima vedi che cosa cambierebbe: finché non premi «Importa» non si scrive nulla. L’importazione non elimina mai niente.</p>
      </div>

      {!preview && (
        <div>
          <Button ref={chooser} variant="secondary" size="lg" icon={<FileUp size={16} aria-hidden />} loading={busy === 'preview'} disabled={busy !== null} onClick={() => void start()}>
            Scegli il file da importare
          </Button>
        </div>
      )}

      {preview && (
        <section className="grid gap-3" aria-labelledby="work-excel-preview">
          <h5 id="work-excel-preview" ref={heading} tabIndex={-1} className="text-sm font-semibold text-ink-900 outline-none dark:text-ink-50">
            Anteprima: non è stato ancora scritto nulla
          </h5>
          <WorkExcelPreviewBody preview={preview} picks={picks} missing={missing} onPickPerson={pickPerson} onPickSubject={pickSubject} />
          <ApplyingNote running={busy === 'apply'} />
          <div className="flex flex-wrap gap-2">
            <Button size="lg" loading={busy === 'apply'} disabled={busy !== null || !preview.canApply || missing > 0 || preview.totals.create + preview.totals.update === 0} onClick={() => void apply()}>
              Importa
            </Button>
            <Button variant="secondary" size="lg" disabled={busy !== null} onClick={cancel}>
              Annulla
            </Button>
          </div>
          {preview.canApply && preview.totals.create + preview.totals.update === 0 && <p className={MUTED}>Nel file non c’è niente da importare.</p>}
        </section>
      )}

      <Live note={done ? { kind: 'ok', text: done } : null} error={failure} />
    </div>
  );
}
