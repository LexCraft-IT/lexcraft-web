import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { duplicatePair, rubricaRoutes, subjectPage2, subjectWithConflict } from '../__fixtures__/rubrica';
import { subjectBeta, subjectCard, subjectList } from '../__fixtures__';
import { resetWork } from '../workStore';
import { WorkRubricaView } from './WorkRubricaView';

let api: ReturnType<typeof fakeWorkApi> | null = null;
beforeEach(() => resetWork());
afterEach(() => api?.restore());
const renderView = () => render(<MemoryRouter><WorkRubricaView /></MemoryRouter>);
const body = (method: string, url: string) => JSON.parse(api!.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);

describe('Rubrica', () => {
  it('the client reads the duplicates', async () => {
    api = fakeWorkApi(rubricaRoutes);
    expect((await workService.subjectDuplicates())[0].by).toBe('same_name');
  });

  it('lists the subjects with their roles', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderView();
    expect(screen.getByRole('heading', { name: 'Rubrica' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Società Alfa Esempio S\.r\.l\./ })).toBeInTheDocument();
    expect(screen.getByText('2 soggetti')).toBeInTheDocument();
    expect(screen.getAllByText(/Cliente in|Controparte in/).length).toBe(2);
  });

  it('searches by name after a pause, and filters by role', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/subjects': (config) => ({ data: config.params?.q === 'beta' ? { items: [subjectList.items[1]], nextCursor: null } : subjectList }) });
    renderView();
    await screen.findByText('2 soggetti');
    await userEvent.type(screen.getByLabelText('Cerca per nome'), 'beta');
    expect(await screen.findByText('1 soggetto')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Ruolo'), 'client');
    await waitFor(() => expect(api!.sent.some((c) => c.url === '/work/subjects' && c.params?.role === 'client' && c.params?.q === 'beta')).toBe(true));
  });

  it('asks the next page with the cursor', async () => {
    api = fakeWorkApi({
      ...rubricaRoutes,
      'GET /work/subjects': (config) => ({ data: config.params?.cursor ? subjectPage2 : { ...subjectList, nextCursor: subjectBeta.id } }),
    });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: 'Mostra altri' }));
    expect(await screen.findByRole('button', { name: /Carla Verdi Esempio/ })).toBeInTheDocument();
    expect(api.sent.find((c) => c.params?.cursor)?.params.cursor).toBe(subjectBeta.id);
    expect(screen.queryByRole('button', { name: 'Mostra altri' })).not.toBeInTheDocument();
  });

  it('says «Riprova» on the button after a page failed (W37)', async () => {
    api = fakeWorkApi({
      ...rubricaRoutes,
      'GET /work/subjects': (config) => (config.params?.cursor ? { status: 500, data: {} } : { data: { ...subjectList, nextCursor: subjectBeta.id } }),
    });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: 'Mostra altri' }));
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostra altri' })).not.toBeInTheDocument();
  });

  it('says so when a card has no contact (V06)', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`GET /work/subjects/${subjectCard.id}`]: { data: { ...subjectCard, vatNumber: null, address: null, pec: null } } });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Nessun contatto indicato.')).toBeInTheDocument();
  });

  it('shows the contacts a card has and does not say «nessun contatto» (V06)', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('alfa@pec.esempio.invalid')).toBeInTheDocument();
    expect(within(dialog).queryByText('Nessun contatto indicato.')).not.toBeInTheDocument();
  });

  it('opens a card with its roles and the conflict warning', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`GET /work/subjects/${subjectCard.id}`]: { data: subjectWithConflict } });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Da controllare: compare anche dall'altra parte/)).toBeInTheDocument();
    expect(within(dialog).getByText('01234567890')).toBeInTheDocument();
    expect(within(dialog).getByText(/Cliente \(dalla nostra parte\)/)).toBeInTheDocument();
  });

  it('says in the server\'s words that a subject in use is not trashed', async () => {
    const detail = 'Il soggetto compare in una o più pratiche: toglierlo dalle pratiche prima di eliminarlo.';
    api = fakeWorkApi({ ...rubricaRoutes, [`DELETE /work/subjects/${subjectCard.id}`]: { status: 409, data: { detail, error: 'subject_in_use' } } });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Elimina' }));
    expect(await screen.findByText(detail)).toBeInTheDocument();
    expect(api.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 1 });
  });

  it('makes a subject and opens its card', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderView();
    await userEvent.click(screen.getByRole('button', { name: 'Nuovo soggetto' }));
    const form = within(await screen.findByRole('dialog'));
    await userEvent.click(form.getByRole('button', { name: 'Aggiungi alla rubrica' }));
    expect(await form.findByText('Scrivi il nome.')).toBeInTheDocument();
    fireEvent.change(form.getByLabelText('Nome'), { target: { value: 'Delta Esempio S.r.l.' } });
    await userEvent.selectOptions(form.getByLabelText('Tipo'), 'organisation');
    await userEvent.click(form.getByRole('button', { name: 'Aggiungi alla rubrica' }));
    await waitFor(() => expect(body('POST', '/work/subjects')).toEqual({ kind: 'organisation', name: 'Delta Esempio S.r.l.' }));
  });

  it('refuses a mistyped tax code, VAT number or email before sending (W11)', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderView();
    await userEvent.click(screen.getByRole('button', { name: 'Nuovo soggetto' }));
    const form = within(await screen.findByRole('dialog'));
    fireEvent.change(form.getByLabelText('Nome'), { target: { value: 'Delta Esempio' } });
    fireEvent.change(form.getByLabelText('Codice fiscale'), { target: { value: 'RSSMRA80A01' } });
    fireEvent.change(form.getByLabelText('Partita IVA'), { target: { value: '123' } });
    fireEvent.change(form.getByLabelText('Email'), { target: { value: 'senza-chiocciola' } });
    fireEvent.change(form.getByLabelText('PEC'), { target: { value: 'a@b' } });
    await userEvent.click(form.getByRole('button', { name: 'Aggiungi alla rubrica' }));
    expect(await form.findByText('Un codice fiscale ha 16 lettere e cifre, oppure 11 cifre.')).toBeInTheDocument();
    expect(form.getByText('Una partita IVA ha 11 cifre.')).toBeInTheDocument();
    expect(form.getAllByText('L’indirizzo non sembra completo.')).toHaveLength(2);
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
    fireEvent.change(form.getByLabelText('Codice fiscale'), { target: { value: 'rssmra80a01h501u' } });
    fireEvent.change(form.getByLabelText('Partita IVA'), { target: { value: '01234567890' } });
    fireEvent.change(form.getByLabelText('Email'), { target: { value: '' } });
    fireEvent.change(form.getByLabelText('PEC'), { target: { value: '' } });
    await userEvent.click(form.getByRole('button', { name: 'Aggiungi alla rubrica' }));
    await waitFor(() => expect(body('POST', '/work/subjects')).toMatchObject({ name: 'Delta Esempio', taxCode: 'rssmra80a01h501u', vatNumber: '01234567890' }));
  });

  it('changes only what changed, with the version', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`PATCH /work/subjects/${subjectCard.id}`]: { data: { ...subjectCard, phone: '0612345678', version: 2 } } });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    await userEvent.type(screen.getByLabelText('Telefono'), '0612345678');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', `/work/subjects/${subjectCard.id}`)).toEqual({ phone: '0612345678', version: 1 }));
  });

  it('saves a phone over an old incomplete email and PEC, and refuses a changed one that is incomplete', async () => {
    const path = `/work/subjects/${subjectCard.id}`;
    const old = { ...subjectCard, email: 'senza-chiocciola', pec: 'a@b' };
    api = fakeWorkApi({ ...rubricaRoutes, [`GET ${path}`]: { data: old }, [`PATCH ${path}`]: { data: { ...old, version: 2 } } });
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    await userEvent.type(screen.getByLabelText('Telefono'), '0612345678');
    for (const [label, value] of [['Email', 'senza-chiocciola'], ['PEC', 'a@b']]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: `${value}x` } });
      await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
      expect(screen.getByText('L’indirizzo non sembra completo.')).toBeInTheDocument();
      expect(api.sent.some((c) => c.method === 'patch')).toBe(false);
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', path)).toEqual({ phone: '0612345678', version: 1 }));
  });

  it('merges a duplicate: the one kept, both versions, and what was left aside', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderView();
    await userEvent.click(screen.getByRole('radio', { name: 'Doppioni' }));
    expect(await screen.findByText('Stesso nome')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Tieni «${duplicatePair.a.name}»`) }));
    const unisci = await within(await screen.findByRole('alertdialog')).findByRole('button', { name: 'Unisci' });
    await waitFor(() => expect(unisci).toBeEnabled());
    await userEvent.click(unisci);
    expect(await screen.findByText(/Uniti in/)).toBeInTheDocument();
    expect(body('POST', `/work/subjects/${subjectBeta.id}/merge`)).toEqual({ into: subjectCard.id, version: 1, intoVersion: 1 });
    expect(screen.getByText(/Partita IVA: 09876543210/)).toBeInTheDocument();
    expect(screen.getByText(/Parti spostate: 1/)).toBeInTheDocument();
  });

  it('shows what tells two duplicates apart, and what is lost, before merging (W06)', async () => {
    api = fakeWorkApi({
      ...rubricaRoutes,
      [`GET /work/subjects/${subjectBeta.id}`]: { data: { ...subjectBeta, vatNumber: '09876543210', phone: '0611111111', address: null } },
    });
    renderView();
    await userEvent.click(screen.getByRole('radio', { name: 'Doppioni' }));
    await screen.findByText('Stesso nome');
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Tieni «${duplicatePair.a.name}»`) }));
    const dialog = within(await screen.findByRole('alertdialog'));
    const vat = (await dialog.findByText('09876543210')).closest('tr')!;
    expect(within(vat).getByText('01234567890')).toBeInTheDocument();
    expect(within(vat).getByText('andrà perso')).toBeInTheDocument();
    expect(within(dialog.getByText('0611111111').closest('tr')!).getByText('passa a quello che tieni')).toBeInTheDocument();
    // Under `sm` the same cells stack (CSS only): labelled by `data-label`, no second copy of any value for a screen reader.
    expect(dialog.getByRole('table').className).toContain('max-sm:block');
    expect(within(vat).getAllByRole('cell').map((c) => c.getAttribute('data-label'))).toEqual(['Tieni', 'Cestino', 'Esito']);
    expect(dialog.getAllByText('09876543210')).toHaveLength(1);
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
    await userEvent.click(dialog.getByRole('button', { name: 'Annulla' }));
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
  });

  it('lists the trash: a row restores the subject with the version the list gave, no card is opened', async () => {
    api = fakeWorkApi({
      ...rubricaRoutes,
      'GET /work/subjects': (config) => ({ data: config.params?.trashed === 'true' ? { items: [{ ...subjectList.items[1], version: 4 }], nextCursor: null } : subjectList }),
      // The core reads live subjects only: a trashed one has no card.
      [`GET /work/subjects/${subjectBeta.id}`]: { status: 404, data: { detail: 'Soggetto non trovato.' } },
      [`POST /work/subjects/${subjectBeta.id}/restore`]: { data: subjectBeta },
    });
    renderView();
    await userEvent.click(screen.getByRole('radio', { name: 'Cestino' }));
    await userEvent.click(await screen.findByRole('button', { name: /Ripristina/ }));
    await waitFor(() => expect(body('POST', `/work/subjects/${subjectBeta.id}/restore`)).toEqual({ version: 4 }));
    expect(api.sent.some((c) => c.url === `/work/subjects/${subjectBeta.id}` && c.method === 'get')).toBe(false);
  });

  it('tells two duplicates with the same name apart, else says first and second', async () => {
    const twin = (id: string, taxCode: string | null) => ({ ...subjectList.items[0], id, name: 'Mario Rossi', taxCode, roles: [] });
    const pairs = (a: ReturnType<typeof twin>, b: ReturnType<typeof twin>) => ({ data: { pairs: [{ a, b, by: 'same_name' }] } });
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/subjects/duplicates': pairs(twin('a', 'RSSMRA80A01H501U'), twin('b', null)) });
    const first = renderView();
    await userEvent.click(screen.getByRole('radio', { name: 'Doppioni' }));
    expect(await screen.findByRole('button', { name: 'Tieni «Mario Rossi» (codice fiscale RSSMRA80A01H501U)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tieni «Mario Rossi»' })).toBeInTheDocument();
    first.unmount();
    api.restore();
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/subjects/duplicates': pairs(twin('a', null), twin('b', null)) });
    renderView();
    await userEvent.click(screen.getByRole('radio', { name: 'Doppioni' }));
    expect(await screen.findByRole('button', { name: 'Tieni il primo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tieni il secondo' })).toBeInTheDocument();
  });
});
