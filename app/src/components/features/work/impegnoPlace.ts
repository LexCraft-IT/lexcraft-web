import { workService } from '../../../services/workService';
import type { WorkEvent, WorkProceeding } from '../../../types/work';
import { useWorkRead } from './WorkRegisterRead';

/** How the date of a hearing, term or check is given: written by hand, or computed from another event of the practice. */
export interface EventDateDraft {
  how: 'hand' | 'rule';
  date: string;
  time: string;
  origin: string;
  rule: string;
}

export const emptyEventDate: EventDateDraft = { how: 'hand', date: '', time: '', origin: '', rule: '' };

/**
 * Where an event of the entry goes: the practices (all, by their names), the proceedings and events of the one chosen. The
 * only proceeding of a practice is the one chosen; one picked for another practice is not this one's.
 */
export function useImpegnoPlace({ enabled, practicePicked, dossierId, proceedingPicked }: { enabled: boolean; practicePicked: string | null; dossierId: string; proceedingPicked: string }) {
  const practices = useWorkRead(() => (enabled ? workService.listPractices() : Promise.resolve([])), `impegno-practices:${enabled}`);
  // The practice the lawyer picked, else the one of the dossier the line named (`#pratica`), else none.
  const practice = practicePicked ?? practices.data?.find((p) => p.dossierId === dossierId)?.code ?? '';
  const proceedings = useWorkRead(() => (enabled && practice ? workService.listProceedings({ practice }) : Promise.resolve([] as WorkProceeding[])), `impegno-proceedings:${enabled}:${practice}`);
  const events = useWorkRead(() => (enabled && practice ? workService.listEvents({ practice }) : Promise.resolve([] as WorkEvent[])), `impegno-events:${enabled}:${practice}`);
  const list = proceedings.data ?? [];
  const chosen = list.find((p) => p.code === proceedingPicked) ?? (list.length === 1 ? list[0] : undefined);
  return { practice, practices: practices.data ?? [], list, chosen, events: events.data ?? [], noProceeding: Boolean(practice) && proceedings.data !== null && list.length === 0 };
}

