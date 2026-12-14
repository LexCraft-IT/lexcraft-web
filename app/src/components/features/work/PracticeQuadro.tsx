import { Fragment, useState, type ReactNode } from 'react';
import { Button } from '../../ui/Button';
import { cn } from '../../../lib/utils';
import { workDocumentsService } from '../../../services/workDocumentsService';
import { workService } from '../../../services/workService';
import type { WorkEvent, WorkPracticeCard } from '../../../types/work';
import { TaskDialog } from '../planner/TaskDialog';
import { WorkPartiSection } from './parti';
import { WorkEventRow } from './WorkEventRow';
import { accountsSentence } from './quadroAccounts';
import { PRACTICE_FIELDS } from './WorkRegisterFields';
import { MUTED, ReadError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import type { WorkSection } from './workLabels';
import { QUADRO_HEADING, QUADRO_LIST, QUADRO_SECOND } from './workStyles';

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
 * proceeding): the latest closed ones and every open one — an expired term in red where its day puts it, an event with
 * no date last —, each the common row of an event (`WorkEventRow`, without the practice: this is its page).
 */
function PracticeTimeline({ events, today }: { events: WorkEvent[]; today: string }) {
  // A closed event with no day is not one of the latest: it is among the older ones, in «Procedimenti».
  const closed = events.filter((event) => !event.open);
  const dated = closed.filter((event) => event.effectiveDate !== null).sort(byDay);
  const shown = [...dated.slice(-CLOSED_SHOWN), ...events.filter((event) => event.open)].sort(byDay);
  const older = closed.length - Math.min(dated.length, CLOSED_SHOWN);
  if (shown.length === 0) return <p className={cn('text-sm', MUTED)}>Nessun evento: aggiungi un’udienza o un termine, e i termini che ne dipendono si calcolano da soli.</p>;
  return (
    <>
      <ul aria-label="Termini e udienze della pratica" className={QUADRO_LIST}>
        {shown.map((event) => <WorkEventRow key={event.code} event={event} today={today} showPractice={false} />)}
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
          {accountsSentence(accounts).map((part, index) => (
            // The sentence's parts never change places: their position is their key.
            typeof part === 'string' ? <Fragment key={index}>{part}</Fragment> : <b key={index} className="font-semibold tabular-nums text-ink-900 dark:text-ink-50">{part.figure}</b>
          ))}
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
            <PracticeTimeline events={events} today={today} />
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
