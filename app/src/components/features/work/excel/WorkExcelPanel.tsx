import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { workService } from '../../../../services/workService';
import { failureText, useLoad } from '../WorkSettingsHooks';
import { Live, LoadState, SubHeading } from '../WorkSettingsKit';
import { WorkExcelImport } from './WorkExcelImport';

/**
 * Impostazioni → Work → «Excel»: the export of the register to a new workbook. The file is chosen in the system's own
 * «Salva con nome» dialog, so the page never names a path. The status (`GET /work/excel`) says whether export is on;
 * this is the desktop app's only (the page is drawn where Work is). The import (`WorkExcelImport`) is below it, where the server has it. Mounted by `WorkSettingsSection`.
 */
export function WorkExcelPanel() {
  const { data, error: statusError, reload } = useLoad(() => workService.excelStatus());
  const [includeLog, setIncludeLog] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function exportWorkbook() {
    setBusy(true);
    setDone(null);
    setFailure(null);
    try {
      const answer = await workService.exportExcel({ includeLog });
      setDone(`Registro esportato nel file «${answer.name}».`);
    } catch (e) {
      // A dialog closed without a choice comes back as «Esportazione annullata.»: said as it is, not as a fault.
      setFailure(failureText(e));
    } finally {
      setBusy(false);
    }
  }

  const available = data?.export === true;

  return (
    <section className="grid gap-3" aria-labelledby="work-excel-sub">
      <SubHeading id="work-excel-sub" hint="Esporta il registro in un nuovo file di Excel (.xlsx). Scegli tu dove salvarlo: la finestra del sistema si apre al clic.">
        Excel
      </SubHeading>

      <LoadState data={data} error={statusError} reload={reload} what="lo stato di Excel" />

      {data && !available && <p className="text-sm text-slate-600 dark:text-slate-400">L’esportazione in Excel non è disponibile su questo computer.</p>}

      {available && (
        <>
          <label className="flex min-h-11 items-center gap-3 text-sm text-ink-900 dark:text-ink-50">
            <input type="checkbox" className="size-5" checked={includeLog} onChange={(e) => setIncludeLog(e.target.checked)} />
            Includi il registro delle modifiche
          </label>
          <div>
            <Button size="lg" icon={<FileSpreadsheet size={16} aria-hidden />} loading={busy} disabled={busy} onClick={() => void exportWorkbook()}>
              Esporta in Excel
            </Button>
          </div>
        </>
      )}

      <Live note={done ? { kind: 'ok', text: done } : null} error={failure} />

      {data?.import === true && <WorkExcelImport />}
    </section>
  );
}
