import { useEffect, useState } from 'react';
import { workService } from '../../../services/workService';
import type { WorkListName } from '../../../types/work';
import { LIST_DEFAULTS } from './listDefaults';

/**
 * The firm's list as a field's suggestions (a `datalist` the field names by `list`), or the common ones while the list
 * is empty (`LIST_DEFAULTS`). The suggestions are a help: the field works without them, and a failed read says so in
 * the log only.
 */
export function ListSuggestions({ id, list }: { id: string; list: WorkListName }) {
  const [values, setValues] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    workService.list(list).then(
      (items) => live && setValues(items.map((item) => item.value)),
      (error: { status?: number } | null) => {
        console.warn('[work] a list could not be read', error?.status ?? 'no answer');
        if (live) setValues([]);
      },
    );
    return () => {
      live = false;
    };
  }, [list]);
  const shown = values === null ? [] : values.length > 0 ? values : LIST_DEFAULTS[list] ?? [];
  return <datalist id={id}>{shown.map((value) => <option key={value} value={value} />)}</datalist>;
}
