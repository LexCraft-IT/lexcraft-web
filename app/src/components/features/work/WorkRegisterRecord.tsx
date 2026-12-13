import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { MemberRef, WorkListName } from '../../../types/work';
import { PersonalLegend, PersonalMark } from './PersonalMark';
import { choosableMembers, memberLabel, useWorkMembers } from './useWorkMembers';
import { FormButtons, MUTED, WriteError, WorkInput } from './WorkRegisterParts';
import { eurosText, parseEuros } from './addebiti/addebitiFormat';
import { useReportDirty } from './WorkDirtyGuard';

/**
 * A row's fields read and edited where they stand: `dl` of the filled ones, «Modifica» turns it into one short form
 * (the order of `fields` is what a lawyer fills first), «Salva» sends only what changed with the version read. The
 * caller's `onSave` does the write (`useWorkWrite`) and says whether it landed; a refusal stays in `error`, in the
 * server's words, and the form keeps what was typed with the fresh row shown over it, never overwriting silently.
 */
export interface RecordField {
  key: string;
  label: string;
  /** `member`: a choice among the firm's members; the key is the id written (`responsibleMemberId`), `memberOf` the member read. */
  kind: 'text' | 'area' | 'select' | 'cents' | 'bool' | 'date' | 'time' | 'number' | 'member';
  /** For a `member` field: the key of the `MemberRef` the row answers (`responsible`). */
  memberOf?: string;
  /** A select's choices, value to words. */
  options?: Record<string, string>;
  /** False: no empty choice (a status). */
  nullable?: boolean;
  /** A text that must not be empty (an event's title). */
  required?: boolean;
  /** The firm's list a text suggests values from (`datalist`; any text is still allowed). */
  list?: WorkListName;
  show?: (values: Record<string, unknown>) => boolean;
  help?: string;
}

type Draft = Record<string, string | boolean>;

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

/**
 * The members a member field offers: those in the firm, and the one the row names even before the list is read (or if he
 * left), so the field never shows «Nessuno» for a row that names someone.
 */
function memberOptions(members: ReturnType<typeof useWorkMembers>['members'], current: MemberRef | null | undefined): Array<Pick<MemberRef, 'id' | 'name' | 'shortName' | 'state'>> {
  const offered: Array<Pick<MemberRef, 'id' | 'name' | 'shortName' | 'state'>> = choosableMembers(members, current?.id);
  return current && !offered.some((member) => member.id === current.id) ? [current, ...offered] : offered;
}

/** What a field holds as the row answers it: a member field reads the id of the member the row names. */
function valueOf(field: RecordField, values: Record<string, unknown>): unknown {
  if (field.kind === 'member') return (values[field.memberOf ?? ''] as MemberRef | null | undefined)?.id ?? null;
  return values[field.key];
}

function shown(field: RecordField, values: Record<string, unknown>): string | null {
  if (field.kind === 'member') return memberLabel(values[field.memberOf ?? ''] as MemberRef | null | undefined);
  const value = values[field.key];
  if (value === null || value === undefined || value === '') return null;
  switch (field.kind) {
    case 'bool':
      return value === true ? 'Sì' : null;
    case 'cents':
      return euro.format((value as number) / 100);
    case 'date':
      return formatDateForDisplay(value as string);
    case 'select':
      return field.options?.[value as string] ?? String(value);
    default:
      return String(value);
  }
}

function toDraft(field: RecordField, value: unknown): string | boolean {
  if (field.kind === 'bool') return value === true;
  if (value === null || value === undefined) return '';
  return field.kind === 'cents' ? eurosText(value as number) : String(value);
}

function fromDraft(field: RecordField, draft: string | boolean): unknown {
  if (field.kind === 'bool') return draft;
  const text = String(draft).trim();
  if (text === '') return null;
  // Not an amount: undefined, which the form refuses before it sends (never NaN, never a guessed number).
  if (field.kind === 'cents') return parseEuros(text) ?? undefined;
  if (field.kind === 'number') return Number(text);
  return text;
}

