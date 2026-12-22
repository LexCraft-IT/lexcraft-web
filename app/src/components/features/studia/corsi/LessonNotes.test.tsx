import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../../services/api', () => ({ apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('../../../../store/assistantProposals', () => ({ loadAssistantFeatures: vi.fn(async () => {}) }));

import { apiClient } from '../../../../services/api';
import { notificationStore, resetNotifications, undoNotification } from '../../../ui/notifications/notifications';
import type { NotaLezione } from '../../../../types/corsi';
import { coursesSwitchStore } from './coursesSwitch';
import { ModuleSession } from './ModuleSession';
import { readWork, saveStepReached } from './moduleSteps';
import { lesson } from './__fixtures__/corsi';

// The learner's own notes on a lesson's words (core spec 2026-12-22-learn-courses-community-design §4).

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);
const patch = vi.mocked(apiClient.patch);
const remove = vi.mocked(apiClient.delete);
const M = '/lingo/corsi/corso-1/moduli/m-3';

// «Che cos’è» is 9 characters, «Il » 3, «marchio» 7: « distingue i prodotti…» starts at 19.
const nota = (over: Partial<NotaLezione> = {}): NotaLezione => ({
  id: 'n-1', bloccoId: 'b-1', inizio: 20, citazione: 'distingue i prodotti', testo: 'Funzione distintiva.', createdAt: '2026-12-22T10:00:00Z', updatedAt: '2026-12-22T10:00:00Z', ...over,
});

