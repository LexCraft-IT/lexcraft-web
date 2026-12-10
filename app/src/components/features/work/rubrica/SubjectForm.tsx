import { useRef, useState, type FormEvent } from 'react';
import { Select } from '../../../ui/Select';
import { Textarea } from '../../../ui/Textarea';
import { workService } from '../../../../services/workService';
import type { SubjectCard, SubjectInput, SubjectKind } from '../../../../types/work';
import { FormButtons, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';
import { KIND_LABEL, SUBJECT_FIELDS, type SubjectFieldKey } from './rubricaLabels';
import { subjectFieldErrors } from './subjectChecks';

/**
 * A subject's form, to make one or to change one. A blank field is «nothing» (null) on a change; on a new subject it is
 * left out. A change names the `version` it read: a stale one comes back as the server's words and the card reads again.
 */
export function SubjectForm({ subject, onDone, onCancel }: { subject?: SubjectCard; onDone: (card: SubjectCard) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<SubjectKind>(subject?.kind ?? 'person');
  const [name, setName] = useState(subject?.name ?? '');
  const [values, setValues] = useState<Record<SubjectFieldKey, string>>(() =>
    Object.fromEntries(SUBJECT_FIELDS.map(({ key }) => [key, subject?.[key] ?? ''])) as Record<SubjectFieldKey, string>,
  );
  // The card as the form opened on it: a change is what differs from this, not from a card read again after a conflict.
  const [opened] = useState(subject);
  const [missing, setMissing] = useState(false);
  const [checked, setChecked] = useState(false);
  const fieldErrors = subjectFieldErrors(values);
  const { busy, error, run } = useWorkWrite();
  const first = useRef<HTMLInputElement>(null);
  const set = (key: SubjectFieldKey, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setMissing(true);
      first.current?.focus();
      return;
    }
    setMissing(false);
    setChecked(true);
    if (Object.keys(fieldErrors).length > 0) {
      document.getElementById(`subject-field-${Object.keys(fieldErrors)[0]}`)?.focus();
      return;
    }
    const card = await run(async () => {
      if (subject && opened) {
        const patch: Partial<SubjectInput> = {};
        if (kind !== opened.kind) patch.kind = kind;
        if (name.trim() !== opened.name) patch.name = name.trim();
        for (const { key } of SUBJECT_FIELDS) {
          const next = values[key].trim() || null;
          if (next !== (opened[key] ?? null)) patch[key] = next;
        }
        return workService.updateSubject(subject.id, { ...patch, version: subject.version });
      }
      const input: SubjectInput = { kind, name: name.trim() };
      for (const { key } of SUBJECT_FIELDS) if (values[key].trim()) input[key] = values[key].trim();
      return workService.createSubject(input);
    }, 'Non riesco a salvare il soggetto. Riprova.');
    if (card) onDone(card);
  };

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <Select label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as SubjectKind)} className="md:min-h-11">
        {(Object.keys(KIND_LABEL) as SubjectKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
      </Select>
      <WorkInput ref={first} label="Nome" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required error={missing ? 'Scrivi il nome.' : undefined} />
      {SUBJECT_FIELDS.filter((f) => f.key !== 'notes').map(({ key, label }) => (
        <WorkInput key={key} id={`subject-field-${key}`} label={label} error={checked ? fieldErrors[key] : undefined} value={values[key]} onChange={(e) => set(key, e.target.value)} autoComplete="off" />
      ))}
      <Textarea label="Note" rows={3} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onCancel} saveLabel={subject ? 'Salva' : 'Aggiungi alla rubrica'} />
    </form>
  );
}
