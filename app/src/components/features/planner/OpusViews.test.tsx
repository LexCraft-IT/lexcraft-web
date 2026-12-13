import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Task } from '../../../types/tasks';

const service = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  complete: vi.fn(),
  reopen: vi.fn(),
  trash: vi.fn(),
  restore: vi.fn(),
}));
vi.mock('../../../services/taskService', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../services/taskService')>()), taskService: service }));
const study = vi.hoisted(() => ({ session: vi.fn() }));
vi.mock('../../../services/studiaService', () => ({ studiaService: study }));

import { InboxView, TaskTrashView, TodayView, UpcomingView } from './OpusViews';
import { plannerStore } from './plannerStore';
import { forgetSubtaskReads } from './useMissingSubtasks';
import { registerUndoToastListener, type UndoToast } from '../../../hooks/useUndoableAction';
import { appStore } from '../../../store/useAppStore';
import { resetNotifications } from '../../ui/notifications/notifications';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

const TODAY = '2026-10-20';

function task(id: string, fields: Partial<Task> = {}): Task {
  return {
    id, title: `Compito ${id}`, description: null, priority: 4, labels: [], position: 0, parentId: null,
    dossierId: null, dossierItemId: null, plannedDate: null, plannedTime: null, dueDate: null, dueTime: null,
    recurrence: null, recurrenceFrom: 'pianificata', origin: 'lavoro', completedAt: null, deletedAt: null,
    createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z', ...fields,
  };
}

const answer = (tasks: Task[]) => ({ today: TODAY, tasks, truncated: false });
const renderAt = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

let toasts: (UndoToast | null)[];
let unregister: () => void;

beforeEach(() => {
  forgetSubtaskReads();
  Object.values(service).forEach((fn) => fn.mockReset());
  study.session.mockReset().mockResolvedValue({ conteggi: { dovute: 0, nuove: 0 }, cards: [] });
  plannerStore.setState({ version: 0, todayCount: null, today: null, notice: null, quickAdd: null, folded: {} });
  appStore.setState({ dossiers: [{ id: 'd1', title: 'Ricorso Rossi', createdAt: '', items: [], kind: 'lavoro' }] });
  toasts = [];
  unregister = registerUndoToastListener((t) => toasts.push(t));
});
afterEach(() => {
  unregister();
  const last = toasts[toasts.length - 1];
  last?.onDismiss();
  // Every notification left, «Ripristinato» and older «Annulla» too: a countdown still running when the file ends
  // fires after jsdom is gone («document is not defined», an unhandled error that fails the run).
  resetNotifications();
});

describe('«Oggi»', () => {
  it('holds the rows while it reads, then lists the missed deadlines and the late tasks first, and gives the bar its count', async () => {
    let resolve!: (value: unknown) => void;
    service.list.mockReturnValue(new Promise((r) => (resolve = r)));
    renderAt(<TodayView />);
    expect(screen.getByRole('heading', { level: 2, name: 'Scadenziario' })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    await act(async () =>
      resolve(
        answer([
          task('a', { plannedDate: TODAY }),
          task('b', { plannedDate: '2026-10-18', dueDate: '2026-10-19', priority: 1, dossierId: 'd1', labels: ['udienza', 'DPO'] }),
          task('c', { plannedDate: '2026-10-19' }),
        ]),
      ),
    );
    const groups = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(groups).toEqual(['Termini scaduti, 1 compito', 'In ritardo, 1 compito', 'Oggi · mar 20, 1 compito']);
    // Under «Oggi» the row does not say «Oggi» again (LC83).
    expect(within(screen.getByRole('list', { name: 'Oggi · martedì 20 ottobre' })).queryByText(/^Oggi/)).toBeNull();
    expect(within(screen.getByRole('list', { name: 'In ritardo' })).getByRole('checkbox', { name: /Compito c/ })).toBeInTheDocument();
    const overdue = screen.getByRole('list', { name: 'Termini scaduti' });
    // Labels as the dossiers' tags: the first letter capitalised, the rest as typed.
    expect(within(overdue).getByText('Udienza')).toBeInTheDocument();
    expect(within(overdue).getByText('DPO')).toBeInTheDocument();
    expect(within(overdue).getByText(/Termine finale ieri · scaduto da 1 giorno/)).toBeInTheDocument();
    expect(within(overdue).getByText('Urgente')).toBeInTheDocument();
    expect(within(overdue).getByRole('link', { name: /Ricorso Rossi/ })).toHaveAttribute('href', '/pratiche?dossier=d1');
    // The count is still overdue plus today: every task the view lists.
    expect(plannerStore.getState().todayCount).toEqual({ work: 3, learn: 0, forum: 0 });
    expect(service.list).toHaveBeenCalledWith('today', undefined);
  });

  it('adds with one command, the field in the flow at every width: no button floats over the list, no sheet (LC83, L-73)', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY })]));
    // A phone: below md.
    const media = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList);
    renderAt(<TodayView />);
    await screen.findByRole('button', { name: 'Compito a' });
    const view = screen.getByRole('region', { name: 'Scadenziario' });
    expect(within(view).getAllByLabelText('Nuovo compito')).toHaveLength(1);
    expect(screen.queryAllByRole('button', { name: /^Aggiungi/ }).map((button) => button.textContent)).toEqual(['Aggiungi il compito']);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.querySelector('[class*="fixed"]')).toBeNull();
    // No line that explains the view.
    expect(screen.queryByText(/compiti$/)).toBeNull();
    media.mockRestore();
  });

  it('says when there is nothing for today', async () => {
    service.list.mockResolvedValue(answer([]));
    renderAt(<TodayView />);
    expect(await screen.findByText('Nessun compito per oggi')).toBeInTheDocument();
  });

  it('says an empty day on one line, no picture, then the dossiers last worked on in a compact list (LC30, LC83)', async () => {
    appStore.setState({
      dossiers: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, title: `Dossier ${id}`, createdAt: `2026-11-0${i + 1}T10:00:00Z`, items: [], kind: 'lavoro' as const })),
    });
    service.list.mockResolvedValue(answer([]));
    renderAt(<TodayView />);
    const riprendi = await screen.findByRole('region', { name: 'Riprendi' });
    // The three most recent, the newest first.
    expect(within(riprendi).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/pratiche?dossier=d', '/pratiche?dossier=c', '/pratiche?dossier=b',
    ]);
    expect(document.querySelector('svg[role="img"], img')).toBeNull();
    expect(service.list).toHaveBeenCalledTimes(1);
  });

  it('«Riprendi» says a practice\'s code and next event, a dossier\'s sources, never «0 voci» (W6)', async () => {
    resetWork();
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const api = fakeWorkApi({
      'GET /work/practices': { data: { practices: [fx.practiceActive] } },
      'GET /work/events': { data: { events: fx.eventList } },
    });
    try {
      appStore.setState({
        dossiers: [
          { id: fx.practiceActive.dossierId, title: 'Fornitura Alfa', createdAt: '2026-11-02T10:00:00Z', items: [], kind: 'lavoro' as const },
          { id: 'sola', title: 'Ricerca sola', createdAt: '2026-11-01T10:00:00Z', items: [], kind: 'lavoro' as const },
        ],
      });
      service.list.mockResolvedValue(answer([]));
      renderAt(<TodayView />);
      const riprendi = await screen.findByRole('region', { name: 'Riprendi' });
      const [practice, other] = within(riprendi).getAllByRole('link');
      expect(await within(practice).findByText('P-001')).toBeInTheDocument();
      expect(await within(practice).findByText('12/03/2027 · Controllo della riserva del giudice')).toBeInTheDocument();
      expect(within(other).getByText('0 fonti · 0 articoli')).toBeInTheDocument();
      expect(within(riprendi).queryByText(/voci|Pratica di lavoro/)).toBeNull();
    } finally {
      api.restore();
      resetWork();
    }
  });

  it('says a failed read and reads again on «Riprova»', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // (The third read is the list the task's subtasks come from.)
    service.list.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(answer([task('a', { plannedDate: TODAY })])).mockResolvedValue(answer([]));
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('button', { name: 'Compito a' })).toBeInTheDocument();
    // Logged by its status, never the request's titles.
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('today'), 503);
    warn.mockRestore();
  });

  it('ticks with Space on the checkbox, hides the row, and «Annulla» reopens it', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY })]));
    service.complete.mockResolvedValue({ task: task('a'), recurred: null });
    service.reopen.mockResolvedValue(task('a'));
    renderAt(<TodayView />);
    const tick = await screen.findByRole('checkbox', { name: 'Segna come fatto: Compito a' });
    // A real checkbox: the browser turns Space into a click.
    fireEvent.click(tick);
    await waitFor(() => expect(service.complete).toHaveBeenCalledWith('a', undefined));
    await waitFor(() => expect(toasts[toasts.length - 1]?.message).toBe('Compito completato'));
    await act(async () => toasts[toasts.length - 1]!.onUndo());
    expect(service.reopen).toHaveBeenCalledWith('a');
    // Every write reads the views again.
    expect(plannerStore.getState().version).toBe(2);
  });

  it('after «Annulla», gives the focus back to the restored task, not the first one (#585, LC91)', async () => {
    let done = false;
    service.list.mockImplementation(async () => answer(['a', 'b', 'c'].filter((id) => !(done && id === 'b')).map((id) => task(id, { plannedDate: TODAY }))));
    service.complete.mockImplementation(async () => { done = true; return { task: task('b'), recurred: null }; });
    service.reopen.mockImplementation(async () => { done = false; return task('b'); });
    renderAt(<TodayView />);
    const tick = await screen.findByRole('checkbox', { name: 'Segna come fatto: Compito b' });
    tick.focus();
    fireEvent.click(tick);
    await waitFor(() => expect(toasts[toasts.length - 1]?.message).toBe('Compito completato'));
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Segna come fatto: Compito b' })).toBeNull());
    // The focus went on to the next row while the task was gone.
    expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Segna come fatto: Compito c' }));
    await act(async () => toasts[toasts.length - 1]!.onUndo());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Segna come fatto: Compito b' })));
  });

  it('ticks a repeating task with its occurrence, and «Annulla» puts its date back', async () => {
    const weekly = task('w', { plannedDate: TODAY, recurrence: 'FREQ=WEEKLY' });
    service.list.mockResolvedValue(answer([weekly]));
    service.complete.mockResolvedValue({ task: weekly, recurred: { previousPlannedDate: TODAY, plannedDate: '2026-10-27' } });
    service.update.mockResolvedValue(weekly);
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Compito w/ }));
    await waitFor(() => expect(service.complete).toHaveBeenCalledWith('w', TODAY));
    await waitFor(() => expect(toasts[toasts.length - 1]?.message).toBe('Fatto: torna mar 27 ott'));
    await act(async () => toasts[toasts.length - 1]!.onUndo());
    expect(service.update).toHaveBeenCalledWith('w', { plannedDate: TODAY });
  });

  it('puts a row back and says why when the tick is refused, without the title', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY })]));
    service.complete.mockRejectedValue({ status: 409, message: 'Il compito è già passato alla data successiva.' });
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Compito a/ }));
    await waitFor(() => expect(plannerStore.getState().notice?.message).toBe('Il compito è già passato alla data successiva.'));
    expect(screen.getByRole('checkbox', { name: /Compito a/ })).toBeInTheDocument();
    // A 4xx reads the view again: the row on screen was stale (the lists the subtasks come from are read again too).
    await waitFor(() => expect(service.list.mock.calls.filter(([view]) => view === 'today')).toHaveLength(2));
  });

  it('follows a new day: a page left open overnight reads again and proposes the new date', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY })]));
    service.create.mockResolvedValue(task('n', { plannedDate: '2026-10-21' }));
    renderAt(<TodayView />);
    expect(await screen.findByText('Oggi · mar 20')).toBeInTheDocument();
    // The bar's count, read every two minutes, answers the next day.
    service.list.mockResolvedValue({ today: '2026-10-21', tasks: [task('a', { plannedDate: '2026-10-21' })], truncated: false });
    act(() => plannerStore.getState().setToday('2026-10-21'));
    expect(await screen.findByText('Oggi · mer 21')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nuovo compito'), { target: { value: 'Telefonare' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi il compito' }));
    await waitFor(() => expect(service.create.mock.calls[0][0]).toMatchObject({ plannedDate: '2026-10-21' }));
  });

  it('reads again when the tab comes back into view', async () => {
    service.list.mockResolvedValue(answer([]));
    renderAt(<TodayView />);
    await screen.findByText('Nessun compito per oggi');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(service.list).toHaveBeenCalledTimes(2));
  });

  it('gives the focus to a neighbour when a task trashed from its sheet leaves', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY }), task('b', { plannedDate: TODAY })]));
    service.trash.mockResolvedValue({ taskCount: 1 });
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Compito a' }));
    const sheet = await screen.findByRole('dialog', { name: 'Compito a' });
    service.list.mockResolvedValue(answer([task('b', { plannedDate: TODAY })]));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Altre azioni sul compito' }));
    fireEvent.click(within(sheet).getByRole('menuitem', { name: 'Sposta nel cestino' }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Compito b/ })).toHaveFocus());
  });

  it('keeps a ticked row hidden until a read made after the tick, even when one made before, or a failed one, answers', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = task('a', { plannedDate: TODAY });
    const b = task('b', { plannedDate: TODAY });
    service.list.mockResolvedValue(answer([a, b]));
    let landTick!: (value: unknown) => void;
    service.complete.mockReturnValue(new Promise((r) => (landTick = r)));
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Compito b/ }));
    expect(screen.queryByRole('checkbox', { name: /Compito b/ })).toBeNull();
    // Another write's read, which started before b's tick landed, still lists b.
    await act(async () => plannerStore.getState().changed());
    expect(screen.queryByRole('checkbox', { name: /Compito b/ })).toBeNull();
    // The tick lands; the read after it fails: what is on screen is older than the tick.
    service.list.mockRejectedValue({ status: 503 });
    await act(async () => landTick({ task: b, recurred: null }));
    await screen.findByRole('button', { name: 'Riprova' });
    expect(screen.queryByRole('checkbox', { name: /Compito b/ })).toBeNull();
    // A read after it, as the server answers it.
    service.list.mockResolvedValue(answer([a]));
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull());
    expect(screen.getByRole('checkbox', { name: /Compito a/ })).toBeInTheDocument();
    warn.mockRestore();
  });

  it('gives the focus to the next row when a row leaves, else the previous one, else the heading', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY }), task('b', { plannedDate: TODAY })]));
    service.complete.mockResolvedValue({ task: task('a'), recurred: null });
    renderAt(<TodayView />);
    const a = await screen.findByRole('checkbox', { name: /Compito a/ });
    a.focus();
    fireEvent.click(a);
    expect(screen.getByRole('checkbox', { name: /Compito b/ })).toHaveFocus();
    service.list.mockResolvedValue(answer([]));
    fireEvent.click(screen.getByRole('checkbox', { name: /Compito b/ }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Scadenziario' })).toHaveFocus());
  });

  it('moves between the rows with the arrows', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: '2026-10-19' }), task('b', { plannedDate: TODAY }), task('c', { plannedDate: TODAY })]));
    renderAt(<TodayView />);
    const [a, b, c] = await screen.findAllByRole('checkbox');
    a.focus();
    // From the overdue list into today's: one sequence.
    fireEvent.keyDown(a, { key: 'ArrowDown' });
    expect(b).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Compito b' }), { key: 'ArrowDown' });
    expect(c).toHaveFocus();
    fireEvent.keyDown(c, { key: 'Home' });
    expect(a).toHaveFocus();
    fireEvent.keyDown(a, { key: 'ArrowUp' });
    expect(a).toHaveFocus();
  });

  it('moves a task to the trash from «⋯», with its subtasks, and «Annulla» restores it', async () => {
    service.list.mockResolvedValue(answer([task('p', { plannedDate: TODAY }), task('s', { plannedDate: TODAY, parentId: 'p' })]));
    service.trash.mockResolvedValue({ taskCount: 2 });
    service.restore.mockResolvedValue(task('p'));
    renderAt(<TodayView />);
    // The subtask sits under its parent.
    const subtasks = await screen.findByRole('list', { name: 'Sottocompiti di Compito p' });
    expect(within(subtasks).getByRole('checkbox', { name: /Compito s/ })).toBeInTheDocument();
    // What the server lists once they are gone.
    service.list.mockResolvedValue(answer([]));
    fireEvent.click(screen.getByRole('button', { name: 'Azioni: Compito p' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sposta nel cestino' }));
    await waitFor(() => expect(toasts[toasts.length - 1]?.message).toBe('Compito e 1 sottocompito spostati nel cestino'));
    expect(screen.queryByRole('checkbox', { name: /Compito s/ })).toBeNull();
    await act(async () => toasts[toasts.length - 1]!.onUndo());
    expect(service.restore).toHaveBeenCalledWith('p');
  });
});

describe('«Oggi» in groups', () => {
  it("leaves Learn's review out: it is not a deadline, and nothing of Gymnasium's is read (LC83)", async () => {
    service.list.mockResolvedValue(answer([]));
    renderAt(<TodayView />);
    await screen.findByText('Nessun compito per oggi');
    expect(screen.queryByRole('link', { name: /Learn/ })).toBeNull();
    expect(study.session).not.toHaveBeenCalled();
  });

  it('folds a group by its heading; its «⋯» adds nothing, the field at the top does', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY })]));
    renderAt(<TodayView />);
    await screen.findByRole('button', { name: /^Oggi · mar 20\s*,\s*1 compito$/ });
    // The first answer sets the server's day, which reads again: click once the view is still.
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull());
    const toggle = screen.getByRole('button', { name: /^Oggi · mar 20\s*,\s*1 compito$/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: /Azioni del gruppo/ })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('checkbox', { name: /Compito a/ })).toBeNull();
    // Folded for the session.
    expect(plannerStore.getState().folded['today:today']).toBe(true);
  });

  it('draws no empty «Oggi» when only late tasks are listed', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: '2026-10-19' })]));
    renderAt(<TodayView />);
    await screen.findByRole('region', { name: /^In ritardo/ });
    expect(screen.queryByRole('region', { name: /^Oggi/ })).toBeNull();
  });

  it('groups by dossier with the toggle over the rows, the inbox last, and remembers the choice (LC91)', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY }), task('b', { plannedDate: TODAY, dossierId: 'd1' })]));
    renderAt(<TodayView />);
    await screen.findByRole('button', { name: 'Compito a' });
    // A choice in the page, not a menu (LC110: `SegmentedTabs size="sm"`, a radiogroup): the one in use checked.
    const toggle = screen.getByRole('radiogroup', { name: 'Raggruppa' });
    expect(within(toggle).getByRole('radio', { name: 'Per data' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(toggle).getByRole('radio', { name: 'Per pratica' }));
    expect(within(toggle).getByRole('radio', { name: 'Per pratica' })).toHaveAttribute('aria-checked', 'true');
    expect(within(toggle).getByRole('radio', { name: 'Per data' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Ricorso Rossi, 1 compito', "Lista d'ingresso, 1 compito"]);
    expect(localStorage.getItem('visualex-opus-today-grouping')).toBe('dossier');
    act(() => plannerStore.getState().setGrouping('date'));
    localStorage.removeItem('visualex-opus-today-grouping');
  });

  it('does not draw a label or the dossier that the row would cut under two letters (1024 px, LC91)', async () => {
    // jsdom lays nothing out: the label's text is given a width of one letter, the dossier's its own.
    const width = (el: Element, natural: boolean) => (el.classList.contains('truncate') ? (el.textContent === 'Udienza' ? (natural ? 60 : 8) : 80) : 0);
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return width(this, false); });
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) { return width(this, true); });
    service.list.mockResolvedValue(answer([task('a', { plannedDate: TODAY, labels: ['udienza'], dossierId: 'd1' })]));
    renderAt(<TodayView />);
    await screen.findByRole('button', { name: 'Compito a' });
    expect(screen.getByText('Udienza').closest('[data-squeezable]')).toHaveStyle({ display: 'none' });
    expect(screen.getByRole('link', { name: /Ricorso Rossi/ })).not.toHaveStyle({ display: 'none' });
    client.mockRestore();
    scroll.mockRestore();
  });

  it("writes a row on two levels: the description in one line, the day in words, the subtasks' count that opens them", async () => {
    service.list.mockResolvedValue(answer([
      task('p', { description: 'Sentire il cliente', plannedDate: '2026-10-23', dossierId: 'd1' }),
      task('s', { parentId: 'p', dossierId: 'd1' }),
    ]));
    renderAt(<InboxView />);
    expect(await screen.findByText('Sentire il cliente')).toBeInTheDocument();
    // The days' groups' form, «ven 23», not «venerdì» (LC91).
    expect(screen.getByText('ven 23')).toBeInTheDocument();
    // In a list the subtasks wait behind the counter.
    const counter = screen.getByRole('button', { name: '1 sottocompito' });
    expect(counter).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('checkbox', { name: /Compito s/ })).toBeNull();
    fireEvent.click(counter);
    expect(screen.getByRole('checkbox', { name: /Compito s/ })).toBeInTheDocument();
  });
});

