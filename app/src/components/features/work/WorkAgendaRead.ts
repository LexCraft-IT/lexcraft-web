import { formatDateItalianLong } from '../../../utils/dateUtils';
import { useWorkRead } from './WorkRegisterRead';

/** A view's read: `useWorkRead` (again after every write and on retry) under the names the agenda views use. */
export function useWorkLoad<T>(read: () => Promise<T>, key: string) {
  const { data, failed, loading, retry } = useWorkRead(read, key);
  return { data, failed, loading, reload: retry };
}

/** «Aggiornato al 10 marzo 2027», from the server's day. */
export const asOf = (today: string) => `Situazione al ${formatDateItalianLong(today)}.`;

