import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import { addebitiRoutes, collectionPart, feeDraftDetail, feeIssuedDetail } from './__fixtures__/addebiti';
import { rubricaRoutes } from './__fixtures__/rubrica';
import { entryTime, tempoRoutes } from './__fixtures__/tempo';
import { members, parties, partyCounterparty, subjectCard } from './__fixtures__';
import { resetWork } from './workStore';
import { WorkAddebitiSection } from './addebiti';
import { WorkPartiSection } from './parti';
import { WorkRubricaView } from './rubrica';
import { WorkTempoSection } from './tempo';

/**
 * A save refused because the row was changed elsewhere, then tried again (seen against the real core: a time entry and a
 * collection were refused for ever, with the version of the row the form opened on; a subject's second save wiped the
 * phone written meanwhile). The second save names the version read last and sends only what the lawyer changed.
 */
let api: ReturnType<typeof fakeWorkApi> | null = null;
beforeEach(() => resetWork());
afterEach(() => api?.restore());

type Row = { version: number };
/** A row of the server: changed elsewhere before the first save, it refuses the old version as the core does. */
function rowChangedElsewhere<T extends Row>(row: T, elsewhere: Partial<T>) {
  let live = row;
  const bodies: Record<string, unknown>[] = [];
  return {
    get: () => live,
    bodies,
    patch: (config: { data?: unknown }) => {
      const body = JSON.parse(config.data as string) as Record<string, unknown> & Row;
      bodies.push(body);
      if (bodies.length === 1) live = { ...live, ...elsewhere, version: live.version + 1 };
      if (body.version !== live.version) return { status: 409, data: { detail: 'La scheda è stata modificata altrove: ricaricarla e riprovare.', error: 'version_conflict' } };
      live = { ...live, version: live.version + 1 };
      return { data: live };
    },
  };
}
const show = (routes: FakeWorkRoutes, view: React.ReactNode) => {
  api = fakeWorkApi(routes);
  render(<MemoryRouter>{view}</MemoryRouter>);
};
const type = (form: HTMLElement, label: string | RegExp, value: string) => fireEvent.change(within(form).getByLabelText(label), { target: { value } });
/** Saves, waits for the refusal and for the row read again, and saves what was typed once more. */
async function saveTwice(form: HTMLElement, bodies: unknown[]) {
  fireEvent.submit(form);
  await waitFor(() => expect(bodies).toHaveLength(1));
  await within(form).findByText(/modificat[oa] altrove/);
  // The row is read again after the refusal: try until «Salva» carries its version.
  await waitFor(() => {
    fireEvent.submit(form);
    expect(form).not.toBeInTheDocument();
  });
}

describe('a save tried again after a conflict', () => {
  it('a time entry: the version read last, the typed field alone', async () => {
    const row = rowChangedElsewhere(entryTime, { description: 'Scritta altrove' });
    show({
      ...tempoRoutes,
      'GET /work/members': { data: { members } },
      'GET /work/proceedings': { data: { proceedings: [] } },
      'GET /work/entries': () => ({ data: { entries: [row.get()], nextCursor: null } }),
      [`PATCH /work/entries/${entryTime.id}`]: row.patch,
    }, <WorkTempoSection practice="P-001" />);
    fireEvent.click(await screen.findByRole('button', { name: `Modifica: ${entryTime.description}` }));
    const form = screen.getByRole('form', { name: 'Modifica il tempo' });
    type(form, 'Ore', '3');
    await saveTwice(form, row.bodies);
    expect(row.bodies.at(-1)).toEqual({ minutes: 180 + (entryTime.minutes ?? 0) % 60, version: entryTime.version + 1 });
  });

  it('a collection: the version read last, the typed field alone', async () => {
    const row = rowChangedElsewhere(collectionPart, { note: 'Scritta altrove' });
    show({
      ...addebitiRoutes,
      [`GET /work/fee-documents/${feeIssuedDetail.id}`]: () => ({ data: { ...feeIssuedDetail, collections: [row.get()] } }),
      [`PATCH /work/collections/${collectionPart.id}`]: row.patch,
    }, <WorkAddebitiSection practice="P-001" />);
    fireEvent.click(await screen.findByRole('button', { name: /^Proforma P-001\/1/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Correggi/ }));
    const form = screen.getByRole('form', { name: 'Correggi l’incasso' });
    type(form, 'Importo in euro', '300');
    await saveTwice(form, row.bodies);
    expect(row.bodies.at(-1)).toEqual({ amountCents: 30000, version: collectionPart.version + 1 });
  });

  it('a draft: the typed reason, never the amount somebody set meanwhile', async () => {
    const row = rowChangedElsewhere(feeDraftDetail, { amountSet: true, amountCents: 99900 });
    show({
      ...addebitiRoutes,
      [`GET /work/fee-documents/${feeDraftDetail.id}`]: () => ({ data: row.get() }),
      [`PATCH /work/fee-documents/${feeDraftDetail.id}`]: row.patch,
    }, <WorkAddebitiSection practice="P-001" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    const form = screen.getByRole('form', { name: /^Modifica Proforma/ });
    type(form, 'Causale', 'Assistenza');
    await saveTwice(form, row.bodies);
    expect(row.bodies.at(-1)).toEqual({ reason: 'Assistenza', version: feeDraftDetail.version + 1 });
  });

  it('a subject: the phone written elsewhere is kept', async () => {
    const row = rowChangedElsewhere(subjectCard, { phone: '06 000' });
    show({ ...rubricaRoutes, [`GET /work/subjects/${subjectCard.id}`]: () => ({ data: row.get() }), [`PATCH /work/subjects/${subjectCard.id}`]: row.patch }, <WorkRubricaView />);
    fireEvent.click(await screen.findByRole('button', { name: /Società Alfa Esempio/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    const form = screen.getByLabelText('Indirizzo').closest('form') as HTMLElement;
    type(form, 'Indirizzo', 'Via Prova 1');
    await saveTwice(form, row.bodies);
    expect(row.bodies.at(-1)).toEqual({ address: 'Via Prova 1', version: subjectCard.version + 1 });
  });

  it('a party: the typed wording, the role changed elsewhere is kept', async () => {
    const row = rowChangedElsewhere(partyCounterparty, { role: 'third_party', side: 'neutral' });
    show({
      ...rubricaRoutes,
      'GET /work/practices/P-001/parties': () => ({ data: { ...parties, items: [row.get()] } }),
      [`PATCH /work/parties/${partyCounterparty.id}`]: row.patch,
    }, <WorkPartiSection practice="P-001" />);
    // «Modifica» is in the row's «⋯» (R9).
    fireEvent.click(await screen.findByRole('button', { name: /^Azioni su Beta/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Modifica' }));
    const form = screen.getByRole('form', { name: /^Modifica la parte/ });
    type(form, /Dicitura/, 'custode');
    await saveTwice(form, row.bodies);
    expect(row.bodies.at(-1)).toEqual({ label: 'custode', version: partyCounterparty.version + 1 });
  });
});
