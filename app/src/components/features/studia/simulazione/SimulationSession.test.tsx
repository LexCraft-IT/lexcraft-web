import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../services/tracceService', () => ({ tracceService: { list: vi.fn(), get: vi.fn() } }));
vi.mock('../../../../features/connections/connectionsService', () => ({ connectionsService: { listConnectedApps: vi.fn(async () => []) } }));
vi.mock('../../../../store/assistantProposals', () => ({ loadAssistantFeatures: vi.fn(async () => {}) }));

import { tracceService } from '../../../../services/tracceService';
import { trace } from '../tracce/__fixtures__/tracce';
import { tracesSwitchStore } from '../tracce/tracesSwitch';
import { SimulationSession } from './SimulationSession';
import { clearDraft, loadDraft } from './simulationDraft';
import { SimulationEntry } from './SimulationEntry';
import { SimulationPage } from './SimulationPage';

const TRACE = trace();
const T0 = new Date('2026-12-05T09:00:00').getTime();

const open = (address = '/learn/tracce/t1/simulazione') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <SimulationSession trace={TRACE} />
    </MemoryRouter>,
  );

const start = () => fireEvent.click(screen.getByRole('button', { name: 'Inizia la simulazione' }));
const essay = () => screen.getByLabelText('Il tuo elaborato') as HTMLTextAreaElement;

describe('SimulationSession', () => {
  beforeEach(() => {
    clearDraft('t1');
    clearDraft('t2');
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the conditions first, and the trace only once started', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Simulazione della prova scritta' })).toBeTruthy();
    expect(screen.getByText(/Hai 7 ore da quando inizi/)).toBeTruthy();
    expect(screen.getByText(/D\.M\. 3 settembre 2026, art\. 2, commi 2 e 4/)).toBeTruthy();
    expect(screen.queryByTestId('simulazione-traccia')).toBeNull();
    start();
    expect(screen.getByTestId('simulazione-traccia').textContent).toBe(TRACE.testoTraccia);
    expect(screen.getByRole('timer').textContent).toBe('7:00:00');
  });

  it('counts down and saves the essay in the browser a moment after the last key', () => {
    open();
    start();
    fireEvent.change(essay(), { target: { value: 'In fatto e in diritto' } });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole('timer').textContent).toBe('6:59:58');
    expect(loadDraft(TRACE.id)?.text).toBe('In fatto e in diritto');
    expect(screen.getByText(/5 parole · salvato alle/)).toBeTruthy();
  });

  it('refuses a paste and a copy while writing, and says so', () => {
    open();
    start();
    const pasted = fireEvent.paste(essay(), { clipboardData: { getData: () => 'testo incollato' } });
    expect(pasted).toBe(false);
    expect(fireEvent.copy(screen.getByTestId('simulazione-traccia'))).toBe(false);
    expect(screen.getByRole('alert').textContent).toBe('Copiare e incollare non è consentito durante la prova.');
    expect(essay().value).toBe('');
  });

  it('hands the essay in as it is when the time runs out', () => {
    open('/learn/tracce/t1/simulazione?secondi=30');
    start();
    fireEvent.change(essay(), { target: { value: 'Parere incompiuto' } });
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByRole('heading', { name: 'Tempo scaduto: elaborato consegnato' })).toBeTruthy();
    expect(screen.queryByLabelText('Il tuo elaborato')).toBeNull();
    const stored = loadDraft(TRACE.id);
    expect(stored?.deliveredBy).toBe('tempo');
    expect(stored?.deliveredAt).toBe(T0 + 30_000);
    expect(stored?.text).toBe('Parere incompiuto');
  });

  it('resumes a simulation left open, with the time that passed meanwhile', () => {
    const first = open();
    start();
    fireEvent.change(essay(), { target: { value: 'Prima parte' } });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    first.unmount();
    vi.setSystemTime(T0 + 60 * 60 * 1000);
    open();
    expect(essay().value).toBe('Prima parte');
    expect(screen.getByRole('timer').textContent).toBe('6:00:00');
  });

  it('opens on the hand-in when the time ran out while the page was closed', () => {
    const first = open();
    start();
    first.unmount();
    vi.setSystemTime(T0 + 8 * 60 * 60 * 1000);
    open();
    expect(screen.getByRole('heading', { name: 'Tempo scaduto: elaborato consegnato' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Fallo correggere dalla tua AI' })).toBeTruthy();
  });

  it('keeps one essay for each trace, and deletes only the one asked', () => {
    const first = open();
    start();
    first.unmount();
    render(
      <MemoryRouter>
        <SimulationSession trace={trace({ id: 't2', titolo: 'Altra' })} />
      </MemoryRouter>,
    );
    start();
    expect(loadDraft('t1')).not.toBeNull();
    clearDraft('t2');
    expect(loadDraft('t2')).toBeNull();
    expect(loadDraft('t1')?.trace.titolo).toBe(TRACE.titolo);
  });

  it('is deleted from the trace\'s page, once confirmed', () => {
    const session = open();
    start();
    session.unmount();
    render(
      <MemoryRouter>
        <SimulationEntry trace={TRACE} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/scade il 5 dicembre alle 16:00/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancella l’elaborato' }));
    expect(loadDraft('t1')).not.toBeNull();
    // The confirmation answers once it has risen into sight.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancella' }));
    expect(loadDraft('t1')).toBeNull();
    expect(localStorage.getItem('visualex.studia.simulazione')).toBeNull();
    expect(screen.getByRole('link', { name: 'Vai alla simulazione' }).getAttribute('href')).toBe('/learn/tracce/t1/simulazione');
  });

  it('opens an essay already begun with no request, whatever the switch says', () => {
    const session = open();
    start();
    fireEvent.change(essay(), { target: { value: 'Scritto prima' } });
    session.unmount();
    tracesSwitchStore.setState({ state: 'off' });
    render(
      <MemoryRouter initialEntries={['/learn/tracce/t1/simulazione']}>
        <Routes>
          <Route path="/learn/tracce/:id/simulazione" element={<SimulationPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(essay().value).toBe('Scritto prima');
    expect(tracceService.get).not.toHaveBeenCalled();
  });

  it('reads the trace from the server for a new simulation', async () => {
    vi.useRealTimers();
    tracesSwitchStore.setState({ state: 'on' });
    vi.mocked(tracceService.get).mockResolvedValue(TRACE);
    render(
      <MemoryRouter initialEntries={['/learn/tracce/t1/simulazione']}>
        <Routes>
          <Route path="/learn/tracce/:id/simulazione" element={<SimulationPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('button', { name: 'Inizia la simulazione' })).toBeTruthy();
    expect(tracceService.get).toHaveBeenCalledWith('t1');
  });
});
