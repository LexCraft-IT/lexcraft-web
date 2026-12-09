import { ComingArea } from '../ComingArea';

/**
 * Impostazioni → Work → «Excel»: the export of the register (`workService.excelStatus`, `exportExcel`). The file is
 * chosen in the system's dialog, so this is the desktop app's only. Mounted by `WorkSettingsSection`.
 */
export function WorkExcelPanel() {
  return <ComingArea title="Excel" level={3}>In arrivo: il registro in un file di Excel.</ComingArea>;
}
