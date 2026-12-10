import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { members, memberLuca, organisation } from '../__fixtures__';
import { organisationUnclaimed, studioRefusals, studioRoutes, studioWriteRoutes } from '../__fixtures__/studio';
import { STALE_TEXT } from '../WorkRegisterRead';
import { WorkStudioPanel } from './WorkStudioPanel';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());
const show = (routes = studioWriteRoutes) => {
  api = fakeWorkApi(routes);
  render(<WorkStudioPanel />);
};

describe('Studio e persone', () => {
  it('shows the firm, its people and its groups', async () => {
    show();
    expect(await screen.findByDisplayValue('Studio Esempio')).toBeInTheDocument();
    expect(screen.getAllByText('Carlo Neri').length).toBeGreaterThan(0);
    expect(screen.getByText('Sei tu')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Contenzioso')).toBeInTheDocument();
    expect(screen.queryByText('Quale di queste persone sei tu?')).not.toBeInTheDocument();
  });

  it('renames the firm with its version', async () => {
    show();
    const field = await screen.findByLabelText('Nome');
    await userEvent.clear(field);
    await userEvent.type(field, 'Studio Nuovo');
    await userEvent.click(screen.getByRole('button', { name: 'Salva il nome' }));
    await waitFor(() => expect(api!.sent.find((c) => c.method === 'patch' && c.url === '/work/org')).toBeTruthy());
    expect(JSON.parse(api!.sent.find((c) => c.url === '/work/org' && c.method === 'patch')!.data)).toEqual({ name: 'Studio Nuovo', version: organisation.version });
  });

  it('says why «Salva il nome» is off until the name changes (V23)', async () => {
    show();
    const save = await screen.findByRole('button', { name: 'Salva il nome' });
    expect(save).toBeDisabled();
    expect(screen.getByText('Cambia il nome per poterlo salvare.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nome'), ' bis');
    expect(save).toBeEnabled();
    expect(screen.queryByText('Cambia il nome per poterlo salvare.')).not.toBeInTheDocument();
  });

  it('adds a person and refuses an empty name without a request', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova persona' }));
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    expect(screen.getByText('Scrivi il nome.')).toBeInTheDocument();
    expect(api!.work().filter((r) => r.startsWith('POST'))).toEqual([]);
    await userEvent.type(screen.getByLabelText('Nome e cognome'), 'Nuova Persona');
    await userEvent.type(screen.getByLabelText(/Tariffa oraria/), '120,50');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(api!.work()).toContain('POST /work/members'));
    const body = JSON.parse(api!.sent.find((c) => c.method === 'post')!.data);
    expect(body).toMatchObject({ name: 'Nuova Persona', role: 'collaborator', hourlyRateCents: 12050 });
  });

  it('explains a member in use and offers to mark them as left', async () => {
    show({ ...studioWriteRoutes, 'DELETE /work/members/0b6c4f1e-0000-4000-8000-000000000003': studioRefusals.memberInUse });
    await userEvent.click(await screen.findByRole('button', { name: 'Togli Luca Bianchi' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Togli' }));
    expect(await screen.findByText(/indicarlo come uscito/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Segna Luca Bianchi come uscita' }));
    await waitFor(() => expect(api!.work()).toContain('PATCH /work/members/0b6c4f1e-0000-4000-8000-000000000003'));
    expect(JSON.parse(api!.sent.find((c) => c.method === 'patch')!.data)).toEqual({ state: 'left', version: 1 });
  });

  it('shows the refusal next to «Segna come uscita», not only at the bottom (W23)', async () => {
    show({ ...studioWriteRoutes, 'DELETE /work/members/0b6c4f1e-0000-4000-8000-000000000003': studioRefusals.memberInUse });
    await userEvent.click(await screen.findByRole('button', { name: 'Togli Luca Bianchi' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Togli' }));
    const exit = await screen.findByRole('button', { name: 'Segna Luca Bianchi come uscita' });
    const row = exit.closest('li')!;
    expect(within(row).getByText(/indicarlo come uscito/)).toBeInTheDocument();
    expect(screen.getAllByText(/indicarlo come uscito/)).toHaveLength(1);
  });

  it('keeps the form and what was typed when the person changed meanwhile (W07)', async () => {
    show({ ...studioWriteRoutes, 'PATCH /work/members/0b6c4f1e-0000-4000-8000-000000000003': studioRefusals.stale });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Luca Bianchi' }));
    const field = screen.getByLabelText('Nome e cognome');
    await userEvent.clear(field);
    await userEvent.type(field, 'Luca Bianchi Rossetti');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(STALE_TEXT)).toBeInTheDocument();
    expect(screen.getByLabelText('Nome e cognome')).toHaveValue('Luca Bianchi Rossetti');
  });

  it('sends only my changes on the second save, so the other person\'s email stays (W07)', async () => {
    const lucaId = '0b6c4f1e-0000-4000-8000-000000000003';
    let refused = false;
    show({
      ...studioWriteRoutes,
      'GET /work/members': () => ({ data: { members: refused ? members.map((m) => (m.id === lucaId ? { ...m, email: 'nuova@esempio.invalid', version: 3 } : m)) : members } }),
      [`PATCH /work/members/${lucaId}`]: () => {
        if (!refused) { refused = true; return studioRefusals.stale; }
        return { data: { ...memberLuca, version: 4 } };
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Luca Bianchi' }));
    const field = screen.getByLabelText('Nome e cognome');
    await userEvent.clear(field);
    await userEvent.type(field, 'Luca Bianchi Rossetti');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(STALE_TEXT)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api!.sent.filter((c) => c.method === 'patch')).toHaveLength(2));
    expect(JSON.parse(api!.sent.filter((c) => c.method === 'patch')[1].data)).toEqual({ name: 'Luca Bianchi Rossetti', version: 3 });
  });

  it('shows the new value before overwriting a field someone else changed too (W07)', async () => {
    const lucaId = '0b6c4f1e-0000-4000-8000-000000000003';
    let refused = false;
    show({
      ...studioWriteRoutes,
      'GET /work/members': () => ({ data: { members: refused ? members.map((m) => (m.id === lucaId ? { ...m, name: 'L. Bianchi', version: 3 } : m)) : members } }),
      [`PATCH /work/members/${lucaId}`]: () => {
        if (!refused) { refused = true; return studioRefusals.stale; }
        return { data: { ...memberLuca, version: 4 } };
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Luca Bianchi' }));
    const field = screen.getByLabelText('Nome e cognome');
    await userEvent.clear(field);
    await userEvent.type(field, 'Luca Bianchi Rossetti');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await screen.findByText(STALE_TEXT);
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(/il nome è diventato «L\. Bianchi»/)).toBeInTheDocument();
    expect(api!.sent.filter((c) => c.method === 'patch')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api!.sent.filter((c) => c.method === 'patch')).toHaveLength(2));
    expect(JSON.parse(api!.sent.filter((c) => c.method === 'patch')[1].data)).toEqual({ name: 'Luca Bianchi Rossetti', version: 3 });
  });

  it('saves a name over an old incomplete email, and refuses a changed one that is incomplete', async () => {
    const path = `/work/members/${memberLuca.id}`;
    const old = { ...memberLuca, email: 'senza-chiocciola' };
    show({ ...studioWriteRoutes, 'GET /work/members': { data: { members: members.map((m) => (m.id === old.id ? old : m)) } } });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica Luca Bianchi' }));
    await userEvent.type(screen.getByLabelText('Nome e cognome'), ' Rossetti');
    const email = screen.getByLabelText(/^Email/);
    await userEvent.type(email, 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(screen.getByText('L’indirizzo non sembra completo.')).toBeInTheDocument();
    expect(api!.sent.some((c) => c.method === 'patch')).toBe(false);
    await userEvent.type(email, '{Backspace}');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api!.work()).toContain(`PATCH ${path}`));
    expect(JSON.parse(api!.sent.find((c) => c.method === 'patch')!.data)).toEqual({ name: 'Luca Bianchi Rossetti', version: memberLuca.version });
  });

  it('refuses a new person with an incomplete email', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova persona' }));
    await userEvent.type(screen.getByLabelText('Nome e cognome'), 'Nuova Persona');
    await userEvent.type(screen.getByLabelText(/^Email/), 'senza-chiocciola');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    expect(screen.getByText('L’indirizzo non sembra completo.')).toBeInTheDocument();
    expect(api!.sent.some((c) => c.method === 'post')).toBe(false);
  });

  it('gives no «Togli» to the person who holds the account', async () => {
    show();
    await screen.findByText('Sei tu');
    expect(screen.queryByRole('button', { name: 'Togli Anna Rossi' })).not.toBeInTheDocument();
  });

  it('asks which person you are while the self member is unclaimed', async () => {
    show({ ...studioWriteRoutes, 'GET /work/org': { data: organisationUnclaimed } });
    await userEvent.click(await screen.findByRole('button', { name: 'Sono Carlo Neri' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Sì, sono io' }));
    await waitFor(() => expect(api!.work()).toContain('POST /work/members/0b6c4f1e-0000-4000-8000-000000000002/claim'));
  });

  it('saves the groups as a whole and explains a group in use', async () => {
    show({ ...studioWriteRoutes, 'PUT /work/groups': studioRefusals.groupInUse });
    await userEvent.click(await screen.findByRole('button', { name: 'Togli il gruppo Contenzioso' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva i gruppi' }));
    expect(await screen.findByText(/cambiarne la visibilità prima di eliminarlo/)).toBeInTheDocument();
    expect(JSON.parse(api!.sent.find((c) => c.method === 'put')!.data)).toEqual({ groups: [] });
  });

  it('says plainly that the members are not ready (409 members_pending)', async () => {
    show({ ...studioRoutes, 'GET /work/org': studioRefusals.membersPending, 'GET /work/members': studioRefusals.membersPending, 'GET /work/groups': studioRefusals.membersPending });
    expect(await screen.findByText(/non sono ancora pronti/)).toBeInTheDocument();
  });

  it('does not call another 409 «not ready»: it offers «Riprova»', async () => {
    show({ ...studioRoutes, 'GET /work/org': studioRefusals.stale });
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
    expect(screen.queryByText(/non sono ancora pronti/)).not.toBeInTheDocument();
  });

  it('reads euros as the rest of Work does («1.250,50»)', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova persona' }));
    await userEvent.type(screen.getByLabelText('Nome e cognome'), 'Nuova Persona');
    await userEvent.type(screen.getByLabelText(/Tariffa oraria/), '1.250,50');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(api!.work()).toContain('POST /work/members'));
    expect(JSON.parse(api!.sent.find((c) => c.method === 'post')!.data)).toMatchObject({ hourlyRateCents: 125050 });
  });

  it('offers «Riprova» when the read fails', async () => {
    show({});
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });
});
