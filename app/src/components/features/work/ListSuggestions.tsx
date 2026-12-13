import { useEffect, useState } from 'react';
import { workService } from '../../../services/workService';
import type { WorkListName } from '../../../types/work';
import { LIST_DEFAULTS } from './listDefaults';

/**
 * The firm's list as a field's suggestions (a `datalist` the field names by `list`), or the common ones while the list
 * is empty (`LIST_DEFAULTS`). The suggestions are a help: the field works without them, a failed read says so in the
 * log and suggests nothing.
 */
export function ListSuggestions({ id, list }: { id: string; list: WorkListName }) {
  // null while read; 'failed' when the read failed: then nothing is suggested, not the common values, which would read
  // as the firm's list (a type's area is matched on the firm's own words).
  const [values, setValues] = useState<string[] | 'failed' | null>(null);
  useEffect(() => {
    let live = true;
    workService.list(list).then(
      (items) => live && setValues(items.map((item) => item.value)),
      (error: { status?: number } | null) => {
        console.warn('[work] a list could not be read', error?.status ?? 'no answer');
        if (live) setValues('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [list]);
  const shown = values === null || values === 'failed' ? [] : values.length > 0 ? values : LIST_DEFAULTS[list] ?? [];
  return <datalist id={id}>{shown.map((value) => <option key={value} value={value} />)}</datalist>;
}
