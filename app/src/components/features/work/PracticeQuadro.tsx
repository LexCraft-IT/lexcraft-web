import { useState, type ReactNode } from 'react';
import { Button } from '../../ui/Button';
import { cn } from '../../../lib/utils';
import { FOCUS_RING } from '../../../constants/interactions';
import { workDocumentsService } from '../../../services/workDocumentsService';
import { workService } from '../../../services/workService';
import type { WorkEvent, WorkPracticeCard } from '../../../types/work';
import { TaskDialog } from '../planner/TaskDialog';
import { hoursText, money } from './addebiti/addebitiFormat';
import { WorkPartiSection } from './parti';
import { termDay, termTime } from './term';
import { TermChip } from './TermChip';
import { PRACTICE_FIELDS } from './WorkRegisterFields';
import { MUTED, ReadError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { EVENT_STATUS_LABEL, type WorkSection } from './workLabels';
import { QUADRO_HEADING, QUADRO_LIST, QUADRO_SECOND } from './workStyles';
import { openWorkEvent } from './workStore';

/** A block of the Quadro: its name in the reader's serif, the one thing to do with it at its right. */
function QuadroBlock({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2.5">
        <h3 id={id} className={QUADRO_HEADING}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** How many closed events the Quadro keeps in sight: the latest, so what was just done is still read; the rest are in «Procedimenti». */
const CLOSED_SHOWN = 3;
const byDay = (a: WorkEvent, b: WorkEvent) => (a.effectiveDate ?? '9999').localeCompare(b.effectiveDate ?? '9999') || (a.time ?? '').localeCompare(b.time ?? '');

/**
 * The practice's terms and hearings in the order of their days (R9; W12: they were listed by number, under their
 * proceeding): the latest closed ones first, struck through with «fatto», then every open one — an expired term in red
 * where its day puts it, an event with no date last. A row says the day, the event in the reader's serif over the norm
 * of the rule that computed it and the core's own marks, and how far it is; its words open the event's sheet.
 */
function PracticeTimeline({ events, today, references }: { events: WorkEvent[]; today: string; references: ReadonlyMap<string, string | null> }) {
  const closed = events.filter((event) => !event.open).sort(byDay);
  const shown = [...closed.slice(-CLOSED_SHOWN), ...events.filter((event) => event.open)].sort(byDay);
  const older = closed.length - Math.min(closed.length, CLOSED_SHOWN);
  if (shown.length === 0) return <p className={cn('text-sm', MUTED)}>Nessun evento: aggiungi un’udienza o un termine, e i termini che ne dipendono si calcolano da soli.</p>;
  return (
    <>
      <ul aria-label="Termini e udienze della pratica" className={QUADRO_LIST}>
        {shown.map((event) => {
          const day = event.effectiveDate;
          const time = termTime(event.time);
          const computed = event.rule !== null && event.manualOverride === null;
          // «Regola non validata» is said once, from `ruleValidated`.
          const marks = event.marks.filter((mark) => mark.code !== 'rule-unvalidated').map((mark) => mark.text);
          const under = [
            computed ? (references.get(event.rule as string) ?? `regola ${event.rule}`) : null,
            event.peremptory ? 'perentorio' : null,
            event.ruleValidated === false ? 'regola non validata' : null,
            ...marks,
            // «fatto» is the chip's word: only another way of closing (filed, held, not due) is said here.
            event.open || event.status === 'done' ? null : EVENT_STATUS_LABEL[event.status].toLowerCase(),
          ].filter(Boolean).join(' · ');
          return (
            <li
              key={event.code}
              data-event={event.code}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 gap-y-0.5 border-b border-ink-200 py-2.5 sm:grid-cols-[7.25rem_minmax(0,1fr)_auto] dark:border-ink-800"
            >
              {/* The day, with its year when it is not this one; a hearing's time under it from `sm`, beside it on a phone. */}
              <time dateTime={day ?? undefined} className="text-[13px]/[18px] font-medium tabular-nums text-ink-600 dark:text-ink-400">
                <span className="whitespace-nowrap">{day ? termDay(day, today) : 'senza data'}</span>
                {time && <span className="whitespace-nowrap font-normal max-sm:before:content-[',_'] sm:block">ore {time}</span>}
              </time>
              <span className="min-w-0 max-sm:order-last max-sm:col-span-2">
                {/* bare-button: the event's own name, in the list's serif; it opens the event's sheet. */}
                <button
                  type="button"
                  onClick={() => openWorkEvent(event.code)}
                  className={cn(
                    'rounded-sm text-left font-serif text-lg/[23px] underline decoration-transparent underline-offset-4 transition-colors duration-(--dur-press) ease-out hover:decoration-ink-400',
                    event.open ? 'text-ink-900 dark:text-ink-50' : 'text-ink-600 line-through decoration-ink-300 dark:text-ink-400 dark:decoration-ink-700',
                    FOCUS_RING,
                  )}
                >
                  {event.title}
                </button>
                {under && <small className={cn('block', QUADRO_SECOND)}>{under}</small>}
              </span>
              {event.open ? (day ? <TermChip day={day} today={today} /> : <span className={QUADRO_SECOND}>da fissare</span>) : <TermChip today={today} done />}
            </li>
          );
        })}
      </ul>
      {older > 0 && <p className={cn('mt-2', QUADRO_SECOND)}>{older === 1 ? 'Un altro evento chiuso è' : `Altri ${older} eventi chiusi sono`} in «Procedimenti».</p>}
    </>
  );
}

const shortDay = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The practice's latest documents, three: the name, what it is and its day. «Tutti» is the tab that holds them. */
function LatestDocuments({ practice, onAll }: { practice: string; onAll?: () => void }) {
  const read = useWorkRead(() => workDocumentsService.list({ practice }), `quadro-documents:${practice}`);
  const documents = (read.data?.documents ?? []).slice(0, 3);
  return (
    <QuadroBlock id="quadro-documenti" title="Ultimi documenti" action={onAll && <Button variant="link" onClick={onAll}>Tutti<span className="sr-only"> i documenti</span></Button>}>
      {read.failed && !read.data ? (
        <ReadError what="i documenti" onRetry={read.retry} />
      ) : read.data && documents.length === 0 ? (
        <p className={cn('text-sm', MUTED)}>Nessun documento: si caricano in «Atti e documenti».</p>
      ) : (
        <ul className={QUADRO_LIST}>
          {documents.map((document) => (
            <li key={document.id} className="flex items-baseline gap-2.5 border-b border-ink-200 py-2 text-sm/5 dark:border-ink-800">
              <span className="min-w-0 flex-1 text-ink-900 [overflow-wrap:anywhere] dark:text-ink-50">{document.name}</span>
              <small className={cn('shrink-0 whitespace-nowrap', QUADRO_SECOND)}>
                {document.currentVersion > 1 ? `versione ${document.currentVersion} · ` : ''}{shortDay.format(new Date(`${document.date}T00:00:00Z`)).replace(/\./g, '')}
              </small>
            </li>
          ))}
        </ul>
      )}
    </QuadroBlock>
  );
}

/** The practice's time and money in one sentence; the numbers and their documents are «Contabilità»'s. */
function AccountsLine({ practice, onAll }: { practice: string; onAll?: () => void }) {
  const read = useWorkRead(() => workService.practiceAccounts(practice), `quadro-accounts:${practice}`);
  const accounts = read.data?.accounts;
  return (
    <QuadroBlock id="quadro-conti" title="Tempo e spese" action={onAll && <Button variant="link" onClick={onAll}>Contabilità</Button>}>
      {read.failed && !read.data ? (
        <ReadError what="i conti della pratica" onRetry={read.retry} />
      ) : accounts && (
        <p className="text-sm/5 text-ink-600 dark:text-ink-400">
          {accounts.minutes === 0 && accounts.expensesCents === 0 ? (
            'Niente ancora registrato.'
          ) : (
            <>
              <b className="font-semibold tabular-nums text-ink-900 dark:text-ink-50">{hoursText(accounts.minutes)}</b> registrate
              {accounts.expensesCents > 0 && <>, <b className="font-semibold tabular-nums text-ink-900 dark:text-ink-50">{money(accounts.expensesCents)}</b> di spese</>}.
            </>
          )}{' '}
          {accounts.issuedCents > 0
            ? `Fatturato ${money(accounts.issuedCents)}, incassato ${money(accounts.collectedCents)}.`
            : accounts.minutes > 0 || accounts.expensesCents > 0 ? 'Niente ancora fatturato.' : ''}
        </p>
      )}
    </QuadroBlock>
  );
}

/**
 * A practice's «Quadro» (R9, G-816): what there is to do, in two columns — its terms and hearings by day, then the
 * dossier's tasks and the practice's own data; beside them its parties, its latest documents and its time and money in
 * a sentence. One column where the page is narrow. `tasks` is the dossier's tasks panel, which the dossier's page
 * mounts (W2: «Compiti» is no tab of its own); `onSection` leads to another tab of the practice.
 */
export function PracticeQuadro({ card, tasks, onSection }: { card: WorkPracticeCard; tasks?: ReactNode; onSection?: (section: WorkSection) => void }) {
  const [addingEvent, setAddingEvent] = useState(false);
  const save = useWorkWrite();
  const { practice, events, today } = card;
  // The norm of each rule that computed a term here: asked only when a rule did.
  const withRule = events.some((event) => event.rule !== null);
  const rules = useWorkRead(async () => (withRule ? workService.listRules() : []), `quadro-rules:${withRule}`);
  const references = new Map((rules.data ?? []).map((rule) => [rule.code, rule.reference]));
  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updatePractice(practice.code, { ...patch, version: practice.version }), 'Non riesco a salvare la pratica. Riprova.')) !== undefined;

  return (
    <div className="@container">
      <div className="grid items-start gap-7 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @4xl:gap-9">
        <div className="grid min-w-0 gap-7">
          <QuadroBlock
            id="quadro-termini"
            title="Termini e udienze"
            // The same window as the Agenda's «Nuovo impegno», open on an event, with this practice already chosen.
            action={<Button variant="link" onClick={() => setAddingEvent(true)}>Nuovo evento</Button>}
          >
            <PracticeTimeline events={events} today={today} references={references} />
          </QuadroBlock>
          {addingEvent && <TaskDialog section="work" startKind="event" defaults={{ dossierId: practice.dossierId }} practice={practice.code} onClose={() => setAddingEvent(false)} />}
          {tasks}
          <QuadroBlock id="work-practice-fields" title="Dati della pratica">
            <WorkRegisterRecord
              model="WorkPractice"
              fields={PRACTICE_FIELDS}
              values={practice as unknown as Record<string, unknown>}
              version={practice.version}
              onSave={onSave}
              busy={save.busy}
              error={save.error}
              editLabel="Modifica i dati della pratica"
              idPrefix="practice"
            />
          </QuadroBlock>
        </div>
        <div className="grid min-w-0 gap-7">
          <WorkPartiSection practice={practice.code} />
          <LatestDocuments practice={practice.code} onAll={onSection && (() => onSection('documenti'))} />
          <AccountsLine practice={practice.code} onAll={onSection && (() => onSection('contabilita'))} />
        </div>
      </div>
    </div>
  );
}
