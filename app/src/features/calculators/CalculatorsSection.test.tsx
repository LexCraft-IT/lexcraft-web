import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { get, put, post, del } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn(), del: vi.fn() }));
vi.mock('../../services/api', () => ({ apiClient: { get, put, post, delete: del } }));

import { CalculatorsSection } from './CalculatorsSection';

const tool = (name: string, title: string, more: object = {}) => ({ name, title, line: `Riga di ${title}`, on: true, writesFile: false, superseded: false, until: null, updated: null, expired: false, ...more });
const answer = (more: object = {}) => ({
  available: true,
  profiles: [
    { id: 'tutti', title: 'Tutti', groups: ['interessi', 'penale', 'modelli'] },
    { id: 'penale', title: 'Penale', groups: ['penale', 'modelli'] },
    { id: 'civile', title: 'Civile', groups: ['interessi', 'modelli'] },
  ],
  chosenProfiles: ['tutti'],
  groups: [
    { id: 'interessi', title: 'Interessi', tools: [tool('interessi_mora', 'Interessi di mora', { until: '2026-12-31', expired: true }), tool('interessi_legali', 'Interessi legali', { until: '2027-12-31' })] },
    { id: 'penale', title: 'Penale', tools: [tool('fine_pena', 'Fine pena')] },
    { id: 'modelli', title: 'Modelli', tools: [tool('esporta_atto_docx', 'Atto in Word', { writesFile: true })] },
  ],
  files: 0,
  ...more,
});

beforeEach(() => {
  get.mockResolvedValue({ data: answer() });
  put.mockResolvedValue({});
  post.mockResolvedValue({});
  del.mockResolvedValue({ data: { left: 0 } });
});
afterEach(() => vi.clearAllMocks());

const draw = async () => {
  render(<CalculatorsSection />);
  await screen.findByRole('group', { name: 'Profili' });
  return userEvent.setup();
};
const profile = (name: string) => within(screen.getByRole('group', { name: 'Profili' })).getByRole('button', { name });

