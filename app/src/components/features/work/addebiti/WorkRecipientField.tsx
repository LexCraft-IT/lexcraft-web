import { useEffect, useState } from 'react';
import { workService } from '../../../../services/workService';
import type { SubjectRef, SubjectRow } from '../../../../types/work';
import { Button } from '../../../ui/Button';
import { MUTED, WorkInput } from '../WorkRegisterParts';

/**
 * «A chi si chiede»: the recipient of a document, a subject of the address book. Search by name (`GET /subjects?q=`), choose
 * one; a new subject is made in the Rubrica, not here. `value` is the subject now named; `onChange` gets it, or null.
 */
export function WorkRecipientField({ value, onChange }: { value: SubjectRef | null; onChange: (subject: SubjectRef | null) => void }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<SubjectRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      workService.subjects({ q: text }).then(
        (list) => live && (setRows(list.items), setFailed(false)),
        () => live && setFailed(true),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);
  const shown = q.trim().length < 2 ? null : rows;
  return (
    <div className="grid gap-2" role="group" aria-label="Destinatario">
      <p className="text-sm">
        <span className={MUTED}>Destinatario: </span>
        {value ? <strong className="font-medium">{value.name}</strong> : <span>nessuno</span>}
        {value && (
          <Button size="lg" variant="quiet" type="button" className="ml-2" onClick={() => onChange(null)}>Togli</Button>
        )}
      </p>
      <WorkInput label="Cerca nella Rubrica" value={q} onChange={(e) => setQ(e.target.value)} helperText="Scrivi almeno due lettere del nome. Un nome nuovo si aggiunge prima nella Rubrica." autoComplete="off" />
      {failed && <p role="alert" className="text-sm text-red-800 dark:text-red-300">Non riesco a cercare nella Rubrica.</p>}
      {shown && !failed && (
        <ul aria-label="Risultati della ricerca" className="grid">
          {shown.length === 0 && <li className={`py-2 text-sm ${MUTED}`}>Nessun nome trovato.</li>}
          {shown.map((subject) => (
            <li key={subject.id} className="border-t border-slate-200 first:border-t-0 dark:border-slate-800">
              <Button
                size="lg"
                variant="quiet"
                type="button"
                className="h-auto w-full justify-start py-1.5 text-left"
                onClick={() => {
                  onChange({ id: subject.id, name: subject.name });
                  setQ('');
                  setRows(null);
                }}
              >
                {subject.name}
                {subject.taxCode && <span className={`ml-2 text-xs font-normal ${MUTED}`}>{subject.taxCode}</span>}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
