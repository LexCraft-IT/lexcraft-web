import { useCallback, useRef, useState } from 'react';
import { WorkConflictError } from '../../../../services/workService';
import type { FeeDocumentMissing } from '../../../../types/work';
import { workChanged } from '../workStore';
import { workFailure } from '../WorkRegisterRead';

/**
 * One write of the fee documents and collections: `busy` while it travels; a refusal says why in the server's Italian
 * (`error`); a refusal for a stale version says that the page was read again; an issue refused for what is missing keeps
 * the list (`missing`). A write that landed, or any 4xx, makes the views read again, so no fresh row is overwritten silently.
 */
export function useAddebitiWrite() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState<FeeDocumentMissing[]>([]);
  const going = useRef(false);
  const run = useCallback(async <T,>(write: () => Promise<T>, fallback: string): Promise<T | undefined> => {
    if (going.current) return undefined;
    going.current = true;
    setBusy(true);
    setError(null);
    setMissing([]);
    try {
      const answer = await write();
      workChanged();
      return answer;
    } catch (failure) {
      if (failure instanceof WorkConflictError && failure.stale) {
        setError('Il documento è stato modificato altrove: ho riletto i dati, controlla e riprova.');
      } else {
        setError(workFailure(failure, fallback));
        if (failure instanceof WorkConflictError && failure.code === 'fee_document_incomplete') setMissing(failure.missing);
      }
      const status = (failure as { status?: number } | null)?.status;
      if (failure instanceof WorkConflictError || (status !== undefined && status >= 400 && status < 500)) workChanged();
      return undefined;
    } finally {
      going.current = false;
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => {
    setError(null);
    setMissing([]);
  }, []);
  return { busy, error, missing, run, clear };
}
