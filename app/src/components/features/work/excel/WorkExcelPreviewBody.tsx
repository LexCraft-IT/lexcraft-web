import type { ReactNode } from 'react';
import { Select } from '../../../ui/Select';
import type { WorkExcelOutcome, WorkExcelPersonChoice, WorkExcelPreview, WorkExcelRefusal, WorkExcelRow, WorkExcelSheet, WorkExcelSubjectChoice } from '../../../../types/work';
import { memberLabel, useWorkMembers } from '../useWorkMembers';
import { CODE_TEXT } from '../workStyles';
import { MUTED } from './workExcelStyles';
import { APPLYING, MEMBER_PICK, NEW_SUBJECT, many, type ExcelPicks } from './useWorkExcelImport';

/**
 * What the server's preview of a workbook says, drawn as it says it: the format recognised, the counts, what blocks, the checks
 * the file closes, the dates it moves, the sheets row by row, and, for the firm's workbook, the choices the lawyer must make
 * before «Importa» (spec 2026-12-17 §3, §4). The page decides nothing here: it asks, and the answers go back in the apply's body
 * (`useWorkExcelImport`). Shared by Work's settings and the page of the practices.
 */

// Not a flex box: the triangle that says it opens is the list marker's.
const SUMMARY = 'cursor-pointer py-3 text-sm font-medium text-ink-900 dark:text-ink-50';
const LEGEND = 'text-sm font-semibold text-ink-900 dark:text-ink-50';

const day = (value: string | null): string => (value === null ? 'nessuna data' : `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`);

const OUTCOME: Record<WorkExcelOutcome, string> = { create: 'Nuova', update: 'Modificata', unchanged: 'Invariata', conflict: 'In conflitto, saltata', invalid: 'Non valida, saltata' };
const countsLine = (c: Record<WorkExcelOutcome, number>): string =>
  [many(c.create, 'riga nuova', 'righe nuove'), many(c.update, 'modificata', 'modificate'), many(c.unchanged, 'invariata', 'invariate'), many(c.conflict + c.invalid, 'saltata', 'saltate')].join(' · ');

