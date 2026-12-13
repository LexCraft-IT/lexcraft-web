import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/taskService', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../services/taskService')>()), taskService: { create: vi.fn(), list: vi.fn(), update: vi.fn() } }));

import { TaskDialog } from './TaskDialog';
import { plannerStore } from './plannerStore';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi, type FakeWorkRoutes } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { impegnoHearing } from '../work/__fixtures__/impegni';

let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => plannerStore.setState({ notice: null }));
afterEach(() => {
  api?.restore();
  resetWork();
});

const routes: FakeWorkRoutes = {
  'GET /work/practices': { data: { practices: [fx.practiceActive] } },
  'GET /work/proceedings': { data: { proceedings: [fx.proceedingCivil] } },
  'GET /work/events': { data: { events: fx.eventList } },
  'GET /work/rules': { data: { rules: fx.rules } },
  'POST /work/impegni': { status: 201, data: impegnoHearing },
  'GET /work/members': { data: { members: fx.members } },
};
const open = (startKind: 'task' | 'hearing' = 'task') => {
  api = fakeWorkApi(routes);
  render(<MemoryRouter><TaskDialog defaults={{}} section="work" startKind={startKind} onClose={vi.fn()} /></MemoryRouter>);
};

describe('the one window for a new impegno', () => {
  it('is the task window where Work is not: no choice of kind', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Nuovo compito' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Udienza' })).toBeNull();
  });

  it('with Work offers a task, a hearing, a term and a check', () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    expect(within(dialog).getByRole('radio', { name: 'Compito' })).toBeChecked();
    for (const name of ['Udienza', 'Termine', 'Verifica']) expect(within(dialog).getByRole('radio', { name })).not.toBeChecked();
  });

  it('makes a hearing through the one door, with its proceeding, its date and who answers', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    await user.click(within(dialog).getByRole('radio', { name: 'Udienza' }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Pratica' }));
    await user.click(await screen.findByRole('option', { name: /Società Alfa Esempio/ }));
    const form = await within(dialog).findByRole('form', { name: /Nuovo impegno: udienza/ });
    expect(dialog).not.toHaveTextContent('P-001');
    // A hearing does not repeat: no such field.
    expect(within(form).queryByLabelText('Si ripete')).toBeNull();
    await user.type(within(form).getByLabelText(/Titolo/), 'Udienza di prova');
    await user.type(within(form).getByLabelText(/Giorno/), '2027-04-02');
    await user.selectOptions(within(form).getByLabelText('Responsabile'), await within(form).findByRole('option', { name: /Anna/ }));
    await user.click(within(form).getByRole('button', { name: /Aggiungi/ }));
    await waitFor(() => expect(api.work()).toContain('POST /work/impegni'));
    const sent = api.sent.find((c) => c.method === 'post' && c.url === '/work/impegni');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ kind: 'hearing', proceeding: 'P-001-A', title: 'Udienza di prova', event: { date: '2027-04-02' }, responsibleMemberId: fx.memberAnna.id });
    await waitFor(() => expect(plannerStore.getState().notice?.message).toBe('Udienza aggiunta'));
  });

  it('offers «Si ripete» to a check alone', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi(routes);
    render(<MemoryRouter><TaskDialog defaults={{}} section="work" startKind="check" onClose={vi.fn()} /></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    expect(within(dialog).getByRole('radio', { name: 'Verifica' })).toBeChecked();
    expect(await within(dialog).findByLabelText('Si ripete')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Termine' }));
    expect(within(dialog).queryByLabelText('Si ripete')).toBeNull();
    expect(within(dialog).getByLabelText('Termine perentorio')).toBeInTheDocument();
  });

  it('can open on a hearing, with the title already typed in', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi(routes);
    render(<MemoryRouter><TaskDialog defaults={{ title: 'Memoria difensiva' }} section="work" startKind="event" onClose={vi.fn()} /></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    expect(within(dialog).getByRole('radio', { name: 'Udienza' })).toBeChecked();
    expect(await within(dialog).findByLabelText(/Titolo/)).toHaveValue('Memoria difensiva');
    void user;
  });

  it('reads the title: its first word picks the kind, a day and p1 fill the fields, a kind chosen by hand wins', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    // The window gives the title the focus 50 ms after it opens (`useDialogFocus`): typing before that, a kind read from the
    // first word moves the form and the late focus goes to «Chiudi» — which is a race of the test, not of a hand.
    await waitFor(() => expect(within(dialog).getByLabelText(/Titolo/)).toHaveFocus());
    await user.type(within(dialog).getByLabelText(/Titolo/), 'termine memoria p1');
    expect(within(dialog).getByRole('radio', { name: 'Termine' })).toBeChecked();
    expect(await within(dialog).findByText(/Letto dal titolo: termine · priorità urgente/)).toBeInTheDocument();
    // The title kept in the other kind's form, and a segment chosen by hand wins over the first word.
    await user.click(within(dialog).getByRole('radio', { name: 'Compito' }));
    expect(within(dialog).getByRole('radio', { name: 'Compito' })).toBeChecked();
    expect(within(dialog).getByLabelText(/Titolo/)).toHaveValue('termine memoria p1');
  });

  it('has the same buttons in the same order for every kind, and no inbox in the practice field', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    const order = () => within(dialog).getAllByRole('button').map((b) => b.textContent).filter((t) => t === 'Annulla' || t === 'Aggiungi');
    expect(order()).toEqual(['Annulla', 'Aggiungi']);
    expect(within(dialog).getByRole('option', { name: 'Nessuna pratica' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Udienza' }));
    expect(order()).toEqual(['Annulla', 'Aggiungi']);
    expect(within(dialog).getByRole('combobox', { name: 'Area' })).toBeInTheDocument();
  });

  it('says what is missing before sending', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open('hearing');
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    await user.click(await within(dialog).findByRole('button', { name: /Aggiungi/ }));
    expect(await within(dialog).findByText('Il titolo è obbligatorio.')).toBeInTheDocument();
    expect(api.work()).not.toContain('POST /work/impegni');
  });
  it('keeps the practice and the proceeding chosen when the kind changes, and when it goes through «Compito» and back', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open('hearing');
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    await user.click(await within(dialog).findByRole('combobox', { name: 'Pratica' }));
    await user.click(await screen.findByRole('option', { name: /Società Alfa Esempio/ }));
    // The practice's only proceeding is the one chosen.
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Procedimento' })).toHaveTextContent('Cognizione ordinaria'));
    await user.type(within(dialog).getByLabelText(/Titolo/), 'Memoria');

    await user.click(within(dialog).getByRole('radio', { name: 'Termine' }));
    expect(within(dialog).getByRole('form', { name: /Nuovo impegno: termine/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Pratica' })).toHaveTextContent('Società Alfa Esempio');
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Procedimento' })).toHaveTextContent('Cognizione ordinaria'));
    expect(within(dialog).getByLabelText(/Titolo/)).toHaveValue('Memoria');

    await user.click(within(dialog).getByRole('radio', { name: 'Compito' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Verifica' }));
    expect(within(dialog).getByRole('combobox', { name: 'Pratica' })).toHaveTextContent('Società Alfa Esempio');
    // And what is chosen is what is sent.
    await user.type(within(dialog).getByLabelText(/Giorno/), '2027-04-02');
    await user.click(within(dialog).getByRole('button', { name: /Aggiungi/ }));
    await waitFor(() => expect(api.work()).toContain('POST /work/impegni'));
    const sent = api.sent.find((c) => c.method === 'post' && c.url === '/work/impegni');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ kind: 'check', proceeding: 'P-001-A', title: 'Memoria' });
  });

  describe('the entrance of the form under the choice', () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    beforeEach(() => {
      animate.mockClear();
      (HTMLElement.prototype as unknown as { animate: unknown }).animate = animate;
    });
    afterEach(() => {
      delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
    });

    it('plays when the kind changes, the way the choice moved, and not on the first drawing', async () => {
      workStore.setState({ gate: { state: 'present', status: fx.status } });
      const user = userEvent.setup();
      open();
      const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
      expect(animate).not.toHaveBeenCalled();
      await user.click(within(dialog).getByRole('radio', { name: 'Udienza' }));
      expect(animate).toHaveBeenCalledTimes(1);
      const [frames] = animate.mock.calls[0] as unknown as [Array<{ transform: string }>];
      // A kind further right: the form starts on the right and comes in.
      expect(frames[0].transform).toBe('translateX(12px)');
      await user.click(within(dialog).getByRole('radio', { name: 'Compito' }));
      expect(animate).toHaveBeenCalledTimes(2);
      expect((animate.mock.calls[1] as unknown as [Array<{ transform: string }>])[0][0].transform).toBe('translateX(-12px)');
    });

    it('is the one box for every kind: the form of a hearing is not drawn again for a term', async () => {
      workStore.setState({ gate: { state: 'present', status: fx.status } });
      const user = userEvent.setup();
      open('hearing');
      const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
      const form = await within(dialog).findByRole('form', { name: /Nuovo impegno: udienza/ });
      await user.click(within(dialog).getByRole('radio', { name: 'Termine' }));
      expect(within(dialog).getByRole('form', { name: /Nuovo impegno: termine/ })).toBe(form);
    });

    it('is not played under reduced motion', async () => {
      workStore.setState({ gate: { state: 'present', status: fx.status } });
      const matchMedia = window.matchMedia;
      window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query.includes('reduce') })) as typeof window.matchMedia;
      try {
        const user = userEvent.setup();
        open();
        await user.click(within(screen.getByRole('dialog', { name: 'Nuovo impegno' })).getByRole('radio', { name: 'Udienza' }));
        expect(animate).not.toHaveBeenCalled();
      } finally {
        window.matchMedia = matchMedia;
      }
    });
  });
});
