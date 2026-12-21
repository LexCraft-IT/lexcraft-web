import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { workService } from '../../../services/workService';
import type { PracticeStatus, WorkEvent, WorkPracticeCard } from '../../../types/work';
import { formatDateItalianLong } from '../../../utils/dateUtils';
import { FOCUS_RING } from '../../../constants/interactions';
import { CONTROL_RADIUS } from '../../ui/controlStyles';
import { proceedingOf } from './practiceDeadlines';
import { termDay, termTime, type Term, type TermTone } from './term';
import { TermChip, ToneChip } from './TermChip';
import { WorkCode } from './WorkCode';
import { WorkEventSheet } from './WorkEventSheet';
import { useRuleReference } from './useRuleReference';
import { useWorkRead } from './WorkRegisterRead';
import { PRACTICE_STATUS_LABEL } from './workLabels';
import { openWorkEvent } from './workStore';

/** The practice's state as a tone: green while it is worked on, plain while it waits or is closed. */
const STATUS_TONE: Record<PracticeStatus, TermTone> = { active: 'done', in_decision: 'later', waiting: 'later', suspended: 'later', closed: 'none' };

/**
 * The line over a practice's title (R9): its code and its state, in the small capitals of a label. Drawn inside the
 * page's `h1`, so the title a screen reader hears begins with the code, as before.
 */
export function PracticeEyebrow({ card, children }: { card: WorkPracticeCard; children?: ReactNode }) {
  const { practice } = card;
  return (
    <span data-practice-eyebrow className="mb-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-[11px] font-semibold uppercase leading-4 tracking-[0.08em]">
      <WorkCode code={practice.code} />
      <ToneChip tone={STATUS_TONE[practice.status]}>{PRACTICE_STATUS_LABEL[practice.status]}</ToneChip>
      {children}
    </span>
  );
}

/**
 * The practice's next term: its earliest open dated event, a past one included (the list's own rule, `dueByPractice`); with
 * none, its first open event with no date (T199, «Senza data»), which is a term to give a day to, not a day to count to.
 */
function nextTermOf(events: readonly WorkEvent[]): WorkEvent | null {
  let next: WorkEvent | null = null;
  let undated: WorkEvent | null = null;
  for (const event of events) {
    if (!event.open) continue;
    if (event.effectiveDate === null) {
      undated ??= event;
      continue;
    }
    if (!next || event.effectiveDate < (next.effectiveDate as string)) next = event;
  }
  return next ?? undated;
}

/** Said in the place of a count of days for a term that has no day. */
const NO_DATE_TERM: Term = { text: 'senza data', tone: 'overdue', daysLeft: null };

const FACT = 'min-w-0 border-ink-200 px-4 pb-[13px] pt-3 dark:border-ink-800';
const LABEL = 'font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500 dark:text-ink-400';
const VALUE = 'mt-[3px] font-serif text-lg/6 text-ink-900 [overflow-wrap:anywhere] dark:text-ink-50';
const UNDER = 'block font-sans text-[13px]/[18px] text-ink-600 dark:text-ink-400';
const MISSING = 'text-ink-500 dark:text-ink-400';

/**
 * A practice's head (R9, G-816): four boxes that sum it up — the client, the authority, the R.G., the next term — in
 * the place of a line of facts («Attiva · Nessun evento in arrivo · creata il…»). The client's role, the court's
 * section and the rite come from the practice's open proceeding (else its first), the judge from its parties; the
 * next term is its earliest open dated event, a past one included, with the norm of the rule that computed it and the
 * event it is counted from. Its words open the event's sheet, which is mounted here: the dossier's page has no other
 * place for it. A box with nothing to say says what is missing, never a dash alone.
 */
