import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { memberName, type DiaryKind, type WorkCardDiaryEntry } from '../../../types/work';
import { MUTED, ReadError, ReadSkeleton, WriteError } from './WorkRegisterParts';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { QUADRO_HEADING } from './workStyles';

/** Who wrote a diary entry: a member, or a name written in the workbook. */
const diaryAuthor = (entry: Pick<WorkCardDiaryEntry, 'author' | 'authorText'>): string | null => memberName(entry.author) ?? entry.authorText ?? null;

const KIND_LABEL: Record<DiaryKind, string> = { note: 'Nota', outcome: 'Esito', rule_validation: 'Regola validata' };

/** The practice's diary, newest first, and a form to add a note or an outcome (dated on the server's day). */
export function WorkPracticeDiary({ practice }: { practice: string }) {
  const diary = useWorkRead(() => workService.diary(practice), practice);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'note' | 'outcome'>('note');
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => workService.createDiaryEntry({ practice, text: text.trim(), kind }), 'Non riesco ad aggiungere la voce. Riprova.')) setText('');
  };
  return (
    <section aria-labelledby="work-diary" className="grid gap-3">
      <h3 id="work-diary" className={QUADRO_HEADING}>Diario</h3>
      <form onSubmit={submit} className="grid gap-2" aria-label="Nuova voce del diario">
        <Textarea aria-label="Testo della voce" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-end gap-2">
          <Select size="lg" aria-label="Tipo di voce" className="w-auto" value={kind} onChange={(e) => setKind(e.target.value as 'note' | 'outcome')}>
            <option value="note">Nota</option>
            <option value="outcome">Esito</option>
          </Select>
          <Button size="lg" type="submit" loading={busy} disabled={text.trim() === ''}>Aggiungi al diario</Button>
        </div>
        <WriteError message={error} />
      </form>
      {diary.failed && <ReadError what="il diario" onRetry={diary.retry} />}
      {diary.loading && !diary.failed && <ReadSkeleton rows={2} />}
      {diary.data && diary.data.length === 0 && <p className={`text-sm ${MUTED}`}>Il diario è vuoto.</p>}
      {diary.data && diary.data.length > 0 && (
        <ul className="grid gap-2">
          {diary.data.map((entry) => (
            <li key={entry.id} className="border-b border-slate-200 pb-2 dark:border-slate-800">
              <p className={`text-xs ${MUTED}`}>
                {formatDateForDisplay(entry.date)} · {KIND_LABEL[entry.kind]}{diaryAuthor(entry) ? ` · ${diaryAuthor(entry)}` : ''}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm text-ink-900 dark:text-ink-50">{entry.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
