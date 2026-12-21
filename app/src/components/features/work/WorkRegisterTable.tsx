import { type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { CARD_RADIUS, CONTROL_BORDER } from '../../ui/controlStyles';
import { memberName, type WorkEvent, type WorkPractice } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import { MUTED } from './WorkRegisterParts';
import { PRACTICE_STATUS_LABEL, WORK_PATH } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';
import { openWorkEvent } from './workStore';

const TH = 'px-3 py-2.5 text-left text-xs font-semibold tracking-wide text-ink-600 dark:text-ink-300';
const TD = 'px-3 py-2 align-middle text-sm';

export interface RegisterRowData {
  practice: WorkPractice;
  /** The practice's real name (`usePracticeNames`): the dossier's title, never the code. */
  name: string;
  next?: WorkEvent;
  open: number;
  alarm: boolean;
}

/** A click on the row opens the practice's page, unless it landed on a link or a button of its own. */
function rowClick(go: () => void) {
  return (event: MouseEvent<HTMLTableRowElement>) => {
    if ((event.target as HTMLElement).closest('a, button')) return;
    go();
  };
}

/**
 * The register as a table (the «Elenco»): one row per practice, with the columns a reader scans down — the practice's
 * name, the client, the counterparty, the state, who is responsible, the next event with its count, and what is open.
 * The name is the row's link (the keyboard's way in); a click anywhere else on the row goes there too. The next event
 * opens its sheet. On a phone the view draws rows instead (`WorkRegisterView`).
 */
export function WorkRegisterTable({ rows, today, read = 'ok' }: { rows: RegisterRowData[]; today: string; read?: 'ok' | 'loading' | 'unread' }) {
  const navigate = useNavigate();
  return (
    <div className={cn('overflow-x-auto bg-card shadow-sm', CARD_RADIUS, CONTROL_BORDER)}>
      <table className="w-full min-w-[56rem] border-collapse" aria-label="Pratiche del registro">
        <thead>
          <tr className="border-b border-ink-200 dark:border-ink-800">
            <th scope="col" className={TH}>Pratica</th>
            <th scope="col" className={TH}>Cliente</th>
            <th scope="col" className={TH}>Controparte</th>
            <th scope="col" className={TH}>Stato</th>
            <th scope="col" className={TH}>Responsabile</th>
            <th scope="col" className={TH}>Prossimo evento</th>
            <th scope="col" className={cn(TH, 'text-right')}>Aperti</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ practice, name, next, open, alarm }) => {
            const to = WORK_PATH.practiceInDossier(practice.dossierId);
            const count = next?.effectiveDate ? countdown(next.effectiveDate, today) : null;
            return (
              <tr
                key={practice.code}
                data-practice={practice.code}
                onClick={rowClick(() => navigate(to))}
                className="cursor-pointer border-b border-ink-200 last:border-b-0 hover:bg-slate-50 dark:border-ink-800 dark:hover:bg-slate-800/50"
              >
                <th scope="row" className={cn(TD, 'max-w-[16rem] text-left font-medium')}>
                  <Link to={to} className="inline-flex min-h-11 items-center rounded-md text-ink-900 hover:underline dark:text-ink-50">
                    <span className="line-clamp-2">{name}</span>
                  </Link>
                </th>
                <td className={cn(TD, 'max-w-[12rem]')}>{practice.parties.client ?? <span className={MUTED}>Senza cliente</span>}</td>
                <td className={cn(TD, 'max-w-[12rem]')}>{practice.parties.counterparty ?? <span className={MUTED}>–</span>}</td>
                <td className={cn(TD, 'whitespace-nowrap')}>{PRACTICE_STATUS_LABEL[practice.status]}</td>
                <td className={cn(TD, 'max-w-[10rem]')}>{memberName(practice.responsible) ?? <span className={MUTED}>–</span>}</td>
                <td className={cn(TD, 'min-w-[14rem]')}>
                  {next ? (
                    <>
                      <span className="sr-only">Prossimo evento: </span>
                      <Button
                        variant="quiet"
                        size="lg"
                        onClick={() => openWorkEvent(next.code)}
                        className="h-auto min-h-11 max-w-full flex-col items-start justify-center gap-0 rounded-lg px-2 py-1 text-left"
                      >
                        <span className="block max-w-full truncate text-sm font-medium text-ink-900 dark:text-ink-50">{next.title}</span>
                        <span className={cn('flex flex-wrap items-center gap-x-2 text-xs font-normal', MUTED)}>
                          {next.effectiveDate ? formatDateForDisplay(next.effectiveDate) : 'Senza data'}
                          {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
                        </span>
                      </Button>
                    </>
                  ) : read === 'ok' ? (
                    <span className={cn('text-xs', MUTED)}>Nessun evento in arrivo</span>
                  ) : read === 'unread' ? (
                    <span className={cn('text-xs', MUTED)}>Eventi non letti</span>
                  ) : null}
                </td>
                <td className={cn(TD, 'whitespace-nowrap text-right')}>
                  <span className="tabular-nums">{read === 'ok' ? open : '–'}</span>
                  {alarm && practice.status !== 'closed' && <span className={cn(BADGE, BADGE_TONE.alarm, 'ml-2')}>Avviso</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
