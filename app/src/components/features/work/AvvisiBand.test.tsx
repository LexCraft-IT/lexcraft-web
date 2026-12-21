import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AvvisiBand } from './AvvisiBand';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => {
  api?.restore();
  resetWork();
  closeWorkEvent();
});

const routes: FakeWorkRoutes = {
  'GET /work/views/alarms': { data: fx.alarmsView },
  'GET /work/alerts': { data: fx.alerts },
  'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } },
  'POST /work/alerts/missed/seen': { data: { marked: 1 } },
  'GET /work/practices': { data: { practices: fx.practiceList } },
};
function renderBand(extra: FakeWorkRoutes = {}, path = '/work/scadenziario') {
  api = fakeWorkApi({ ...routes, ...extra });
  render(<MemoryRouter initialEntries={[path]}><AvvisiBand /></MemoryRouter>);
}

describe('the Agenda’s «Avvisi»', () => {
  it('is short: what is overdue and the hearings with no outcome, the rest behind «Mostra tutti»', async () => {
    renderBand();
    const band = await screen.findByRole('region', { name: /Avvisi/ });
    const rows = within(within(band).getByRole('list', { name: 'Avvisi da guardare subito' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    // The most urgent kind first: overdue, then the hearing.
    expect(rows[0]).toHaveTextContent('Pagamento del contributo unificato');
    expect(rows[1]).toHaveTextContent('Udienza di precisazione delle conclusioni');
    // «In scadenza» is not in the short band.
    expect(screen.queryByText('Prima udienza')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mostra tutti (3)' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('names the practice, never its code', async () => {
    renderBand();
    const band = await screen.findByRole('region', { name: /Avvisi/ });
    await waitFor(() => expect(band).toHaveTextContent('Società Alfa Esempio S.r.l.'));
    expect(band).not.toHaveTextContent('P-001');
  });

  it('keeps at most three rows', async () => {
    const many = ['E-0021', 'E-0022', 'E-0023', 'E-0024'].map((code) => ({ ...fx.alertRinging, id: `${code}.2027-03-05.to_do.overdue`, event: { ...fx.alertRinging.event, code, title: `Termine ${code}` } }));
    renderBand({ 'GET /work/alerts': { data: { today: fx.TODAY, alerts: many } } });
    const list = await screen.findByRole('list', { name: 'Avvisi da guardare subito' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Mostra tutti (4)' })).toBeInTheDocument();
  });

  it('opens the whole list under it: the other alerts and the alarms by kind', async () => {
    const user = userEvent.setup();
    renderBand();
    await user.click(await screen.findByRole('button', { name: 'Mostra tutti (3)' }));
    expect(screen.getByRole('button', { name: 'Mostra meno' })).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByRole('region', { name: /Altri avvisi/ })).toHaveTextContent('Prima udienza');
    expect(screen.getByRole('region', { name: /Senza data/ })).toHaveTextContent('Termine da fissare');
  });

  it('says an event once: its alerts are one row, and the alarms leave out what is already a row', async () => {
    const user = userEvent.setup();
    // The same event overdue and with its receipt to file: one row, the second kind said beside the first.
    const twice = { ...fx.alertRinging, id: `${fx.alertRinging.event.code}.2027-03-05.to_do.receipt_to_archive`, kind: 'receipt_to_archive' as const, text: 'Ricevute da archiviare' };
    renderBand({ 'GET /work/alerts': { data: { today: fx.TODAY, alerts: [fx.alertRinging, twice] } } });
    const list = await screen.findByRole('list', { name: 'Avvisi da guardare subito' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(list).toHaveTextContent('Ricevute da archiviare');
    expect(screen.getByRole('heading', { name: /Avvisi prioritari/ })).toBeInTheDocument();
    // Opened, no event is a row twice (the alarm group «Scaduti» would have drawn it again).
    await user.click(await screen.findByRole('button', { name: /Mostra tutti/ }));
    const titles = await screen.findAllByText(fx.alertRinging.event.title);
    expect(titles).toHaveLength(1);
  });

  it('says «Anomalia nel deposito» for a receipt that went wrong, in the server’s words, behind «Mostra tutti»', async () => {
    const user = userEvent.setup();
    const anomaly = { ...fx.alertRinging, id: `${fx.alertRinging.event.code}.2027-03-05.to_do.receipt_anomaly`, kind: 'receipt_anomaly' as const, text: 'Anomalia nel deposito' };
    renderBand({ 'GET /work/alerts': { data: { today: fx.TODAY, alerts: [anomaly] } } });
    await user.click(await screen.findByRole('button', { name: /Mostra tutti/ }));
    expect(await screen.findByRole('region', { name: /Altri avvisi/ })).toHaveTextContent('Anomalia nel deposito');
  });

  it('is open at «?avvisi=tutti», where the old «Allarmi» address leads', async () => {
    renderBand({}, '/work/scadenziario?avvisi=tutti');
    expect(await screen.findByRole('button', { name: 'Mostra meno' })).toBeInTheDocument();
  });

  it('asks again, and marks again, at the next visit when the mark did not land', async () => {
    const missed: FakeWorkRoutes = { 'GET /work/alerts/missed': { data: fx.alertsMissed }, 'POST /work/alerts/missed/seen': { status: 500, data: {} } };
    api = fakeWorkApi({ ...routes, ...missed });
    const first = render(<MemoryRouter initialEntries={['/work/scadenziario']}><AvvisiBand /></MemoryRouter>);
    await waitFor(() => expect(api.work()).toContain('POST /work/alerts/missed/seen'));
    first.unmount();
    // The server still lists them as missed: the next visit marks them again.
    render(<MemoryRouter initialEntries={['/work/scadenziario']}><AvvisiBand /></MemoryRouter>);
    await waitFor(() => expect(api.work().filter((r) => r === 'POST /work/alerts/missed/seen')).toHaveLength(2));
  });

  it('marks the alerts never shown «Nuovo» and marks them seen', async () => {
    renderBand({ 'GET /work/alerts/missed': { data: fx.alertsMissed } });
    await screen.findByRole('list', { name: 'Avvisi da guardare subito' });
    await waitFor(() => expect(api.work()).toContain('POST /work/alerts/missed/seen'));
    const item = screen.getAllByRole('listitem').find((li) => li.getAttribute('data-alert')?.startsWith('E-0007'))!;
    await waitFor(() => expect(item).toHaveTextContent('Nuovo'));
  });

  it('snoozes to a time the server allows and reads the alerts again', async () => {
    const user = userEvent.setup();
    renderBand({ 'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { data: fx.alertSnoozed } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Fino alle/ }));
    expect(await screen.findByText('Avviso rimandato.')).toBeInTheDocument();
    const post = api.sent.find((c) => c.method === 'post' && c.url?.endsWith('/snooze'));
    expect(JSON.parse(post!.data as string).until).toBe('2027-03-10T22:59:59.999Z');
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/alerts').length).toBe(2));
  });

  it('takes the snooze time when the choice is clicked, not when the row was drawn', async () => {
    const user = userEvent.setup();
    const t0 = Date.now();
    renderBand({ 'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { data: fx.alertSnoozed } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    const choice = await screen.findByRole('menuitem', { name: /Tra 15 minuti/ });
    const later = t0 + 2 * 3_600_000;
    const spy = vi.spyOn(Date, 'now').mockReturnValue(later);
    await user.click(choice);
    spy.mockRestore();
    await screen.findByText('Avviso rimandato.');
    const post = api.sent.find((c) => c.method === 'post' && c.url?.endsWith('/snooze'));
    expect(JSON.parse(post!.data as string).until).toBe(new Date(later + 15 * 60_000).toISOString());
  });

  it('says the server’s words when a snooze is refused', async () => {
    const user = userEvent.setup();
    renderBand({ 'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { status: 409, data: { detail: 'Non si può rinviare oltre la scadenza.' } } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Fino alle/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Non si può rinviare oltre la scadenza.');
  });

  it('offers no snooze where the server says it cannot be done', async () => {
    const blocked = { ...fx.alertNotSnoozable, kind: 'overdue' as const };
    renderBand({ 'GET /work/alerts': { data: { today: fx.TODAY, alerts: [blocked] } } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert'))!;
    expect(within(item).queryByRole('button', { name: /Rimanda/ })).toBeNull();
    expect(item).toHaveTextContent('Non si può rimandare');
  });

  it('opens the event’s sheet from an alert', async () => {
    const user = userEvent.setup();
    renderBand();
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Pagamento del contributo unificato/ }));
    expect(workStore.getState().eventCode).toBe('E-0006');
  });

  it('is not drawn when there is nothing to say', async () => {
    renderBand({ 'GET /work/alerts': { data: { today: fx.TODAY, alerts: [] } }, 'GET /work/views/alarms': { data: { today: fx.TODAY, events: [] } } });
    await waitFor(() => expect(api.work()).toContain('GET /work/alerts'));
    await waitFor(() => expect(api.work()).toContain('GET /work/views/alarms'));
    expect(screen.queryByRole('region', { name: /Avvisi/ })).toBeNull();
  });

  it('a failed read keeps the band, with the error and «Riprova», never a calm «Niente di scaduto»; «Riprova» reads again', async () => {
    const user = userEvent.setup();
    let healthy = false;
    renderBand({ 'GET /work/alerts': () => (healthy ? { data: fx.alerts } : { status: 500, data: {} }) });
    const band = await screen.findByRole('region', { name: /Avvisi/ });
    expect(within(band).getByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(band).not.toHaveTextContent('Niente di scaduto');
    healthy = true;
    await user.click(within(band).getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByRole('list', { name: 'Avvisi da guardare subito' })).toBeInTheDocument();
  });

  it('the alarms failing alone is said too, the alerts still shown', async () => {
    renderBand({ 'GET /work/views/alarms': { status: 500, data: {} } });
    const band = await screen.findByRole('region', { name: /Avvisi/ });
    expect(within(band).getByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(within(band).getByRole('list', { name: 'Avvisi da guardare subito' })).toBeInTheDocument();
  });

  it('draws nothing while the first read is on its way', async () => {
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => { release = resolve; });
    api = fakeWorkApi(routes, hold);
    render(<MemoryRouter initialEntries={['/work/scadenziario']}><AvvisiBand /></MemoryRouter>);
    expect(screen.queryByRole('region', { name: /Avvisi/ })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    release();
    expect(await screen.findByRole('region', { name: /Avvisi/ })).toBeInTheDocument();
  });
});
