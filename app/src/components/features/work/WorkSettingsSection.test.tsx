import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkSettingsSection } from './WorkSettingsSection';
import { workChanged } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => api?.restore());

const draw = (routes: Parameters<typeof fakeWorkApi>[0], at = '/impostazioni') => {
  api = fakeWorkApi(routes);
  return render(<MemoryRouter initialEntries={[at]}><WorkSettingsSection /></MemoryRouter>);
};
const body = (method: string, url: string) => {
  const call = api.sent.filter((c) => (c.method ?? '').toUpperCase() === method && c.url === url).at(-1);
  return call ? JSON.parse(String(call.data)) : undefined;
};
// The dialog moves the focus to its first field 50 ms after it opens (`useDialogFocus`): a key typed before that lands
// in the field it leaves, and is lost. Wait for the focus before typing.
const focused = (label: string) => waitFor(() => expect(screen.getByLabelText(label)).toHaveFocus());
const stale = { status: 409, data: { error: 'version_conflict', detail: 'Modificata altrove.' } };

describe('the strip of parts', () => {
  it('brings the tab in use into view on a narrow strip (the strip scrolls, the tab is not left off screen)', async () => {
    draw({ 'GET /work/rules': { data: { rules: fx.rules } } }, '/impostazioni#work-excel');
    const tablist = screen.getByRole('tablist');
    const tab = screen.getByRole('tab', { selected: true });
    // jsdom lays nothing out: give the strip a width and the tab a place, then change the part.
    Object.defineProperty(tablist, 'clientWidth', { value: 300, configurable: true });
    Object.defineProperty(tab, 'offsetLeft', { value: 900, configurable: true });
    Object.defineProperty(tab, 'offsetWidth', { value: 100, configurable: true });
    await userEvent.click(screen.getByRole('tab', { name: 'Regole dei termini' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Excel' }));
    await waitFor(() => expect(tablist.scrollLeft).toBe(800));
  });
});

describe('rules', () => {
  const routes = { 'GET /work/rules': { data: { rules: fx.rules } } };

  it('lists each rule with its count, direction and validation, and marks the unvalidated in words', async () => {
    draw(routes);
    await screen.findByText('Memoria ex art. 183, sesto comma, n. 1: trenta giorni dall’udienza.');
    const items = screen.getAllByRole('listitem').filter((li) => li.querySelector('code'));
    expect(items[0]).toHaveTextContent('MEM183-1');
    expect(items[0]).toHaveTextContent('Convalidata da Anna Rossi');
    expect(items[0]).toHaveTextContent('30 giorni');
    expect(items[0]).toHaveTextContent('Sospensione feriale: sì');
    expect(within(items[0]).queryByText('Non convalidata')).toBeNull();
    expect(items[1]).toHaveTextContent('Non convalidata');
    expect(within(items[0]).queryByRole('button', { name: /Convalida/ })).toBeNull();
  });

  it('says so when there are none', async () => {
    draw({ 'GET /work/rules': { data: { rules: [] } } });
    expect(await screen.findByText(/Nessuna regola/)).toBeInTheDocument();
  });

  it('shows a failed read in an alert', async () => {
    draw({ 'GET /work/rules': { status: 500, data: { detail: 'Errore del server.' } } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Errore del server.');
  });

  it('says «Lettura in corso» while the rules are read, and a failed read has «Riprova»', async () => {
    draw({ 'GET /work/rules': { status: 500, data: { detail: 'Errore del server.' } } });
    expect(screen.getByText('Lettura in corso')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere le regole. Errore del server.');
    api.restore();
    api = fakeWorkApi(routes);
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Memoria ex art. 183, sesto comma, n. 1: trenta giorni dall’udienza.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')?.textContent ?? '').toBe('');
  });

  it('refuses a bad code at the field and creates a good one', async () => {
    draw({ ...routes, 'POST /work/rules': { status: 201, data: fx.ruleUnvalidated } });
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova regola' }));
    await focused('Codice');
    await waitFor(() => expect(screen.getByLabelText('Codice')).toHaveFocus());
    await userEvent.type(screen.getByLabelText('Descrizione'), 'Termine di prova');
    await userEvent.type(screen.getByLabelText('Codice'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Crea la regola' }));
    expect(screen.getByText(/Codice non valido/)).toBeInTheDocument();
    expect(api.work()).not.toContain('POST /work/rules');
    await userEvent.clear(screen.getByLabelText('Codice'));
    await userEvent.type(screen.getByLabelText('Codice'), 'prova-1');
    await userEvent.click(screen.getByRole('button', { name: 'Crea la regola' }));
    await waitFor(() => expect(body('POST', '/work/rules')).toMatchObject({ code: 'PROVA-1', description: 'Termine di prova', direction: 'forward', quantity: 30, unit: 'days' }));
    expect(await screen.findByText(/Regola creata/)).toBeInTheDocument();
  });

  it('refuses a backward rule in months, as the server does', async () => {
    draw(routes);
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova regola' }));
    await focused('Codice');
    await userEvent.selectOptions(screen.getByLabelText('Direzione'), 'backward');
    await userEvent.selectOptions(screen.getByLabelText('Unità'), 'months');
    await userEvent.type(screen.getByLabelText('Descrizione'), 'x');
    await userEvent.type(screen.getByLabelText('Codice'), 'AB');
    await userEvent.click(screen.getByRole('button', { name: 'Crea la regola' }));
    expect(screen.getByText('Un termine a ritroso si conta solo in giorni.')).toBeInTheDocument();
  });

  it('edits with the version read and sends only what changed', async () => {
    draw({ ...routes, 'PATCH /work/rules/MEM183-2': { data: fx.ruleUnvalidated } });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica la regola MEM183-2' }));
    await focused('Descrizione');
    await userEvent.clear(screen.getByLabelText('Quantità'));
    await userEvent.type(screen.getByLabelText('Quantità'), '25');
    // Under load the typing and the save are slow: wait for the typed value, then for the save as long as CI needs (the
    // default 1 s was the flake).
    await waitFor(() => expect(screen.getByLabelText('Quantità')).toHaveDisplayValue('25'), { timeout: 8000 });
    await userEvent.click(screen.getByRole('button', { name: 'Salva la regola' }));
    await waitFor(() => expect(body('PATCH', '/work/rules/MEM183-2')).toEqual({ quantity: 25, version: 1 }), { timeout: 8000 });
  }, 15000);

  it('on a stale version says so in the server words, reads again and keeps the form open', async () => {
    draw({ ...routes, 'PATCH /work/rules/MEM183-2': stale });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica la regola MEM183-2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva la regola' }));
    expect(await screen.findAllByText(/Modificata altrove\. Ho riletto/)).not.toHaveLength(0);
    expect(api.work().filter((r) => r === 'GET /work/rules')).toHaveLength(2);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('saves at the second try after a conflict, with what was typed alone and the version read last', async () => {
    let elsewhere = false;
    const now = () => ({ ...fx.ruleUnvalidated, ...(elsewhere ? { notes: 'scritta altrove', version: 2 } : {}) });
    draw({
      'GET /work/rules': () => ({ data: { rules: [now()] } }),
      'PATCH /work/rules/MEM183-2': () => {
        if (elsewhere) return { data: now() };
        elsewhere = true;
        return stale;
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica la regola MEM183-2' }));
    await focused('Descrizione');
    await userEvent.selectOptions(screen.getByLabelText('Direzione'), 'backward');
    await userEvent.click(screen.getByRole('button', { name: 'Salva la regola' }));
    expect(await screen.findAllByText(/Modificata altrove\. Ho riletto/)).not.toHaveLength(0);
    await waitFor(() => expect(api.work().filter((call) => call === 'GET /work/rules')).toHaveLength(2));
    await userEvent.click(screen.getByRole('button', { name: 'Salva la regola' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body('PATCH', '/work/rules/MEM183-2')).toEqual({ direction: 'backward', version: 2 });
  });

  it('never validates a rule that changed after it was read: back to the list, with the reason', async () => {
    draw({ ...routes, 'GET /work/members': { data: { members: fx.members } }, 'POST /work/rules/MEM183-2/validate': stale });
    await userEvent.click(await screen.findByRole('button', { name: 'Convalida la regola MEM183-2' }));
    await userEvent.click(screen.getByRole('button', { name: /Ho verificato/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText(/Modificata altrove\. Ho riletto/)).toBeInTheDocument();
  });

  it('says where a rule comes from: an imported one is not the catalogue\'s', async () => {
    draw({ 'GET /work/rules': { data: { rules: ['lexcraft', 'example', 'imported', 'firm'].map((origin) => ({ ...fx.ruleUnvalidated, code: `R-${origin}`, origin })) } } });
    for (const [origin, label] of [['lexcraft', 'Catalogo'], ['example', 'Esempio di studio'], ['imported', 'Importata'], ['firm', 'Dello studio']]) {
      expect(within((await screen.findByText(`R-${origin}`)).closest('li')!).getByText(label)).toBeInTheDocument();
    }
  });

  it('tries a rule: the date and the notes the server returns, nothing saved', async () => {
    draw({ ...routes, 'GET /work/rules/MEM183-2/preview': { data: fx.rulePreview } });
    await userEvent.click(await screen.findByRole('button', { name: 'Prova la regola MEM183-2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Calcola' }));
    expect(await screen.findByText('Indica il giorno di origine.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Giorno di origine'), '2027-03-18');
    await userEvent.click(screen.getByRole('button', { name: 'Calcola' }));
    expect(await screen.findByText('Data calcolata: 17/04/2027')).toBeInTheDocument();
    expect(screen.getByText('Regola non validata')).toBeInTheDocument();
    expect(api.sent.find((c) => c.url?.endsWith('/preview'))?.params).toMatchObject({ origin: '2027-03-18', suspension: 'not_stated' });
  });

  it('says why a preview is refused', async () => {
    draw({ ...routes, 'GET /work/rules/MEM183-2/preview': { data: fx.rulePreviewRefused } });
    await userEvent.click(await screen.findByRole('button', { name: 'Prova la regola MEM183-2' }));
    await userEvent.type(screen.getByLabelText('Giorno di origine'), '2027-03-18');
    await userEvent.click(screen.getByRole('button', { name: 'Calcola' }));
    expect(await screen.findByText('La data non esiste nel calendario.')).toBeInTheDocument();
  });

  it('validates as the lawyer himself, says what that attests, and names another member when chosen', async () => {
    draw({
      ...routes,
      'GET /work/members': { data: { members: fx.members } },
      'POST /work/rules/MEM183-2/validate': { data: { rule: { ...fx.ruleUnvalidated, validated: true }, practices: 1 } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Convalida la regola MEM183-2' }));
    expect(screen.getByText(/verificato questa regola sulla norma/)).toBeInTheDocument();
    const who = screen.getByLabelText('Chi ha verificato la regola');
    await waitFor(() => expect(who).toHaveValue(fx.memberAnna.id));
    await userEvent.selectOptions(who, fx.memberCarlo.id);
    await userEvent.click(screen.getByRole('button', { name: /Ho verificato/ }));
    await waitFor(() => expect(body('POST', '/work/rules/MEM183-2/validate')).toEqual({ version: 1, validatedByMemberId: fx.memberCarlo.id }));
    expect(await screen.findByText('Regola convalidata.')).toBeInTheDocument();
  });
});

describe('holidays', () => {
  const routes = { 'GET /work/holidays': () => ({ data: { holidays: structuredClone(fx.holidays) } }) };
  const at = '/impostazioni#work-festivita';

  it('opens on the sub-view named in the address and lists the days', async () => {
    draw(routes, at);
    expect(await screen.findByDisplayValue('Festa del patrono (esempio)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Festività e sospensione' })).toBeInTheDocument();
  });

  it('adds a day and saves the whole list with the versions read', async () => {
    draw({ ...routes, 'PUT /work/holidays': { data: { holidays: fx.holidays } } }, at);
    await screen.findByDisplayValue('Festa del patrono (esempio)');
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un giorno' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ogni giorno ha una data.');
    await userEvent.type(screen.getAllByLabelText('Data')[2], '2027-12-24');
    await userEvent.type(screen.getAllByLabelText('Etichetta')[2], 'Vigilia (esempio)');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PUT', '/work/holidays').items).toHaveLength(3));
    expect(body('PUT', '/work/holidays').items[0]).toMatchObject({ id: 'hol-0001', version: 1 });
    expect(body('PUT', '/work/holidays').items[2]).toEqual({ date: '2027-12-24', label: 'Vigilia (esempio)', court: '' });
  });

  it('keeps a day added elsewhere since the page was read, and leaves out one removed elsewhere', async () => {
    const other = { id: 'hol-9999', date: '2027-10-10', label: 'Aggiunto altrove', court: '', version: 1 };
    let elsewhere = false;
    draw({
      'GET /work/holidays': () => ({ data: { holidays: elsewhere ? [structuredClone(fx.holidays[0]), other] : structuredClone(fx.holidays) } }),
      'PUT /work/holidays': { data: { holidays: fx.holidays } },
    }, at);
    await screen.findByDisplayValue('Festa del patrono (esempio)');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un giorno' }));
    await userEvent.type(screen.getAllByLabelText('Data')[2], '2027-12-24');
    await userEvent.type(screen.getAllByLabelText('Etichetta')[2], 'Vigilia (esempio)');
    elsewhere = true;
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PUT', '/work/holidays')?.items.map((item: { label: string }) => item.label)).toEqual([fx.holidays[0].label, 'Vigilia (esempio)', 'Aggiunto altrove']));
    expect(body('PUT', '/work/holidays').items[2]).toMatchObject({ id: 'hol-9999', version: 1 });
  });

  it('removes a day and, on a stale version, reads again', async () => {
    draw({ ...routes, 'PUT /work/holidays': stale }, at);
    await screen.findByDisplayValue('Festa del patrono (esempio)');
    await userEvent.click(screen.getByRole('button', { name: 'Togli il giorno 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Modificata altrove. Ho riletto');
    expect(await screen.findByDisplayValue('Festa del patrono (esempio)')).toBeInTheDocument();
  });
});

describe('lists', () => {
  const routes = { 'GET /work/lists/courts': () => ({ data: { items: structuredClone(fx.lists.courts) } }), 'GET /work/lists/proceeding_types': { data: { items: fx.lists.proceeding_types } } };
  const at = '/impostazioni#work-liste';

  it('reorders, renames and saves with positions by order', async () => {
    draw({ ...routes, 'PUT /work/lists/courts': { data: { items: fx.lists.courts } } }, at);
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    await userEvent.click(screen.getByRole('button', { name: 'Sposta in basso la voce 1' }));
    await userEvent.clear(screen.getByLabelText('Voce 1'));
    await userEvent.type(screen.getByLabelText('Voce 1'), 'Tribunale di Altrove');
    await userEvent.click(screen.getByRole('button', { name: 'Salva l’elenco' }));
    await waitFor(() => expect(body('PUT', '/work/lists/courts').items.map((i: { value: string }) => i.value)).toEqual(['Tribunale di Altrove', 'Tribunale di Esempiopoli', 'Giudice di pace di Esempiopoli']));
    expect(body('PUT', '/work/lists/courts').items[0]).toMatchObject({ id: 'lst-c2', version: 1 });
  });

  it('keeps the area of a proceeding type and refuses a value twice', async () => {
    draw({ ...routes, 'PUT /work/lists/proceeding_types': { data: { items: fx.lists.proceeding_types } } }, '/impostazioni?elenco=proceeding_types#work-liste');
    await screen.findByDisplayValue('Mediazione');
    expect(screen.getAllByLabelText('Area')[2]).toHaveValue('out_of_court');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi una voce' }));
    await userEvent.type(screen.getByLabelText('Voce 4'), 'Mediazione');
    await userEvent.click(screen.getByRole('button', { name: 'Salva l’elenco' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Un valore è indicato due volte.');
    expect(api.work()).not.toContain('PUT /work/lists/proceeding_types');
  });

  it('changes list from the select and keeps it in the address', async () => {
    draw({ ...routes, 'GET /work/lists/rites': { data: { items: fx.lists.rites } } }, at);
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    await userEvent.selectOptions(screen.getByLabelText('Elenco'), 'rites');
    expect(await screen.findByDisplayValue('Semplificato')).toBeInTheDocument();
  });

  it('keeps unsaved rows when a write elsewhere makes the list be read again', async () => {
    draw({ ...routes }, at);
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    await userEvent.type(screen.getByLabelText('Voce 1'), ' bis');
    const reads = () => api.work().filter((r) => r === 'GET /work/lists/courts').length;
    act(() => workChanged());
    await waitFor(() => expect(reads()).toBe(2));
    expect(screen.getByLabelText('Voce 1')).toHaveValue('Tribunale di Esempiopoli bis');
    expect(screen.getByText('Modifiche non salvate.')).toBeInTheDocument();
  });

  it('asks before another list drops unsaved rows, and goes on only when told', async () => {
    draw({ ...routes, 'GET /work/lists/rites': { data: { items: fx.lists.rites } } }, at);
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    await userEvent.type(screen.getByLabelText('Voce 1'), ' bis');
    await userEvent.selectOptions(screen.getByLabelText('Elenco'), 'rites');
    const dialog = await screen.findByRole('alertdialog', { name: 'Lasciare questo elenco?' });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Resta qui' })).toHaveFocus());
    await userEvent.click(within(dialog).getByRole('button', { name: 'Resta qui' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByLabelText('Voce 1')).toHaveValue('Tribunale di Esempiopoli bis');
    await userEvent.selectOptions(screen.getByLabelText('Elenco'), 'rites');
    const again = await screen.findByRole('alertdialog');
    await waitFor(() => expect(again).toHaveAttribute('data-ready'));
    await userEvent.click(within(again).getByRole('button', { name: 'Lascia l’elenco' }));
    expect(await screen.findByDisplayValue('Semplificato')).toBeInTheDocument();
  });

  it('removes an entry and on a stale version reads again', async () => {
    draw({ ...routes, 'PUT /work/lists/courts': stale }, at);
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    await userEvent.click(screen.getByRole('button', { name: 'Togli la voce 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva l’elenco' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Modificata altrove');
    expect(await screen.findByDisplayValue('Tribunale di Esempiopoli')).toBeInTheDocument();
  });
});

describe('task templates', () => {
  const routes = { 'GET /work/task-templates': { data: { templates: fx.taskTemplates } }, 'GET /work/rules': { data: { rules: fx.rules } } };
  const at = '/impostazioni#work-modelli';

  it('shows each template for its event type or its rule', async () => {
    draw(routes, at);
    expect(await screen.findByDisplayValue('Preparare la memoria')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Vale per')[0]).toHaveValue('type');
    expect(screen.getAllByLabelText('Vale per')[1]).toHaveValue('rule');
    expect(screen.getByLabelText('Regola')).toHaveValue('MEM183-1');
  });

  it('adds a template with its subtasks and saves it new, the others with their versions', async () => {
    draw({ ...routes, 'PUT /work/task-templates': { data: { templates: fx.taskTemplates } } }, at);
    await screen.findByDisplayValue('Preparare la memoria');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un modello' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva i modelli' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ogni modello ha un titolo.');
    await userEvent.type(screen.getAllByLabelText('Titolo del compito')[2], 'Avvisare il cliente');
    await userEvent.type(screen.getAllByLabelText('Sottocompiti (uno per riga)')[2], 'Telefonare{enter}Scrivere');
    await userEvent.click(screen.getByRole('button', { name: 'Salva i modelli' }));
    await waitFor(() => expect(body('PUT', '/work/task-templates').templates).toHaveLength(3));
    const sent = body('PUT', '/work/task-templates').templates;
    expect(sent[0]).toMatchObject({ id: 'tpl-0001', version: 1, eventType: 'deadline', ruleCode: null });
    expect(sent[2]).toEqual({ eventType: 'deadline', ruleCode: null, title: 'Avvisare il cliente', daysBefore: 0, subtasks: ['Telefonare', 'Scrivere'] });
  });

  it('does not let a template for a rule be saved while it has no rule', async () => {
    draw({ ...routes, 'GET /work/rules': { data: { rules: [] } } }, at);
    await screen.findByDisplayValue('Preparare la memoria');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un modello' }));
    await userEvent.selectOptions(screen.getAllByLabelText('Vale per')[2], 'rule');
    expect(screen.getByRole('button', { name: 'Salva i modelli' })).toBeDisabled();
    expect(screen.getByText('Scegli la regola di ogni modello.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getAllByLabelText('Vale per')[2], 'type');
    expect(screen.getByRole('button', { name: 'Salva i modelli' })).toBeEnabled();
  });

  it('on a stale version says so', async () => {
    draw({ ...routes, 'PUT /work/task-templates': stale }, at);
    await screen.findByDisplayValue('Preparare la memoria');
    await userEvent.click(screen.getByRole('button', { name: 'Togli il modello 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salva i modelli' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Modificata altrove');
  });
});

describe('navigation', () => {
  it('changes part in the address (the page\'s anchor) and shows that panel only', async () => {
    draw({ 'GET /work/rules': { data: { rules: [] } }, 'GET /work/holidays': { data: { holidays: [] } } });
    await screen.findByText(/Nessuna regola/);
    await userEvent.click(screen.getByRole('tab', { name: 'Festività e sospensione' }));
    expect(await screen.findByRole('heading', { name: 'Festività e sospensione' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Regole dei termini' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Festività e sospensione' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the open list in the address and the list with it', async () => {
    draw({ 'GET /work/lists/courts': { data: { items: fx.lists.courts } }, 'GET /work/lists/proceeding_types': { data: { items: fx.lists.proceeding_types } } }, '/impostazioni?elenco=proceeding_types#work-liste');
    expect(await screen.findByLabelText('Elenco')).toHaveValue('proceeding_types');
  });
});
