import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Modal } from '../../ui/Modal';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { workService } from '../../../services/workService';
import type { RulePreview, WorkRule } from '../../../types/work';
import { failureText, type WriteNote } from './WorkSettingsHooks';
import { Live } from './WorkSettingsKit';
import { choosableMembers, memberLabel, useWorkMembers } from './useWorkMembers';

type Suspension = 'not_stated' | 'yes' | 'no';

/** «Prova la regola»: the date it gives for an origin day, with the notes the server returns. Nothing is saved. */
export function WorkRulePreview({ rule, onClose }: { rule: WorkRule; onClose: () => void }) {
  const firstRef = useRef<HTMLInputElement>(null);
  const [origin, setOrigin] = useState('');
  const [suspension, setSuspension] = useState<Suspension>('not_stated');
  const [court, setCourt] = useState('');
  const [answer, setAnswer] = useState<RulePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!origin) return setError('Indica il giorno di origine.');
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      setAnswer(await workService.previewRule(rule.code, { origin, suspension, court: court.trim() || undefined }));
    } catch (err) {
      setError(failureText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} initialFocusRef={firstRef} title={`Prova la regola «${rule.description}»`} description={`${rule.code} · Mostra la data che la regola darebbe; non salva nulla.`} size="md">
      <form onSubmit={submit} className="grid gap-3" noValidate>
        <Input ref={firstRef} label="Giorno di origine" type="date" value={origin} onChange={(e) => setOrigin(e.target.value)} />
        <Select size="lg" label="Sospensione feriale" value={suspension} onChange={(e) => setSuspension(e.target.value as Suspension)}>
          <option value="not_stated">Non indicata</option>
          <option value="yes">Si applica</option>
          <option value="no">Non si applica</option>
        </Select>
        <Input label="Ufficio giudiziario (facoltativo, per i suoi giorni festivi)" value={court} onChange={(e) => setCourt(e.target.value)} />
        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={busy}>Calcola</Button>
        </div>
        <div role="status" aria-live="polite" className="min-h-5 text-sm text-ink-800 dark:text-ink-100">
          {error && <p role="alert" className="font-medium text-red-700 dark:text-red-300">{error}</p>}
          {answer?.ok === false && <p>{answer.refused}</p>}
          {answer?.ok && (
            <div className="grid gap-1">
              <p className="font-medium">Data calcolata: {formatDateForDisplay(answer.day)}</p>
              {answer.marks.length > 0 && (
                <ul className="list-disc pl-5 text-slate-700 dark:text-slate-300">
                  {answer.marks.map((m) => <li key={m.code}>{m.text}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

/** «Convalida»: says plainly what the lawyer attests, and asks which member of the firm (the session's own by default). The computed terms rely on it. */
export function WorkRuleValidate({ rule, onClose, onValidate, busy, note }: {
  note: WriteNote | null;
  rule: WorkRule;
  onClose: () => void;
  /** `by`: a member's id; '' is the session's own member. */
  onValidate: (rule: WorkRule, by: string) => Promise<boolean>;
  busy: boolean;
}) {
  const firstRef = useRef<HTMLSelectElement>(null);
  const { members, self } = useWorkMembers();
  const [chosen, setChosen] = useState<string | null>(null);
  const by = chosen ?? self?.id ?? '';
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await onValidate(rule, by === self?.id ? '' : by)) onClose();
  }
  return (
    <Modal isOpen onClose={onClose} initialFocusRef={firstRef} title={`Convalida la regola ${rule.code}`} size="md">
      <form onSubmit={submit} className="grid gap-3" noValidate>
        <p className="text-sm text-ink-800 dark:text-ink-100">
          Confermi di aver verificato questa regola sulla norma? I termini calcolati si fidano della regola: se è sbagliata, lo sono anche le date.
          Resterà registrato chi l’ha convalidata, e sulle pratiche con termini calcolati con questa regola si aggiunge una nota nel diario.
        </p>
        <Select ref={firstRef} size="lg" label="Chi ha verificato la regola" value={by} onChange={(e) => setChosen(e.target.value)}>
          {!self && <option value="">Io</option>}
          {choosableMembers(members, null).map((member) => <option key={member.id} value={member.id}>{memberLabel(member)}{member.isSelf ? ' (io)' : ''}</option>)}
        </Select>
        <Live note={note?.kind === 'error' ? note : null} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>Annulla</Button>
          <Button type="submit" size="lg" loading={busy}>Ho verificato: convalida</Button>
        </div>
      </form>
    </Modal>
  );
}
