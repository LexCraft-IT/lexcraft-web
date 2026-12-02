import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { WorkListName } from '../../../types/work';
import { PersonalMark } from './PersonalMark';
import { FormButtons, MUTED, WriteError, WorkInput } from './WorkRegisterParts';

/**
 * A row's fields read and edited where they stand: `dl` of the filled ones, «Modifica» turns it into one short form
 * (the order of `fields` is what a lawyer fills first), «Salva» sends only what changed with the version read. The
 * caller's `onSave` does the write (`useWorkWrite`) and says whether it landed; a refusal stays in `error`, in the
 * server's words, and the form is rebuilt on the fresh row (its `version` is its key), never overwriting silently.
 */
export interface RecordField {
  key: string;
  label: string;
  kind: 'text' | 'area' | 'select' | 'cents' | 'bool' | 'date' | 'time' | 'number';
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

function shown(field: RecordField, value: unknown): string | null {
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
  return field.kind === 'cents' ? ((value as number) / 100).toFixed(2) : String(value);
}

function fromDraft(field: RecordField, draft: string | boolean): unknown {
  if (field.kind === 'bool') return draft;
  const text = String(draft).trim();
  if (text === '') return null;
  if (field.kind === 'cents') return Math.round(Number(text) * 100);
  if (field.kind === 'number') return Number(text);
  return text;
}

/** The fields whose written value is not the one read. */
function changes(fields: RecordField[], values: Record<string, unknown>, draft: Draft): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const field of fields) {
    const next = fromDraft(field, draft[field.key] ?? '');
    const before = field.kind === 'bool' ? values[field.key] === true : (values[field.key] ?? null);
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

function RecordForm({ model, fields, values, onSave, busy, error, onCancel, idPrefix, editLabel }: Omit<Props, 'version'> & { onCancel: () => void }) {
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(fields.map((field) => [field.key, toDraft(field, values[field.key])])));
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('input:not([type=checkbox]), select, textarea')?.focus();
  }, []);
  const set = (key: string, value: string | boolean) => setDraft((d) => ({ ...d, [key]: value }));
  // What a field's `show` reads is what is typed, so a choice that hides another field hides it at once.
  const current = { ...values, ...Object.fromEntries(fields.map((field) => [field.key, fromDraft(field, draft[field.key] ?? '')])) };
  const visible = fields.filter((field) => field.show?.(current) ?? true);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const patch = changes(visible, values, draft);
    if (Object.keys(patch).length === 0) return onCancel();
    if (await onSave(patch)) onCancel();
  };
  return (
    <form ref={form} onSubmit={submit} className="grid gap-3" aria-label={editLabel}>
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
              {field.kind === 'select' ? (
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
                    type={field.kind === 'text' ? 'text' : field.kind === 'cents' || field.kind === 'number' ? 'number' : field.kind}
                    step={field.kind === 'cents' ? '0.01' : undefined}
                    min={field.kind === 'cents' || field.kind === 'number' ? 0 : undefined}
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
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onCancel} />
    </form>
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
    return <RecordForm key={version} {...{ model, fields, values, onSave, busy, error, idPrefix, editLabel }} onCancel={() => setEditing(false)} />;
  }
  const rows = fields.filter((field) => (field.show?.(values) ?? true) && shown(field, values[field.key]) !== null);
  return (
    <div className="grid gap-2">
      {rows.length > 0 && (
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(8rem,12rem)_1fr]">
          {rows.map((field) => (
            <div key={field.key} className="contents">
              <dt className={cn('text-xs font-semibold', MUTED)}>
                {field.label} <PersonalMark model={model} field={field.key} />
              </dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words text-ink-900 dark:text-ink-50">{shown(field, values[field.key])}</dd>
            </div>
          ))}
        </dl>
      )}
      <div>
        <Button size="lg" ref={editButton} variant="secondary" icon={<Pencil size={16} aria-hidden />} onClick={() => setEditing(true)} aria-label={editLabel}>
          Modifica
        </Button>
      </div>
    </div>
  );
}