function ImportRow({ row }: { row: WorkExcelRow }) {
  return (
    <li className="grid gap-1 border-b border-slate-200 py-2 text-sm text-ink-900 last:border-b-0 dark:border-slate-800 dark:text-ink-50">
      <p>
        <span className={CODE_TEXT}>Riga {row.line}{row.code ? ` · ${row.code}` : ''}</span> — {OUTCOME[row.outcome]}
      </p>
      {row.reasons.map((text) => <p key={text} className="text-red-800 dark:text-red-300">{text}</p>)}
      {row.notes.map((text) => <p key={text} className="text-amber-800 dark:text-amber-300">{text}</p>)}
      {row.changes.length > 0 && (
        <ul className="grid gap-0.5 [overflow-wrap:anywhere]">
          {row.changes.map((change) => (
            <li key={change.field}>
              {change.field}: {row.outcome === 'update' && <>{change.before ?? 'vuoto'} → </>}{change.after ?? 'vuoto'}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** «35 righe: Evento senza data e senza calcolo…»: the reason is the server's, with its own full stop. */
const refusalLine = (entry: WorkExcelRefusal): string => `${many(entry.rows, 'riga', 'righe')}: ${entry.reason}`;

function ImportSheet({ sheet }: { sheet: WorkExcelSheet }) {
  // `?? []`: a server that does not send `refusedBy` yet leaves the sheet as it was.
  const refusedBy = sheet.refusedBy ?? [];
  const refused = refusedBy.length > 0;
  // Created rows the import had to adjust (a calculation it could not keep, say): not an error, a note, and also `?? []` for an older server.
  const adjustedBy = sheet.adjustedBy ?? [];
  const adjusted = adjustedBy.length > 0;
  const list = sheet.rows.length > 0 && <ul>{sheet.rows.map((row, index) => <ImportRow key={`${row.line}:${index}`} row={row} />)}</ul>;
  // A sheet that refuses or adjusts rows opens on why, which is what the lawyer must read; its list of rows (up to five hundred) waits behind a second click.
  return (
    <details open={refused || adjusted}>
      <summary className={SUMMARY}>{sheet.name}: {sheet.error ? 'non si può leggere' : countsLine(sheet.counts)}</summary>
      <div className="grid gap-2 pb-2 pl-4">
        {sheet.error && <p className="text-sm text-red-800 dark:text-red-300">{sheet.error}</p>}
        {sheet.warnings.map((text) => <p key={text} className={MUTED}>{text}</p>)}
        {refused && (
          <div className="grid gap-1 text-sm text-ink-900 dark:text-ink-50">
            <p className="font-medium">Righe non importate:</p>
            <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
              {refusedBy.map((entry) => <li key={entry.reason}>{refusalLine(entry)}</li>)}
            </ul>
          </div>
        )}
        {adjusted && (
          <div className="grid gap-1 text-sm text-amber-800 dark:text-amber-300">
            <p className="font-medium">Righe importate con una correzione:</p>
            <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
              {adjustedBy.map((entry) => <li key={entry.reason}>{refusalLine(entry)}</li>)}
            </ul>
          </div>
        )}
        {(refused || adjusted) && list ? (
          <details>
            <summary className={SUMMARY}>Elenco delle righe</summary>
            {list}
          </details>
        ) : (
          list
        )}
        {sheet.truncated && <p className={MUTED}>L’elenco è troppo lungo: qui ci sono solo le prime righe. I conteggi sono completi.</p>}
      </div>
    </details>
  );
}

/** The format the file was recognised as, by its headers: «Formato LexCraft», «Scadenzario dello studio (v3)». */
const formatLine = (preview: WorkExcelPreview): string => (preview.format.id === 'lexcraft' ? 'Formato LexCraft' : preview.format.name);

const PERSON_WHY: Record<'composite' | 'party', string> = {
  composite: 'Sono più persone nello stesso campo: non si crea una persona con questo nome.',
  party: 'È anche il nome di una parte (cliente, controparte…): non si crea una persona con questo nome.',
};

const rowsLine = (rows: number, sheets: string[]): string => `${many(rows, 'riga', 'righe')}${sheets.length > 0 ? `: ${sheets.join(', ')}` : ''}.`;

const KIND: Record<string, string> = { person: 'persona', organisation: 'organizzazione' };

/** One name of the file that is no member of the firm: «Crea persona», «È …» (a member), or «Lascia vuoto». */
function PersonChoice({ entry, pick, members, onPick }: { entry: WorkExcelPersonChoice; pick: string; members: ReactNode; onPick: (pick: string) => void }) {
  const why = entry.reason === null ? null : PERSON_WHY[entry.reason];
  return (
    <li>
      <Select label={entry.name} size="lg" value={pick} onChange={(e) => onPick(e.target.value)} helperText={[rowsLine(entry.rows, entry.sheets), why].filter(Boolean).join(' ')}>
        <option value="">Scegli…</option>
        {entry.reason === null && <option value="create">Crea persona</option>}
        {members}
        <option value="leave">Lascia vuoto</option>
      </Select>
    </li>
  );
}

function PeopleChoices({ people, picks, onPick }: { people: WorkExcelPersonChoice[]; picks: ExcelPicks['people']; onPick: (key: string, pick: string) => void }) {
  const { members, failed } = useWorkMembers();
  const choosable = members.filter((member) => member.state !== 'left');
  const options = choosable.length > 0 && (
    <optgroup label="È un membro dello studio">
      {choosable.map((member) => <option key={member.id} value={`${MEMBER_PICK}${member.id}`}>È {memberLabel(member)}</option>)}
    </optgroup>
  );
  return (
    <fieldset className="grid gap-3">
      <legend className={LEGEND}>Persone che non sono membri dello studio</legend>
      <p className={MUTED}>
        Nel file ci sono nomi che non corrispondono a nessun membro. Per ognuno scegli: crearlo come persona, dire quale membro è, o lasciare vuoto il campo.
        {people.some((entry) => (entry.suggested ?? null) !== null) && ' Dove posso, ho già indicato la risposta più probabile: puoi cambiarla.'}
      </p>
      {failed && <p className={MUTED}>Non riesco a leggere i membri dello studio: per ora «È …» non è disponibile.</p>}
      <ul className="grid gap-3">
        {people.map((entry) => <PersonChoice key={entry.key} entry={entry} pick={picks[entry.key] ?? ''} members={options} onPick={(pick) => onPick(entry.key, pick)} />)}
      </ul>
    </fieldset>
  );
}

function SubjectChoice({ entry, pick, onPick }: { entry: WorkExcelSubjectChoice; pick: string; onPick: (pick: string) => void }) {
  return (
    <li>
      <Select label={entry.name} size="lg" value={pick} onChange={(e) => onPick(e.target.value)} helperText={`${rowsLine(entry.rows, [])} Più soggetti della rubrica hanno questo nome.`}>
        <option value="">Scegli…</option>
        {entry.candidates.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.name} ({[KIND[candidate.kind] ?? candidate.kind, candidate.pec].filter(Boolean).join(', ')})
          </option>
        ))}
        <option value={NEW_SUBJECT}>Uno nuovo</option>
      </Select>
    </li>
  );
}

function SubjectChoices({ subjects, picks, onPick }: { subjects: WorkExcelSubjectChoice[]; picks: ExcelPicks['subjects']; onPick: (key: string, pick: string) => void }) {
  return (
    <fieldset className="grid gap-3">
      <legend className={LEGEND}>Parti da riconoscere</legend>
      <p className={MUTED}>Questi nomi possono essere più di un soggetto della rubrica. Scegli quello giusto, o «Uno nuovo».</p>
      <ul className="grid gap-3">
        {subjects.map((entry) => <SubjectChoice key={entry.key} entry={entry} pick={picks[entry.key] ?? ''} onPick={(pick) => onPick(entry.key, pick)} />)}
      </ul>
    </fieldset>
  );
}

interface Props {
  preview: WorkExcelPreview;
  picks: ExcelPicks;
  missing: number;
  onPickPerson: (key: string, pick: string) => void;
  onPickSubject: (key: string, pick: string) => void;
}

export function WorkExcelPreviewBody({ preview, picks, missing, onPickPerson, onPickSubject }: Props) {
  const { blocking, choices, ignoredSheets, indirectDates, nextChecks, sheets, totals } = preview;
  return (
    <>
      <p className="text-sm font-medium text-ink-900 dark:text-ink-50">{formatLine(preview)}</p>
      <p className="text-sm text-ink-900 dark:text-ink-50">{countsLine(totals)}</p>
      {blocking.length > 0 && (
        <div role="alert" className="grid gap-1 text-sm font-medium text-red-700 dark:text-red-300">
          <p>Così com’è il file non si può importare:</p>
          <ul className="list-disc pl-5">{blocking.map((text) => <li key={text}>{text}</li>)}</ul>
        </div>
      )}
      {nextChecks.count > 0 && (
        <div className="grid gap-1 text-sm text-ink-900 dark:text-ink-50">
          <p className="font-medium">{nextChecks.text}</p>
          <ul className="list-disc pl-5">
            {nextChecks.rows.map((row) => <li key={row.code}>{row.code}, «{row.title}», {day(row.date)} (dopo {row.after})</li>)}
          </ul>
          {nextChecks.truncated && <p className={MUTED}>Qui ci sono solo le prime.</p>}
        </div>
      )}
      {indirectDates.count > 0 && (
        <details>
          <summary className={SUMMARY}>{indirectDates.text}</summary>
          <ul className="list-disc pb-2 pl-9 text-sm text-ink-900 dark:text-ink-50">
            {indirectDates.rows.map((row) => <li key={row.code}>{row.code}: {day(row.before)} → {day(row.after)}</li>)}
          </ul>
          {indirectDates.truncated && <p className={MUTED}>Qui ci sono solo le prime.</p>}
        </details>
      )}
      {choices.people.length > 0 && <PeopleChoices people={choices.people} picks={picks.people} onPick={onPickPerson} />}
      {choices.subjects.length > 0 && <SubjectChoices subjects={choices.subjects} picks={picks.subjects} onPick={onPickSubject} />}
      {missing > 0 && <p role="status" className={MUTED}>{missing === 1 ? 'Manca una scelta: finché non l’hai fatta non puoi importare.' : `Mancano ${missing} scelte: finché non le hai fatte non puoi importare.`}</p>}
      <div>{sheets.map((sheet) => <ImportSheet key={sheet.id} sheet={sheet} />)}</div>
      {ignoredSheets.length > 0 && <p className={MUTED}>Fogli che non fanno parte del registro, ignorati: {ignoredSheets.join(', ')}.</p>}
    </>
  );
}

/**
 * Under «Importa»: while the apply runs it says that it is one transaction over the whole file and that LexCraft must not be
 * closed. The live region is there, empty, from the moment the preview is, and only its words change when `running` turns true:
 * a region mounted already full is not announced by a screen reader.
 */
export function ApplyingNote({ running }: { running: boolean }) {
  return <p role="status" className={running ? 'text-sm font-medium text-ink-900 dark:text-ink-50' : 'sr-only'}>{running ? APPLYING : ''}</p>;
}