/** The fields the user touched whose written value is not the one read (an untouched field is never sent: it may be someone else's newer value). */
function changes(fields: RecordField[], values: Record<string, unknown>, draft: Draft, touched: ReadonlySet<string>): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const field of fields.filter((f) => touched.has(f.key))) {
    const next = fromDraft(field, draft[field.key] ?? '');
    const before = field.kind === 'bool' ? values[field.key] === true : (valueOf(field, values) ?? null);
    if (next !== before) patch[field.key] = next;
  }
  return patch;
}

function Suggestions({ id, list }: { id: string; list: WorkListName }) {
  const [values, setValues] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    workService.list(list).then(
      (items) => live && setValues(items.map((item) => item.value)),
      // The suggestions are a help: the field works without them.
      (error: { status?: number } | null) => console.warn('[work] a list could not be read', error?.status ?? 'no answer'),
    );
    return () => {
      live = false;
    };
  }, [list]);
  return <datalist id={id}>{values.map((value) => <option key={value} value={value} />)}</datalist>;
}

function RecordForm({ model, fields, values, version, onSave, busy, error, onCancel, idPrefix, editLabel }: Props & { onCancel: () => void }) {
  const [initial] = useState<Draft>(() => Object.fromEntries(fields.map((field) => [field.key, toDraft(field, valueOf(field, values))])));
  const [draft, setDraft] = useState<Draft>(initial);
  const people = useWorkMembers();
  const members = people.members;
  const form = useRef<HTMLFormElement>(null);
  const touched = useRef(new Set<string>());
  // The version the typed values were started from: when the row's moves on (a stale 409, a change elsewhere) the form stays,
  // with what was typed, and the fresh row is shown over it; nothing is sent until the user saves again.
  const [started] = useState(version);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('input:not([type=checkbox]), select, textarea')?.focus();
  }, []);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const set = (key: string, value: string | boolean) => {
    touched.current.add(key);
    setProblems((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== key)));
    setDraft((d) => ({ ...d, [key]: value }));
  };
  // What a field's `show` reads is what is typed, so a choice that hides another field hides it at once.
  const current = { ...values, ...Object.fromEntries(fields.map((field) => [field.key, fromDraft(field, draft[field.key] ?? '')])) };
  const visible = fields.filter((field) => field.show?.(current) ?? true);
  // Something typed that differs from the row: the sheet asks before it is thrown away.
  useReportDirty(fields.some((field) => draft[field.key] !== initial[field.key]));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const bad = Object.fromEntries(
      visible
        .filter((f) => f.kind === 'cents' && touched.current.has(f.key) && String(draft[f.key] ?? '').trim() !== '' && fromDraft(f, draft[f.key] ?? '') === undefined)
        .map((f) => [f.key, 'Scrivi l’importo in euro, per esempio 1.250,00.']),
    );
    setProblems(bad);
    if (Object.keys(bad).length > 0) return;
    const patch = changes(visible, values, draft, touched.current);
    if (Object.keys(patch).length === 0) return onCancel();
    if (await onSave(patch)) onCancel();
  };
  return (
    <form ref={form} onSubmit={submit} className="grid gap-3" aria-label={editLabel}>
      {version !== started && (
        <section aria-label="Dati aggiornati" className="grid gap-2 border-l-2 border-amber-500 pl-3">
          <p className="text-sm font-medium text-ink-900 dark:text-ink-50">I dati sono cambiati nel frattempo. Questi sono quelli attuali; nel modulo restano i valori che hai scritto: controllali e salva di nuovo.</p>
          <RecordList model={model} fields={fields} values={values} />
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((field) => {
          const id = `${idPrefix}-${field.key}`;
          const label = (
            <label htmlFor={id} className={FIELD_LABEL}>
              {field.label} <PersonalMark model={model} field={field.key} />
            </label>
          );
          const value = draft[field.key] ?? '';
          if (field.kind === 'bool') {
            return (
              <label key={field.key} className="flex min-h-11 items-center gap-2 text-sm text-ink-900 dark:text-ink-50 sm:col-span-2">
                <input type="checkbox" className="size-5" checked={value === true} onChange={(e) => set(field.key, e.target.checked)} />
                {field.label}
              </label>
            );
          }
          return (
            <div key={field.key} className={field.kind === 'area' ? 'sm:col-span-2' : undefined}>
              {label}
              {field.kind === 'member' ? (
                <>
                <Select
                  size="lg"
                  id={id}
                  value={String(value)}
                  // Unreadable members: the row's own member stays shown, and nothing can be chosen.
                  disabled={people.failed}
                  helperText={people.failed ? 'Non riesco a leggere le persone dello studio.' : undefined}
                  onChange={(e) => set(field.key, e.target.value)}
                >
                  <option value="">Nessuno</option>
                  {memberOptions(members, values[field.memberOf ?? ''] as MemberRef | null | undefined).map((member) => (
                    <option key={member.id} value={member.id}>{memberLabel(member)}</option>
                  ))}
                </Select>
                {field.help && <p className={cn('mt-1 text-xs', MUTED)}>{field.help}</p>}
                </>
              ) : field.kind === 'select' ? (
                <Select size="lg" id={id} value={String(value)} onChange={(e) => set(field.key, e.target.value)}>
                  {field.nullable !== false && <option value="">—</option>}
                  {Object.entries(field.options ?? {}).map(([key, words]) => <option key={key} value={key}>{words}</option>)}
                </Select>
              ) : field.kind === 'area' ? (
                <Textarea id={id} rows={3} value={String(value)} onChange={(e) => set(field.key, e.target.value)} />
              ) : (
                <>
                  <WorkInput
                    id={id}
                    type={field.kind === 'text' || field.kind === 'cents' ? 'text' : field.kind}
                    min={field.kind === 'number' ? 0 : undefined}
                    error={problems[field.key]}
                    inputMode={field.kind === 'cents' ? 'decimal' : undefined}
                    list={field.list ? `${id}-list` : undefined}
                    required={field.required}
                    helperText={field.help}
                    value={String(value)}
                    onChange={(e) => set(field.key, e.target.value)}
                  />
                  {field.list && <Suggestions id={`${id}-list`} list={field.list} />}
                </>
              )}
            </div>
          );
        })}
      </div>
      <PersonalLegend model={model} fields={visible.map((field) => field.key)} />
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onCancel} />
    </form>
  );
}

