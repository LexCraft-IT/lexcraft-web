import { useMemo } from 'react';
import { Listbox, type ListboxOption } from '../../ui/Listbox';
import { workService } from '../../../services/workService';
import { useWorkRead } from './WorkRegisterRead';

/**
 * The impegno's responsible: one of the firm's people (the `persons` list of Settings, the one the Registro and the Agenda
 * filter by), the same for a task, a hearing, a term and a check. A name no longer in the list stays choosable while it is the value.
 */
export function ImpegnoResponsible({ value, onChange, label = 'Responsabile' }: { value: string; onChange: (name: string) => void; label?: string }) {
  const persons = useWorkRead(() => workService.list('persons'), 'persons');
  const options = useMemo<ListboxOption[]>(() => {
    const names = (persons.data ?? []).map((item) => item.value);
    const all = value && !names.includes(value) ? [value, ...names] : names;
    return [{ value: '', label: 'Nessuno' }, ...all.map((name) => ({ value: name, label: name }))];
  }, [persons.data, value]);
  return <Listbox label={label} value={value} onChange={onChange} options={options} />;
}
