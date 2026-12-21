import type { WorkFirmSheetId } from '../../../../types/work';

/** The sheets of the firm's workbook as the firm names them: what an export's report says its rows were written to. In the workbook's order. */
export const FIRM_SHEET_NAME: Record<WorkFirmSheetId, string> = {
  practices: 'Pratiche',
  proceedings: 'Procedimenti',
  events: 'Eventi',
  diary: 'Diario',
  accounting: 'Preventivi e parcelle',
  insolvency: 'Fallimenti e passivo',
  rules: 'Regole',
  holidays: 'Festività',
  lists: 'Liste',
};
