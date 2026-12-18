import { useMemo } from 'react';
import { workService } from '../../../services/workService';
import type { WorkEvent, WorkPractice } from '../../../types/work';
import { useWorkRead } from './WorkRegisterRead';
import { readPracticesShared } from './workStore';

/**
 * Per practice: its next open event (the earliest not past), whether one of its open events rings an alarm, how many are open.
 * A practice with no dated event to come but an open one with no date at all (T199, «Senza data») has that one as its next:
 * a dated event, when there is one, always comes first.
 */
export function nextByPractice(events: WorkEvent[]) {
  const next = new Map<string, WorkEvent>();
  const undated = new Map<string, WorkEvent>();
  const alarms = new Set<string>();
  const opened = new Map<string, number>();
  for (const event of events) {
    if (!event.open) continue;
    opened.set(event.practice, (opened.get(event.practice) ?? 0) + 1);
    if (event.alarm) alarms.add(event.practice);
    if (event.effectiveDate === null) {
      if (!undated.has(event.practice)) undated.set(event.practice, event);
      continue;
    }
    if ((event.daysLeft ?? -1) < 0) continue;
    const best = next.get(event.practice);
    if (!best || event.effectiveDate < (best.effectiveDate as string)) next.set(event.practice, event);
  }
  for (const [practice, event] of undated) if (!next.has(practice)) next.set(practice, event);
  return { next, alarms, opened };
}

/** What the list of dossiers says of a dossier that is a Work practice (W7): its code, state, parties, next event. */
export interface DossierPractice {
  practice: WorkPractice;
  next?: WorkEvent;
  alarm: boolean;
}

/**
 * Dossier id → its Work practice, for the list of dossiers in the desktop app (W7: a practice and a dossier with no
 * practice no longer look the same). Two reads, the practices (shared with the other views) and the open events, made
 * only where Work is (`present`); elsewhere nothing is asked and the map is empty. `eventsRead` is false while the
 * events are not read (on their way or failed): a card then says nothing of a next event rather than «none».
 */
export function usePracticeIndex(present: boolean) {
  const practices = useWorkRead(async () => (present ? readPracticesShared() : []), `practice-index:${present}`);
  const events = useWorkRead(async () => (present ? workService.listEvents() : []), `practice-index-events:${present}`);
  const byDossier = useMemo(() => {
    const { next, alarms } = nextByPractice(events.data ?? []);
    const map = new Map<string, DossierPractice>();
    for (const practice of practices.data ?? []) {
      map.set(practice.dossierId, { practice, next: next.get(practice.code), alarm: alarms.has(practice.code) });
    }
    return map;
  }, [practices.data, events.data]);
  return { byDossier, eventsRead: events.data !== null };
}

/** «Cliente contro Controparte», the client left out when it is the title already; nothing when neither is known. */
export function practiceParties(entry: Pick<DossierPractice, 'practice'>, title: string): string {
  const { client, counterparty } = entry.practice.parties;
  const who = client && client.trim() !== title.trim() ? client : '';
  if (who && counterparty) return `${who} contro ${counterparty}`;
  if (counterparty) return `contro ${counterparty}`;
  return who;
}