async function reading(note: NotaLezione[] | undefined = []) {
  saveStepReached('m-3', 1);
  get.mockResolvedValue({ data: lesson({ stato: 'in-corso', note }) });
  const drawn = render(
    <MemoryRouter initialEntries={['/learn/percorsi/corso-1/moduli/m-3']}>
      <Routes>
        <Route path="/learn/percorsi/:id/moduli/:moduloId" element={<ModuleSession />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Il segno distintivo' });
  return drawn;
}

function select(from: number, to: number) {
  const words = screen.getByText(/distingue i prodotti/).firstChild!;
  const range = document.createRange();
  range.setStart(words, from);
  range.setEnd(words, to);
  range.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10);
  document.getSelection()!.removeAllRanges();
  document.getSelection()!.addRange(range);
  fireEvent(document, new Event('selectionchange'));
}
const noted = () => [...document.querySelectorAll('[data-noted]')].map((el) => el.textContent).join('');
const notes = () => screen.getByRole('region', { name: 'Le tue note' });

beforeEach(() => {
  vi.clearAllMocks();
  resetNotifications();
  sessionStorage.clear();
  coursesSwitchStore.setState({ state: 'on' });
});

describe('a note on a lesson’s words', () => {
  it('takes the words selected, saves them with their place, and underlines them', async () => {
    const user = userEvent.setup();
    await reading();
    select(1, 21);
    await user.click(screen.getByRole('button', { name: 'Annota' }));
    const field = screen.getByRole('textbox', { name: 'La tua nota' });
    expect(field).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Salva la nota' })).toBeDisabled();
    await user.type(field, 'Funzione distintiva.');
    post.mockResolvedValueOnce({ data: nota() });
    await user.click(screen.getByRole('button', { name: 'Salva la nota' }));
    expect(post).toHaveBeenCalledWith(`${M}/note`, { bloccoId: 'b-1', inizio: 20, citazione: 'distingue i prodotti', testo: 'Funzione distintiva.' });
    await waitFor(() => expect(within(notes()).getByRole('listitem')).toHaveTextContent('Funzione distintiva.'));
    expect(screen.queryByRole('textbox', { name: 'La tua nota' })).toBeNull();
    expect(noted()).toBe('distingue i prodotti');
  });

  it('from the keyboard: N annotates the words selected, without the spaces around them', async () => {
    await reading();
    select(0, 11);
    fireEvent.keyDown(document.querySelector('[data-lesson-text]')!, { key: 'n' });
    expect(screen.getByRole('textbox', { name: 'La tua nota' })).toHaveFocus();
    expect(readWork('m-3')['b-1'].nota).toMatchObject({ inizio: 20, citazione: 'distingue' });
  });

  it('with no words selected says what to do, and opens nothing', async () => {
    const user = userEvent.setup();
    await reading();
    await user.click(screen.getByRole('button', { name: 'Annota' }));
    expect(notificationStore.getState().entries.at(-1)?.message).toBe('Seleziona prima le parole da annotare.');
    expect(screen.queryByRole('textbox', { name: 'La tua nota' })).toBeNull();
  });

  it('keeps the note half written across a reload, and the words when the save fails', async () => {
    const user = userEvent.setup();
    const { unmount } = await reading();
    select(1, 21);
    await user.click(screen.getByRole('button', { name: 'Annota' }));
    await user.type(screen.getByRole('textbox', { name: 'La tua nota' }), 'A metà');
    expect(readWork('m-3')['b-1'].nota).toMatchObject({ testo: 'A metà' });
    unmount();
    await reading();
    expect(screen.getByRole('textbox', { name: 'La tua nota' })).toHaveValue('A metà');
    post.mockRejectedValueOnce({ status: 409, data: { detail: 'Un modulo tiene al massimo 200 note: eliminane una.' } });
    await user.click(screen.getByRole('button', { name: 'Salva la nota' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('al massimo 200 note');
    expect(screen.getByRole('textbox', { name: 'La tua nota' })).toHaveValue('A metà');
  });

  it('is edited, deleted, and put back by «Annulla»', async () => {
    const user = userEvent.setup();
    await reading([nota()]);
    await user.click(screen.getByRole('button', { name: /^Modifica la nota su/ }));
    const field = screen.getByRole('textbox', { name: 'La tua nota' });
    await user.clear(field);
    await user.type(field, 'Rivista');
    patch.mockResolvedValueOnce({ data: nota({ testo: 'Rivista' }) });
    await user.click(screen.getByRole('button', { name: 'Salva la nota' }));
    expect(patch).toHaveBeenCalledWith('/lingo/corsi/corso-1/note/n-1', { testo: 'Rivista' });
    expect(await within(notes()).findByText('Rivista')).toBeInTheDocument();

    remove.mockResolvedValueOnce({ data: undefined });
    await user.click(screen.getByRole('button', { name: /^Elimina la nota su/ }));
    await waitFor(() => expect(noted()).toBe(''));
    expect(remove).toHaveBeenCalledWith('/lingo/corsi/corso-1/note/n-1');
    post.mockResolvedValueOnce({ data: nota({ id: 'n-2', testo: 'Rivista' }) });
    await undoNotification(notificationStore.getState().entries.at(-1)!.id);
    expect(await screen.findByText('Rivista')).toBeInTheDocument();
  });

  it('is listed but not underlined where the text does not read its words, and never changes a character', async () => {
    await reading([nota({ inizio: 2 }), nota({ id: 'n-2', inizio: 23, citazione: 'tingue' })]);
    expect(within(notes()).getAllByRole('listitem')).toHaveLength(2);
    expect(noted()).toBe('tingue');
    expect(document.querySelector('[data-lesson-text]')!.textContent).toContain('Il marchio distingue i prodotti, come dice');
  });

  it('a server with no notes: no «Annota», nothing else changes', async () => {
    saveStepReached('m-3', 1);
    get.mockResolvedValue({ data: lesson({ stato: 'in-corso' }) });
    render(
      <MemoryRouter initialEntries={['/learn/percorsi/corso-1/moduli/m-3']}>
        <Routes><Route path="/learn/percorsi/:id/moduli/:moduloId" element={<ModuleSession />} /></Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('button', { name: /^Evidenziatore \(/ });
    expect(screen.queryByRole('button', { name: 'Annota' })).toBeNull();
  });
});
