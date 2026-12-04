import { useCallback, useMemo } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { workService } from '../../../services/workService';
import { useWorkRead } from './WorkRegisterRead';

/** What a view says of a practice: its real name and where its page is. The code (`P-001`) is the practice page's label. */
export interface PracticeIdentity {
  name: string;
  dossierId: string | null;
}

/**
 * Practice code → the practice's real name (its dossier's title; else the client; else a plain «Pratica»), for every
 * view of Work that used to write `P-001`. One read of the practices (`GET /practices`), again after every write; the
 * dossiers are the store's. The code is never the fallback: a view that has no name says «Pratica», not a code.
 */
export function usePracticeNames() {
  const dossiers = useAppStore((s) => s.dossiers);
  const practices = useWorkRead(() => workService.listPractices(), 'practice-names');
  const byCode = useMemo(() => {
    const titles = new Map(dossiers.map((dossier) => [dossier.id, dossier.title]));
    const map = new Map<string, PracticeIdentity>();
    for (const practice of practices.data ?? []) {
      map.set(practice.code, { name: titles.get(practice.dossierId)?.trim() || practice.client?.trim() || 'Pratica', dossierId: practice.dossierId });
    }
    return map;
  }, [dossiers, practices.data]);
  const identity = useCallback((code: string): PracticeIdentity => byCode.get(code) ?? { name: 'Pratica', dossierId: null }, [byCode]);
  const name = useCallback((code: string) => identity(code).name, [identity]);
  return { name, identity, loaded: practices.data !== null };
}