export function PracticeHead({ card }: { card: WorkPracticeCard }) {
  const { practice, proceedings, events, alarm, today } = card;
  const proceeding = proceedingOf(practice.code, proceedings);
  const others = proceedings.filter((p) => p.deletedAt === null).length - (proceeding ? 1 : 0);
  const next = practice.status === 'closed' ? null : nextTermOf(events);
  const computed = next !== null && next.rule !== null && next.manualOverride === null;
  // The judge is a party of the practice (core #836): read here for the authority's line; a failed read leaves it out.
  const parties = useWorkRead(() => workService.parties(practice.code), `head-parties:${practice.code}`);
  const judge = parties.data?.items.find((party) => party.role === 'judge' && (party.proceeding === null || party.proceeding === proceeding?.code))?.subject.name;
  const reference = useRuleReference(computed ? next.rule : null);
  const origin = computed ? events.find((event) => event.code === next.origin) : undefined;
  const countedFrom = origin?.effectiveDate
    ? `calcolato ${origin.type === 'hearing' ? 'dall’udienza' : `da «${origin.title}»`} del ${formatDateItalianLong(origin.effectiveDate)}`
    : null;
  // «Scaduto» is what the term's own count says: another alarm (a hearing without outcome, an event with no date) is said in words.
  // The same for «Senza data» when the term itself is the event with no date: its chip says it.
  const undatedTerm = next !== null && next.effectiveDate === null;
  const alarmText = alarm && alarm.code !== 'overdue' && !(undatedTerm && alarm.code === 'no_date') && practice.status !== 'closed' ? alarm.text : null;
  const section = proceeding?.section?.trim();
  const authorityLine = [
    section ? (/^sez/i.test(section) ? section : `sez. ${section}`) : null,
    judge ? `giudice ${judge}` : null,
    others > 0 ? (others === 1 ? 'e un altro procedimento' : `e altri ${others} procedimenti`) : null,
  ].filter(Boolean).join(' · ');
  const time = termTime(next?.time);

  return (
    <>
      <dl
        aria-label="La pratica in breve"
        className={cn(
          'grid grid-cols-2 overflow-hidden border border-ink-300 bg-card shadow-xs dark:border-ink-700',
          'md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1.7fr)]',
          CONTROL_RADIUS,
        )}
      >
        <div className={FACT}>
          <dt className={LABEL}>Cliente</dt>
          <dd className={VALUE}>
            {practice.parties.client ?? <span className={MISSING}>Non indicato</span>}
            {proceeding?.clientRole && <small className={UNDER}>{proceeding.clientRole.toLowerCase()}</small>}
            {!practice.parties.client && <small className={UNDER}>Aggiungilo tra le parti</small>}
          </dd>
        </div>
        <div className={cn(FACT, 'border-l')}>
          <dt className={LABEL}>Autorità</dt>
          <dd className={VALUE}>
            {proceeding?.court?.trim() || proceeding?.type?.trim() || <span className={MISSING}>{proceeding ? 'Non indicata' : 'Nessun procedimento'}</span>}
            {authorityLine && <small className={UNDER}>{authorityLine}</small>}
            {!proceeding && <small className={UNDER}>Aggiungilo in «Procedimenti»</small>}
          </dd>
        </div>
        <div className={cn(FACT, 'max-md:col-span-2 max-md:border-t md:border-l')}>
          <dt className={LABEL}>R.G.</dt>
          <dd className={VALUE}>
            {proceeding?.docketNumber?.trim() || <span className={MISSING}>Non indicato</span>}
            {proceeding?.rite?.trim() && <small className={UNDER}>{proceeding.rite.trim()}</small>}
          </dd>
        </div>
        <div data-next-term className={cn(FACT, 'bg-ink-200/40 max-md:col-span-2 max-md:border-t md:border-l dark:bg-ink-800/40')}>
          <dt className={LABEL}>Prossimo termine</dt>
          <dd className={VALUE}>
            {next ? (
              <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                {/* bare-button: the term's own words, in the box's serif; they open the event's sheet. */}
                <button type="button" onClick={() => openWorkEvent(next.code)} className={cn('min-w-0 rounded-sm text-left underline decoration-transparent underline-offset-4 transition-colors duration-(--dur-press) ease-out hover:decoration-ink-400', FOCUS_RING)}>
                  {next.effectiveDate === null ? next.title : <>{next.title}, {termDay(next.effectiveDate, today)}{time && `, ore ${time}`}</>}
                </button>
                <TermChip day={next.effectiveDate} today={today} term={next.effectiveDate === null ? NO_DATE_TERM : undefined} className="self-center" />
              </span>
            ) : (
              <span className={MISSING}>{practice.status === 'closed' ? 'Pratica chiusa' : 'Nessun evento in arrivo'}</span>
            )}
            {(reference || countedFrom) && <small className={UNDER}>{[reference, countedFrom].filter(Boolean).join(' · ')}</small>}
            {alarmText && <small className={cn(UNDER, 'font-medium text-[hsl(var(--hl-red-fg))] dark:text-destructive')}>{alarmText}</small>}
          </dd>
        </div>
      </dl>
      <WorkEventSheet />
    </>
  );
}
