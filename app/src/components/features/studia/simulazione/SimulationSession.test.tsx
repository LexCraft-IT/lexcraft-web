import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimulationSession } from './SimulationSession';
import { clearDraft, loadDraft } from './simulationDraft';
import { DEMO_TRACE } from './simulazioneDemo';

const T0 = new Date('2026-12-05T09:00:00').getTime();

const open = (address = '/learn/simulazione/prova') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <SimulationSession />
    </MemoryRouter>,
  );

const start = () => fireEvent.click(screen.getByRole('button', { name: 'Inizia la simulazione' }));
const essay = () => screen.getByLabelText('Il tuo elaborato') as HTMLTextAreaElement;

describe('SimulationSession (draft, fake data)', () => {
  beforeEach(() => {
    clearDraft(DEMO_TRACE.id);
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
    expect(screen.queryByText(/Tizio acquista da Caio/)).toBeNull();
    start();
    expect(screen.getByText(/Tizio acquista da Caio/)).toBeTruthy();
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
    expect(loadDraft(DEMO_TRACE.id)?.text).toBe('In fatto e in diritto');
    expect(screen.getByText(/5 parole · salvato alle/)).toBeTruthy();
  });

  it('refuses a paste and a copy while writing, and says so', () => {
    open();
    start();
    const pasted = fireEvent.paste(essay(), { clipboardData: { getData: () => 'testo incollato' } });
    expect(pasted).toBe(false);
    expect(fireEvent.copy(screen.getByText(/Tizio acquista da Caio/))).toBe(false);
    expect(screen.getByRole('alert').textContent).toBe('Copiare e incollare non è consentito durante la prova.');
    expect(essay().value).toBe('');
  });

  it('hands the essay in as it is when the time runs out', () => {
    open('/learn/simulazione/prova?secondi=30');
    start();
    fireEvent.change(essay(), { target: { value: 'Parere incompiuto' } });
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByRole('heading', { name: 'Tempo scaduto: elaborato consegnato' })).toBeTruthy();
    expect(screen.queryByLabelText('Il tuo elaborato')).toBeNull();
    const stored = loadDraft(DEMO_TRACE.id);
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
    expect(screen.getByRole('link', { name: 'collega la tua app AI a LexCraft' }).getAttribute('href')).toBe('/collega-app');
  });
});
