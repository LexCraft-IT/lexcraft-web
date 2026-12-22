import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkEventRow } from './WorkEventRow';
import { PersonalMark } from './PersonalMark';
import { closeWorkEvent, isPersonalField, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import type { WorkEvent } from '../../../types/work';

// A row names its practice (`usePracticeNames` reads the practices): answered here, never out to the network.
let names: ReturnType<typeof fakeWorkApi> | undefined;
beforeEach(() => {
  names = fakeWorkApi({ 'GET /work/practices': { data: { practices: fx.practiceList } } });
});
afterEach(() => {
  names?.restore();
  resetWork();
  closeWorkEvent();
});

function row(event: WorkEvent, props: { showPractice?: boolean } = {}) {
  render(
    <MemoryRouter>
      <ul>
        <WorkEventRow event={event} today={fx.TODAY} {...props} />
      </ul>
    </MemoryRouter>,
  );
  return screen.getByRole('listitem');
}

describe('WorkEventRow', () => {
  it('shows the day with a hearing\'s time under it, the name, the code and kind, and how far it is', () => {
    const li = row(fx.eventHearing);
    expect(within(li).getByRole('time')).toHaveTextContent('gio 18 marore 9:30');
    expect(within(li).getByRole('time')).toHaveAttribute('datetime', '2027-03-18');
    expect(within(li).getByRole('button', { name: 'Prima udienza' })).toHaveClass('font-serif');
    expect(li).toHaveTextContent('E-0001 Udienza');
    // R10: in eight days is beyond the week, plain.
    expect(within(li).getByText('tra 8 giorni')).toHaveAttribute('data-term', 'later');
    expect(li).not.toHaveTextContent('regola');
  });

  it('names the norm of a validated rule that computed the date, and says «perentorio»; nothing about validation', async () => {
    names?.restore();
    names = fakeWorkApi({ 'GET /work/practices': { data: { practices: fx.practiceList } }, 'GET /work/rules': { data: { rules: fx.rules } } });
    const li = row(fx.eventComputed);
    expect(await within(li).findByText('Esempio normativo')).toBeInTheDocument();
    expect(li).toHaveTextContent('perentorio');
    expect(li).not.toHaveTextContent('non convalidata');
    expect(within(li).getByText('tra 38 giorni')).toBeInTheDocument();
  });

  it('says the rule\'s code while its norm is not read, or when it has none', () => {
    // The rules are not answered here (404): the row still says which rule computed the date.
    expect(row(fx.eventComputed)).toHaveTextContent('regola MEM183-1');
  });

  it('marks an unvalidated rule once and the Saturday that moved the date', () => {
    const li = row(fx.eventUnvalidatedRule);
    expect(li).toHaveTextContent('regola MEM183-2');
    expect(within(li).getAllByText('regola non convalidata')).toHaveLength(1);
    expect(li).toHaveTextContent('La data si è spostata per un sabato');
    expect(li).toHaveTextContent('non dice se vale la sospensione feriale');
  });

  it('does not call a hand-written override a computed date', () => {
    expect(row(fx.eventOverride)).not.toHaveTextContent('regola');
  });

  it('says «senza data» and the alarm for an event with no date, and that its day is to be set', () => {
    const li = row(fx.eventNoDate);
    expect(within(li).getByRole('time')).toHaveTextContent('senza data');
    expect(within(li).getByText('Senza data')).toBeInTheDocument();
    expect(within(li).getByText('da fissare')).toBeInTheDocument();
    expect(li.querySelector('[data-term]')).toBeNull();
  });

  it('counts an overdue deadline in red and does not repeat its alarm', () => {
    const li = row(fx.eventOverdue);
    expect(within(li).getByText('scaduto da 5 giorni')).toHaveAttribute('data-term', 'overdue');
    expect(li).not.toHaveTextContent('Scaduto'); // the count says it
  });

  it('is amber from today to seven days on (R10)', () => {
    expect(within(row(fx.eventCheck)).getByText('tra 2 giorni')).toHaveAttribute('data-term', 'near');
  });

  it('a closed event is struck through, says «fatto» and how it was closed, with no count', () => {
    const li = row(fx.eventFiled);
    expect(within(li).getByRole('button', { name: 'Deposito dell’atto di citazione' })).toHaveClass('line-through');
    expect(within(li).getByText('fatto')).toHaveAttribute('data-term', 'done');
    expect(li).toHaveTextContent('depositato');
    expect(li).not.toHaveTextContent(/scaduto da|tra \d+ giorni/);
  });

  it('names the practice, never its code, and links it to its page; it can leave the practice out', async () => {
    const li = row(fx.eventHearing);
    const link = await within(li).findByRole('link', { name: /Società Alfa Esempio S\.r\.l\./ });
    expect(link).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(li).not.toHaveTextContent('P-001');
    document.body.innerHTML = '';
    const other = row(fx.eventHearing, { showPractice: false });
    expect(within(other).queryByRole('link')).toBeNull();
  });

  it('counts the tasks the core made from an open event, as its own', () => {
    const li = row(fx.eventWithTasks);
    expect(li).toHaveTextContent('1 compito collegato');
  });

  it('says the priority of its impegno and who answers for it', () => {
    const li = row({ ...fx.eventHearing, impegno: { id: 't-1', priority: 2, labels: [], recurrence: null, recurrenceFrom: 'pianificata' } });
    expect(li).toHaveTextContent('priorità alta');
    expect(within(li).getByText('Responsabile:', { exact: false })).toBeInTheDocument();
  });

  it('opens the event\'s sheet by its name', async () => {
    row(fx.eventComputed);
    await userEvent.click(screen.getByRole('button', { name: 'Memoria ex art. 183, sesto comma, n. 1' }));
    expect(workStore.getState().eventCode).toBe('E-0002');
  });
});

describe('PersonalMark', () => {
  it('knows a personal field by the classes the server gave', () => {
    expect(isPersonalField(fx.classes, 'WorkPractice', 'responsibleMemberId')).toBe(true);
    expect(isPersonalField(fx.classes, 'WorkPractice', 'status')).toBe(false);
    expect(isPersonalField(null, 'WorkPractice', 'responsibleMemberId')).toBe(false);
  });

  it('draws only for a personal field once the classes are in the store', () => {
    workStore.setState({ classes: fx.classes });
    render(<><PersonalMark model="WorkPractice" field="responsibleMemberId" /><PersonalMark model="WorkPractice" field="status" /></>);
    expect(screen.getAllByText('dato personale')).toHaveLength(1);
  });
});
