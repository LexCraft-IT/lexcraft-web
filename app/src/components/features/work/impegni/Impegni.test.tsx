import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkConflictError, workService } from '../../../../services/workService';
import { plannerStore } from '../../planner/plannerStore';
import { resetWork, workStore } from '../workStore';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import * as fx from '../__fixtures__';
import { impegniRange, impegniRoutes, impegniUndated } from '../__fixtures__/impegni';
import { ImpegnoEventSection } from '../ImpegnoEventSection';
import { impegnoFailure } from './impegniUi';
import { ImpegnoResponsible } from './ImpegnoResponsible';

let api: ReturnType<typeof fakeWorkApi> | null = null;
beforeEach(() => plannerStore.setState({ version: 0, notice: null }));
afterEach(() => {
  api?.restore();
  api = null;
  resetWork();
});

const eventWithImpegno = { ...fx.eventHearing, impegno: { id: '7c1d2e3f-0000-4000-8000-000000000002', priority: 1, labels: ['cliente'], recurrence: null, recurrenceFrom: 'pianificata' } };
const routes: FakeWorkRoutes = {
  ...impegniRoutes,
  'GET /work/members': { data: { members: fx.members } },
  'PATCH /work/impegni/7c1d2e3f-0000-4000-8000-000000000002': { data: { task: {}, event: eventWithImpegno, responsible: fx.anna } },
};

describe('the client of the impegni', () => {
  it('reads the interval, the undated ones and the snake_case task', async () => {
    api = fakeWorkApi(impegniRoutes);
    expect(await workService.impegni({ from: '2027-03-01', to: '2027-03-31' })).toEqual(impegniRange);
    expect(await workService.undatedImpegni()).toEqual(impegniUndated);
    const impegno = await workService.getImpegno(impegniRange.tasks[0].id);
    expect(impegno.task.planned_date).toBe('2027-03-12');
    expect(impegno.responsible?.name).toBe('Carlo Neri');
  });
});

describe('«Responsabile»', () => {
  it('offers the firm\'s members, and nobody in particular', async () => {
    api = fakeWorkApi(routes);
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<ImpegnoResponsible value={null} onChange={onChange} />);
    const select = screen.getByLabelText('Responsabile');
    expect(within(select).getByRole('option', { name: 'Nessuno in particolare' })).toBeInTheDocument();
    await user.selectOptions(select, await screen.findByRole('option', { name: /Carlo/ }));
    expect(onChange).toHaveBeenCalledWith(fx.memberCarlo.id);
  });
});

describe('the sheet of a hearing, as an impegno', () => {
  it('saves the priority through the impegno, never the date', async () => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    render(<MemoryRouter><ImpegnoEventSection event={eventWithImpegno} /></MemoryRouter>);
    expect(screen.getByText(/La data è quella dell’evento/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Priorità'), 'Media');
    await waitFor(() => expect(api!.work()).toContain('PATCH /work/impegni/7c1d2e3f-0000-4000-8000-000000000002'));
    const sent = api.sent.find((c) => c.method === 'patch');
    expect(JSON.parse(sent?.data as string)).toEqual({ priority: 3 });
  });

  it('says the server\'s words when the impegno refuses, and keeps the sheet', async () => {
    api = fakeWorkApi({
      ...routes,
      'PATCH /work/impegni/7c1d2e3f-0000-4000-8000-000000000002': { status: 409, data: { detail: 'La data di un’udienza, di un termine o di una verifica è quella dell’evento: cambiarla nell’evento.', error: 'conflict' } },
    });
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    render(<MemoryRouter><ImpegnoEventSection event={eventWithImpegno} /></MemoryRouter>);
    await user.selectOptions(screen.getByLabelText('Priorità'), 'Media');
    expect(await screen.findByRole('alert')).toHaveTextContent(/è quella dell’evento: cambiarla nell’evento/);
  });
});

describe('what a refusal says', () => {
  it('shows the server\'s sentence, and for a stale write says it was read again', () => {
    expect(impegnoFailure(new WorkConflictError('La data è dell’evento.', false), 'x')).toBe('La data è dell’evento.');
    expect(impegnoFailure(new WorkConflictError('La scheda è stata modificata altrove.', true, 'version_conflict'), 'x')).toMatch(/modificato altrove: l’ho ricaricato/);
    expect(impegnoFailure({ status: 400, message: 'Un’udienza non si ripete.' }, 'x')).toBe('Un’udienza non si ripete.');
    expect(impegnoFailure({ status: 500, message: 'boom' }, 'Non riesco a salvare.')).toBe('Non riesco a salvare.');
  });
});
