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
  it('shows the code, the kind, the date written by hand with its time and the count', () => {
    const li = row(fx.eventHearing);
    expect(li).toHaveTextContent('E-0001');
    expect(li).toHaveTextContent('Udienza');
    expect(li).toHaveTextContent('Prima udienza');
    expect(li).toHaveTextContent('18/03/2027 ore 09:30');
    expect(li).toHaveTextContent('mancano 8 giorni');
    expect(li).not.toHaveTextContent('Calcolata');
    expect(li).not.toHaveTextContent('Regola non convalidata');
  });

  it('says a date a validated rule computed, with the rule, and nothing about validation', () => {
    const li = row(fx.eventComputed);
    expect(li).toHaveTextContent('Calcolata dalla regola MEM183-1');
    expect(li).toHaveTextContent('Perentorio');
    expect(li).not.toHaveTextContent('Regola non convalidata');
  });

  it('marks an unvalidated rule once and the Saturday that moved the date', () => {
    const li = row(fx.eventUnvalidatedRule);
    expect(li).toHaveTextContent('Calcolata dalla regola MEM183-2');
    expect(within(li).getAllByText('Regola non convalidata')).toHaveLength(1);
    expect(li).toHaveTextContent('La data si è spostata per un sabato');
    expect(li).toHaveTextContent('non dice se vale la sospensione feriale');
  });

  it('does not call a hand-written override a computed date', () => {
    expect(row(fx.eventOverride)).not.toHaveTextContent('Calcolata');
  });

  it('says «Senza data» and the alarm for an event with no date', () => {
    const li = row(fx.eventNoDate);
    expect(li).toHaveTextContent('Senza data');
    expect(within(li).getAllByText('Senza data')).toHaveLength(2);
  });

  it('counts an overdue deadline and does not repeat its alarm', () => {
    const li = row(fx.eventOverdue);
    expect(li).toHaveTextContent('scaduto da 5 giorni');
    expect(li).not.toHaveTextContent('Scaduto'); // the count says it
  });

  it('shows the state of a closed event instead of a count', () => {
    const li = row(fx.eventFiled);
    expect(li).toHaveTextContent('Depositato');
    expect(li).not.toHaveTextContent(/scaduto da|mancano/);
  });

  it('names the practice, never its code, and links it to its page; it can leave the practice out', async () => {
    const api = fakeWorkApi({ 'GET /work/practices': { data: { practices: fx.practiceList } } });
    const li = row(fx.eventHearing);
    const link = await within(li).findByRole('link', { name: /Società Alfa Esempio S\.r\.l\./ });
    expect(link).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(li).not.toHaveTextContent('P-001');
    document.body.innerHTML = '';
    const other = row(fx.eventHearing, { showPractice: false });
    expect(within(other).queryByRole('link')).toBeNull();
    api.restore();
  });

  it('counts the tasks the core made from an open event, as its own', () => {
    const li = row(fx.eventWithTasks);
    expect(li).toHaveTextContent('1 compito collegato');
  });

  it('opens the event\'s sheet by its code', async () => {
    row(fx.eventComputed);
    await userEvent.click(screen.getByRole('button', { name: /E-0002/ }));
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