describe('«Calcolatori per la tua IA»', () => {
  it('says what stays on the computer and what does not, and that everything is on', async () => {
    await draw();
    expect(screen.getByText(/lo riceve anche chi la fornisce/)).toBeInTheDocument();
    expect(screen.getByText(/^Tutti accesi \(4\)\. Ogni cambio vale subito/)).toBeInTheDocument();
    expect(profile('Tutti')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Accendi tutti' })).toBeNull();
    expect(screen.getByText(/non sono cifrati/)).toBeInTheDocument();
  });

  it('adds profiles up, and goes back to «Tutti» with the last one', async () => {
    const user = await draw();
    await user.click(profile('Penale'));
    expect(put).toHaveBeenLastCalledWith('/local/calculators', { profiles: ['penale'], groups: ['penale', 'modelli'], tools: ['fine_pena', 'esporta_atto_docx'] });
    expect(profile('Tutti')).toHaveAttribute('aria-pressed', 'false');
    await user.click(profile('Civile'));
    await waitFor(() => expect(put).toHaveBeenLastCalledWith('/local/calculators', expect.objectContaining({ profiles: ['penale', 'civile'], groups: ['interessi', 'penale', 'modelli'] })));
    await user.click(profile('Civile'));
    await user.click(profile('Penale'));
    expect(profile('Tutti')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(put).toHaveBeenLastCalledWith('/local/calculators', expect.objectContaining({ profiles: ['tutti'] })));
  });

  it('turns one tool off by hand: «Scelta tua», the group no longer whole, and «Accendi tutti» back', async () => {
    const user = await draw();
    await user.click(screen.getByRole('button', { name: /^Interessi/ }));
    const group = screen.getByRole('group', { name: 'Interessi' });
    expect(within(group).getByText('Dati validi solo fino al 31 dicembre 2026')).toBeInTheDocument();
    expect(within(group).getByText('Dati validi fino al 31 dicembre 2027')).toBeInTheDocument();
    await user.click(within(group).getByRole('switch', { name: 'Interessi legali' }));
    expect(put).toHaveBeenLastCalledWith('/local/calculators', { profiles: [], groups: ['penale', 'modelli'], tools: ['interessi_mora', 'fine_pena', 'esporta_atto_docx'] });
    expect(screen.getByText('Scelta tua')).toBeInTheDocument();
    expect(screen.getByText('1 acceso su 2')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Tutto il gruppo Interessi' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Accendi tutti' }));
    expect(screen.queryByText('Scelta tua')).toBeNull();
    expect(profile('Tutti')).toHaveAttribute('aria-pressed', 'true');
  });

  it('goes back to what the app holds when a choice could not be kept', async () => {
    const user = await draw();
    put.mockRejectedValueOnce({ status: 500 });
    await user.click(screen.getByRole('switch', { name: 'Tutto il gruppo Penale' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a salvare la scelta');
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Tutto il gruppo Penale' })).toBeChecked());
  });

  it('goes back to the last choice kept even when the app cannot be read again, and lets no old answer cover a new switch', async () => {
    const user = await draw();
    await user.click(screen.getByRole('switch', { name: 'Tutto il gruppo Modelli' }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    get.mockRejectedValue({ status: 500 });
    put.mockRejectedValueOnce({ status: 500 });
    await user.click(screen.getByRole('switch', { name: 'Tutto il gruppo Penale' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Tutto il gruppo Penale' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Tutto il gruppo Modelli' })).not.toBeChecked();
    // A reading on its way when a switch is pressed: its answer is older than the switch.
    let answerNow: (value: unknown) => void = () => undefined;
    get.mockReset();
    get.mockReturnValue(new Promise((resolve) => { answerNow = resolve; }));
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(get).toHaveBeenCalled());
    await user.click(screen.getByRole('switch', { name: 'Tutto il gruppo Interessi' }));
    answerNow({ data: answer() });
    await waitFor(() => expect(put).toHaveBeenCalledTimes(3));
    expect(screen.getByRole('switch', { name: 'Tutto il gruppo Interessi' })).not.toBeChecked();
  });

  it('counts the files again when the window comes back, keeps the focus, and takes a second click as the first', async () => {
    const user = await draw();
    expect(screen.queryByRole('button', { name: /Cancella/ })).toBeNull();
    get.mockResolvedValue({ data: answer({ files: 1 }) });
    window.dispatchEvent(new Event('focus'));
    await user.click(await screen.findByRole('button', { name: 'Cancella il file adesso' }));
    await screen.findByText('File cancellati.');
    expect(screen.getByText('File creati dai calcolatori')).toHaveFocus();
    post.mockRejectedValueOnce({ status: 429 });
    await user.click(screen.getByRole('button', { name: 'Apri la cartella' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens the folder and deletes the files, saying when one is still open elsewhere', async () => {
    get.mockResolvedValue({ data: answer({ files: 2 }) });
    const user = await draw();
    await user.click(screen.getByRole('button', { name: 'Apri la cartella' }));
    expect(post).toHaveBeenCalledWith('/local/calculators/files/open');
    del.mockResolvedValueOnce({ data: { left: 1 } });
    await user.click(screen.getByRole('button', { name: 'Cancella i 2 file adesso' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('ancora aperto');
    await user.click(await screen.findByRole('button', { name: 'Cancella il file adesso' }));
    expect(await screen.findByText('File cancellati.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancella/ })).toBeNull();
  });

  it('in an app without them says so; a failure can be tried again', async () => {
    get.mockRejectedValueOnce({ status: 404 });
    const { unmount } = render(<CalculatorsSection />);
    expect(await screen.findByText('Non disponibili in questa versione dell’app.')).toBeInTheDocument();
    unmount();
    get.mockRejectedValueOnce({ status: 500 });
    render(<CalculatorsSection />);
    await userEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('group', { name: 'Profili' })).toBeInTheDocument();
  });
});