/** The filled fields, as a `dl`. */
function RecordList({ model, fields, values }: { model: string; fields: RecordField[]; values: Record<string, unknown> }) {
  const rows = fields.filter((field) => (field.show?.(values) ?? true) && shown(field, values) !== null);
  if (rows.length === 0) return null;
  return (
    <>
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(8rem,12rem)_1fr]">
      {rows.map((field) => (
        <div key={field.key} className="contents">
          <dt className={cn('text-xs font-semibold', MUTED)}>
            {field.label} <PersonalMark model={model} field={field.key} />
          </dt>
          <dd className="min-w-0 whitespace-pre-wrap break-words text-ink-900 dark:text-ink-50">{shown(field, values)}</dd>
        </div>
      ))}
    </dl>
    <PersonalLegend model={model} fields={rows.map((field) => field.key)} />
    </>
  );
}

interface Props {
  /** The data-class model of `GET /classes` («WorkPractice»), for the personal marks. */
  model: string;
  fields: RecordField[];
  values: Record<string, unknown>;
  version: number;
  onSave: (patch: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  error: string | null;
  /** The edit button's name: «Modifica i dati della pratica». */
  editLabel: string;
  /** What the field ids start with, so two records on a page never share one. */
  idPrefix: string;
}

export function WorkRegisterRecord({ model, fields, values, version, onSave, busy, error, editLabel, idPrefix }: Props) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  if (editing) {
    return <RecordForm {...{ model, fields, values, version, onSave, busy, error, idPrefix, editLabel }} onCancel={() => setEditing(false)} />;
  }
  return (
    <div className="grid gap-2">
      <RecordList model={model} fields={fields} values={values} />
      <div>
        <Button ref={editButton} variant="secondary" icon={<Pencil size={16} aria-hidden />} onClick={() => setEditing(true)} aria-label={editLabel}>
          Modifica
        </Button>
      </div>
    </div>
  );
}
