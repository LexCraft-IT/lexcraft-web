import { useEffect, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { workService } from '../../../../services/workService';
import type { WorkExcelOutcome, WorkExcelPreview, WorkExcelRow, WorkExcelSheet } from '../../../../types/work';
import { failureText } from '../WorkSettingsHooks';
import { Live } from '../WorkSettingsKit';
import { workChanged } from '../workStore';
import { CODE_TEXT } from '../workStyles';

/**
 * The import of a workbook (core spec §5.10), in two steps: the file is chosen in the system's dialog and the server
 * answers what it would do, writing nothing; «Importa» then writes all of it, or nothing. The page shows the server's
 * answer as it is and decides nothing: `canApply` is the server's. Nothing of the file is logged or kept: the preview
 * is this component's state, gone with it (the server drops its own after fifteen minutes).
 */

const MUTED = 'text-sm text-slate-600 dark:text-slate-400';
// Not a flex box: the triangle that says it opens is the list marker's.
const SUMMARY = 'cursor-pointer py-3 text-sm font-medium text-ink-900 dark:text-ink-50';

const day = (value: string | null): string => (value === null ? 'nessuna data' : `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`);
const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;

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

function ImportSheet({ sheet }: { sheet: WorkExcelSheet }) {
  return (
    <details>
      <summary className={SUMMARY}>{sheet.name}: {sheet.error ? 'non si può leggere' : countsLine(sheet.counts)}</summary>
      <div className="grid gap-2 pb-2 pl-4">
        {sheet.error && <p className="text-sm text-red-800 dark:text-red-300">{sheet.error}</p>}
        {sheet.warnings.map((text) => <p key={text} className={MUTED}>{text}</p>)}
        {sheet.rows.length > 0 && <ul>{sheet.rows.map((row) => <ImportRow key={row.line} row={row} />)}</ul>}
        {sheet.truncated && <p className={MUTED}>L’elenco è troppo lungo: qui ci sono solo le prime righe. I conteggi sono completi.</p>}
      </div>
    </details>
  );
}

function Preview({ preview }: { preview: WorkExcelPreview }) {
  const { blocking, ignoredSheets, indirectDates, nextChecks, sheets, totals } = preview;
  return (
    <>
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
      <div>{sheets.map((sheet) => <ImportSheet key={sheet.id} sheet={sheet} />)}</div>
      {ignoredSheets.length > 0 && <p className={MUTED}>Fogli che non fanno parte del registro, ignorati: {ignoredSheets.join(', ')}.</p>}
    </>
  );
}

export function WorkExcelImport() {
  const [preview, setPreview] = useState<WorkExcelPreview | null>(null);
  const [busy, setBusy] = useState<'preview' | 'apply' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const chooser = useRef<HTMLButtonElement>(null);
  const shown = useRef(false);
  // The preview takes the place of the button pressed: the focus goes to its title, and back to the button when it closes.
  useEffect(() => {
    if (preview) heading.current?.focus();
    else if (shown.current) chooser.current?.focus();
    shown.current = preview !== null;
  }, [preview]);

  async function choose() {
    setBusy('preview');
    setDone(null);
    setFailure(null);
    try {
      setPreview(await workService.previewExcelImport());
    } catch (e) {
      // «Importazione annullata.» too: a dialog closed without a choice, said as the server said it.
      setFailure(failureText(e));
    } finally {
      setBusy(null);
    }
  }

  async function apply(held: WorkExcelPreview) {
    setBusy('apply');
    setFailure(null);
    try {
      const answer = await workService.applyExcelImport(held.previewId);
      const skipped = answer.skipped.conflict + answer.skipped.invalid;
      const next = answer.nextChecks.count;
      setDone(
        `Importazione riuscita: ${many(answer.created, 'riga creata', 'righe create')}, ${many(answer.updated, 'modificata', 'modificate')}, ${many(skipped, 'saltata', 'saltate')}.` +
          (next > 0 ? ` In più, ${many(next, 'nuova verifica creata da una ricorrente', 'nuove verifiche create da quelle ricorrenti')}.` : ''),
      );
      workChanged();
    } catch (e) {
      setFailure(failureText(e));
    } finally {
      // Taken or refused, the server no longer holds this preview: another one starts from the file.
      setPreview(null);
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
      <div className="grid gap-1">
        <h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Importa da Excel</h4>
        <p className={MUTED}>Parti da un file esportato da qui. Prima vedi che cosa cambierebbe: finché non premi «Importa» non si scrive nulla. L’importazione non elimina mai niente.</p>
      </div>

      {!preview && (
        <div>
          <Button ref={chooser} variant="secondary" size="lg" icon={<FileUp size={16} aria-hidden />} loading={busy === 'preview'} disabled={busy !== null} onClick={() => void choose()}>
            Scegli il file da importare
          </Button>
        </div>
      )}

      {preview && (
        <section className="grid gap-3" aria-labelledby="work-excel-preview">
          <h5 id="work-excel-preview" ref={heading} tabIndex={-1} className="text-sm font-semibold text-ink-900 outline-none dark:text-ink-50">
            Anteprima: non è stato ancora scritto nulla
          </h5>
          <Preview preview={preview} />
          <div className="flex flex-wrap gap-2">
            <Button size="lg" loading={busy === 'apply'} disabled={busy !== null || !preview.canApply || preview.totals.create + preview.totals.update === 0} onClick={() => void apply(preview)}>
              Importa
            </Button>
            <Button variant="secondary" size="lg" disabled={busy !== null} onClick={() => setPreview(null)}>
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
