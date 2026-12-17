import type { WorkFirmExportReport as Report, WorkFirmSheetId, WorkListName } from '../../../../types/work';
import { LIST_LABEL } from '../workLabels';
import { FIRM_SHEET_NAME } from './firmExportWords';
import { MUTED } from './workExcelStyles';
import { many } from './useWorkExcelImport';

/**
 * What the export into the firm's template did (core spec 2026-12-17 §6): the rows written to each sheet, the sheets it had to
 * lengthen, the events whose date the template computes differently, and what the template could not hold. The server's report is
 * shown as it is, in the firm's words; nothing is hidden, so a value that did not fit is never a silent loss.
 */

const SHEETS = Object.keys(FIRM_SHEET_NAME) as WorkFirmSheetId[];

/** One line per sheet of the report, in the workbook's order; `skipZero` leaves out the sheets nothing was added to. */
const sheetLines = (counts: Partial<Record<WorkFirmSheetId, number>>, skipZero: boolean, plus = ''): string[] =>
  SHEETS.filter((id) => counts[id] !== undefined && (!skipZero || (counts[id] ?? 0) > 0)).map((id) => `${FIRM_SHEET_NAME[id]}: ${plus}${many(counts[id] ?? 0, 'riga', 'righe')}`);

/** The template's own lists the report may name, which are not lists of Work: the members and the degrees. */
const REPORT_LIST_LABEL: Record<string, string> = { persons: 'Persone', degrees: 'Grado' };

export function WorkFirmExportReport({ report }: { report: Report }) {
  const { cut, differentDates, lengthened, missing, rows } = report;
  const written = sheetLines(rows, false);
  const longer = sheetLines(lengthened, true, '+');
  const notes: string[] = [
    ...(differentDates.length > 0
      ? [`${many(differentDates.length, 'evento ha una data diversa', 'eventi hanno una data diversa')} da quella che il modello calcola: ${differentDates.join(', ')}. Nel file c’è la data dell’app, e la colonna «Controllo calcolo» del modello lo dice.`]
      : []),
    ...cut.lists.map((entry) => `${REPORT_LIST_LABEL[entry.list] ?? LIST_LABEL[entry.list as WorkListName] ?? entry.list}: ${many(entry.cut, 'valore non entra', 'valori non entrano')} nel modello e ${entry.cut === 1 ? 'è rimasto fuori' : 'sono rimasti fuori'}.`),
    ...(cut.partialCosts.length > 0 ? [`Spese incassate solo in parte (il modello sa dire soltanto sì o no): ${cut.partialCosts.join(', ')}.`] : []),
    ...(cut.severalCollections.length > 0 ? [`Parcelle con più incassi, scritte come somma e ultimo giorno: ${cut.severalCollections.join(', ')}.`] : []),
    ...(cut.courtHolidays > 0 ? [`${many(cut.courtHolidays, 'festività di un solo ufficio giudiziario', 'festività di un solo ufficio giudiziario')}: il modello non ha dove scriverle.`] : []),
    ...(cut.partiesWithoutColumn > 0 ? [`${many(cut.partiesWithoutColumn, 'parte', 'parti')} di un ruolo per cui il modello non ha una colonna: non scritte.`] : []),
    ...(cut.views ?? []).map((entry) => `«${entry.view}» mostra ${entry.shown} dei ${many(entry.open, 'evento aperto', 'eventi aperti')}: gli altri si vedono nel foglio Eventi.`),
    ...(cut.duplicateCodes.length > 0 ? [`Codici di «Preventivi e parcelle» che due documenti hanno: scritto il primo, l’altro è rimasto fuori (${cut.duplicateCodes.join(', ')}).`] : []),
    ...(missing.sheets.length > 0 ? [`Fogli che il modello non ha, quindi non scritti: ${missing.sheets.join(', ')}.`] : []),
    ...(missing.columns.length > 0 ? [`Colonne che il modello non ha, quindi non scritte: ${missing.columns.map((column) => `${column.sheet} › ${column.header}`).join('; ')}.`] : []),
  ];
  return (
    <section className="grid gap-2" aria-label="Che cosa è stato scritto nel file">
      {written.length > 0 && (
        <div className="grid gap-1">
          <p className="text-sm font-medium text-ink-900 dark:text-ink-50">Righe scritte</p>
          <ul className="list-disc pl-5 text-sm text-ink-900 dark:text-ink-50">{written.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      {longer.length > 0 && (
        <div className="grid gap-1">
          <p className="text-sm font-medium text-ink-900 dark:text-ink-50">Fogli allungati: il modello non aveva righe a sufficienza</p>
          <ul className="list-disc pl-5 text-sm text-ink-900 dark:text-ink-50">{longer.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      {notes.length > 0 ? (
        <div className="grid gap-1">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">Da sapere</p>
          <ul className="list-disc pl-5 text-sm text-ink-900 dark:text-ink-50 [overflow-wrap:anywhere]">{notes.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      ) : (
        <p className={MUTED}>Nel modello è entrato tutto.</p>
      )}
    </section>
  );
}