describe('the subtasks of a dated list', () => {
  // `view=today` carries the tasks whose own day is today or before: a subtask with no day of its own is not in it, but in
  // the list of its task's dossier (or of the inbox), which is where the sheet reads it from.
  const byView = (views: Record<string, Task[]>) => service.list.mockImplementation(async (view: string, dossierId?: string) => answer(views[dossierId ? `${view}:${dossierId}` : view] ?? []));

  it('«Oggi» draws the undated subtasks under their task, open, with their count on the row', async () => {
    const parent = task('p', { plannedDate: TODAY, dossierId: 'd1' });
    byView({
      today: [parent],
      'dossier:d1': [parent, task('s1', { parentId: 'p', dossierId: 'd1', position: 0 }), task('s2', { parentId: 'p', dossierId: 'd1', position: 1 })],
    });
    renderAt(<TodayView />);
    const subtasks = await screen.findByRole('list', { name: 'Sottocompiti di Compito p' });
    expect(within(subtasks).getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
      expect.stringContaining('Compito s1'),
      expect.stringContaining('Compito s2'),
    ]);
    // The sign on the row says there are two, and folds them.
    const counter = screen.getByRole('button', { name: '2 sottocompiti' });
    expect(counter).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(counter);
    expect(counter).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list', { name: 'Sottocompiti di Compito p' })).toBeNull();
    fireEvent.click(counter);
    expect(screen.getByRole('list', { name: 'Sottocompiti di Compito p' })).toBeInTheDocument();
    // They are read from the task's own list, and a subtask is not a task of the view: the bar's count is the view's.
    expect(service.list).toHaveBeenCalledWith('dossier', 'd1');
    expect(plannerStore.getState().todayCount).toEqual({ work: 1, learn: 0, forum: 0 });
  });

  it('reads the inbox for a task of no dossier, once for every list of the page', async () => {
    const parent = task('p', { plannedDate: '2026-10-18' });
    const late = task('q', { plannedDate: TODAY });
    byView({ today: [parent, late], inbox: [parent, late, task('s', { parentId: 'q' })] });
    renderAt(<TodayView />);
    // A late task and today's are two lists: the one that holds a subtask shows it, the other shows no counter.
    expect(await screen.findByRole('list', { name: 'Sottocompiti di Compito q' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Sottocompiti di Compito p' })).toBeNull();
    expect(service.list.mock.calls.filter(([view]) => view === 'inbox')).toHaveLength(1);
  });

  it('does not list twice a subtask the view already carries', async () => {
    const parent = task('p', { plannedDate: TODAY });
    const dated = task('s', { parentId: 'p', plannedDate: TODAY });
    byView({ today: [parent, dated], inbox: [parent, dated, task('u', { parentId: 'p' })] });
    renderAt(<TodayView />);
    const subtasks = await screen.findByRole('list', { name: 'Sottocompiti di Compito p' });
    await waitFor(() => expect(within(subtasks).getAllByRole('checkbox')).toHaveLength(2));
    expect(screen.getByRole('button', { name: '2 sottocompiti' })).toBeInTheDocument();
  });

  it('lists once a subtask with a day of its own, in its list and not under its parent (the review of #150)', async () => {
    const parent = task('p', { plannedDate: TODAY });
    const late = task('s', { parentId: 'p', plannedDate: '2026-10-01' });
    byView({ today: [parent, late], inbox: [parent, late, task('u', { parentId: 'p' })] });
    renderAt(<TodayView />);
    await screen.findByRole('list', { name: 'Sottocompiti di Compito p' });
    await waitFor(() => expect(screen.getAllByRole('checkbox', { name: /Compito u/ })).toHaveLength(1));
    expect(screen.getAllByRole('checkbox', { name: /Compito s/ })).toHaveLength(1);
  });

  it('«Prossimi giorni» draws them under the task of its day too', async () => {
    const parent = task('p', { plannedDate: '2026-10-22' });
    byView({ upcoming: [parent], inbox: [parent, task('s', { parentId: 'p' })] });
    renderAt(<UpcomingView />);
    expect(await screen.findByRole('list', { name: 'Sottocompiti di Compito p' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 sottocompito' })).toBeInTheDocument();
  });

  it('ticks a subtask it read, hides it while the tick travels, and keeps the others', async () => {
    const parent = task('p', { plannedDate: TODAY });
    byView({ today: [parent], inbox: [parent, task('s1', { parentId: 'p' }), task('s2', { parentId: 'p' })] });
    let finish!: (value: unknown) => void;
    service.complete.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderAt(<TodayView />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Compito s1/ }));
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /Compito s1/ })).toBeNull());
    expect(screen.getByRole('checkbox', { name: /Compito s2/ })).toBeInTheDocument();
    await act(async () => finish({ task: task('s1', { parentId: 'p', completedAt: '2026-10-20T10:00:00.000Z' }), recurred: null }));
    expect(service.complete).toHaveBeenCalledWith('s1', undefined);
  });

  it('leaves the list as the view gave it when the subtasks cannot be read, and says nothing wrong', async () => {
    const parent = task('p', { plannedDate: TODAY });
    service.list.mockImplementation(async (view: string) => {
      if (view === 'today') return answer([parent]);
      throw { status: 500 };
    });
    renderAt(<TodayView />);
    expect(await screen.findByRole('checkbox', { name: /Compito p/ })).toBeInTheDocument();
    await waitFor(() => expect(service.list).toHaveBeenCalledWith('inbox', undefined));
    expect(screen.queryByRole('button', { name: /sottocompit/ })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the other views', () => {
  it('«Prossimi giorni» draws a block for each of the seven days, an empty one too, each named one way (LC83)', async () => {
    service.list.mockResolvedValue(answer([task('a', { plannedDate: '2026-10-22', dossierId: 'd1' }), task('b', { dueDate: TODAY })]));
    renderAt(<UpcomingView />);
    await screen.findByRole('list', { name: 'Oggi · martedì 20 ottobre' });
    // The server's seven days, from today to Monday 26: no day gone by.
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Oggi · mar 20, 1 compito',
      'Domani · mer 21, 0 compiti',
      'Gio 22, 1 compito',
      'Ven 23, 0 compiti',
      'Sab 24, 0 compiti',
      'Dom 25, 0 compiti',
      'Lun 26, 0 compiti',
    ]);
    expect(screen.getByText('Termine finale: scade oggi')).toBeInTheDocument();
    // The dossier at the row's right end.
    expect(within(screen.getByRole('list', { name: 'Giovedì 22 ottobre' })).getByRole('link', { name: /Ricorso Rossi/ })).toBeInTheDocument();
    // One way to add: the field at the top.
    expect(screen.getAllByLabelText('Nuovo compito')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Aggiungi compito' })).toBeNull();
    // The block names the day: the row does not repeat it.
    expect(within(screen.getByRole('list', { name: 'Giovedì 22 ottobre' })).queryByText(/giovedì/)).toBeNull();
  });

  it('says an empty «Prossimi giorni» on one line, not seven groups at 0 (LC91)', async () => {
    service.list.mockResolvedValue(answer([]));
    renderAt(<UpcomingView />);
    expect(await screen.findByText('Nessun compito nei prossimi giorni')).toBeInTheDocument();
    expect(screen.queryAllByRole('heading', { level: 3 })).toEqual([]);
  });

  it("draws the strip from today, each day on one line with its count, and scrolls to the day chosen (LC83)", async () => {
    service.list.mockResolvedValue(answer([task('m', { plannedDate: '2026-10-26' }), task('n', { plannedDate: '2026-10-26' })]));
    renderAt(<UpcomingView />);
    const strip = await screen.findByRole('list', { name: 'Giorni da martedì 20 ottobre a lunedì 26 ottobre' });
    const days = within(strip).getAllByRole('button');
    expect(days.map((day) => day.textContent)).toEqual(['mar 200', 'mer 210', 'gio 220', 'ven 230', 'sab 240', 'dom 250', 'lun 262']);
    expect(days[0]).toHaveAttribute('aria-current', 'date');
    expect(days[0]).toHaveAttribute('aria-pressed', 'true');
    // The count in place of the dot, and in the day's name.
    fireEvent.click(within(strip).getByRole('button', { name: 'lunedì 26 ottobre, 2 compiti' }));
    expect(days[6]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Settimana/ })).toBeNull();
  });

  it("the inbox gives its count to its tab", async () => {
    service.list.mockResolvedValue(answer([task('a'), task('b'), task('c', { parentId: 'a' })]));
    const { unmount } = renderAt(<InboxView />);
    await waitFor(() => expect(plannerStore.getState().inboxCount).toBe(2));
    unmount();
    expect(plannerStore.getState().inboxCount).toBeNull();
  });

  it("the inbox adds a task with no date and no dossier", async () => {
    service.list.mockResolvedValue(answer([]));
    service.create.mockResolvedValue(task('n'));
    renderAt(<InboxView />);
    expect(await screen.findByText("La lista d'ingresso è vuota")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nuovo compito'), { target: { value: '  Chiamare il cliente ' } });
    expect(screen.getByText("Senza data · nella lista d'ingresso")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi il compito' }));
    await waitFor(() => expect(service.create).toHaveBeenCalled());
    expect(service.create.mock.calls[0][0]).toMatchObject({ title: 'Chiamare il cliente', plannedDate: null, dueDate: null, dossierId: null, origin: 'lavoro' });
    await waitFor(() => expect(screen.getByLabelText('Nuovo compito')).toHaveValue(''));
  });

  it('the trash restores a task', async () => {
    service.list.mockResolvedValue(answer([task('t', { deletedAt: '2026-10-19T09:00:00.000Z' })]));
    service.restore.mockResolvedValue(task('t'));
    renderAt(<TaskTrashView />);
    fireEvent.click(await screen.findByRole('button', { name: /^Ripristina\s*:\s*Compito t$/ }));
    await waitFor(() => expect(service.restore).toHaveBeenCalledWith('t'));
    expect(plannerStore.getState().notice?.message).toBe('Compito ripristinato');
  });
});
