import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DossierItem } from '../../../types';
import { DossierTimeline } from './DossierTimeline';
import { resetWork } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => resetWork());
afterEach(() => api?.restore());

const note = (id: string, text: string): DossierItem => ({ id, type: 'note', data: text, addedAt: '2027-03-01T00:00:00Z' } as DossierItem);
const routes = { 'GET /work/diary': { data: { entries: fx.diary } } };
const open = vi.fn();

function renderTimeline(props: Partial<React.ComponentProps<typeof DossierTimeline>> = {}) {
  return render(<DossierTimeline items={[]} practiceCode={null} showFacts onOpenFact={open} headingClass="" {...props} />);
}
const dates = () => screen.getAllByRole('listitem').map((li) => li.textContent?.slice(0, 20));

describe('DossierTimeline', () => {
  it('puts the diary and the dated facts of the dossier in one list, newest first, and reverses it', async () => {
    api = fakeWorkApi(routes);
    renderTimeline({ practiceCode: 'P-001', items: [note('n1', '09/03/2027 — Memoria depositata'), note('n2', 'Senza data')] });
    await screen.findByText('Telefonata con il cliente: conferma la strategia.');
    // 8 March diary, 9 March note, 10 February diary: newest first is 9/3, 8/3, 10/2.
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('9 marzo 2027');
    expect(rows[1]).toHaveTextContent('Diario · Nota · Anna Rossi');
    expect(rows[2]).toHaveTextContent('Diario · Esito');
    expect(screen.getByText(/1 nota senza data non compare/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dal più vecchio' }));
    expect(dates()[0]).toContain('febbraio');
    expect(within(screen.getByRole('heading', { name: /2027/ }).closest('div')!).getAllByRole('listitem')).toHaveLength(3);
  });

  it('opens a fact in «Fonti»', async () => {
    api = fakeWorkApi(routes);
    renderTimeline({ items: [note('n1', '09/03/2027 — Memoria depositata')] });
    await userEvent.click(screen.getByRole('button', { name: /Memoria depositata — apri nella pratica/ }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1', date: '2027-03-09' }));
  });

  it('without Work asks nothing and offers no diary form; without facts it shows no facts', () => {
    api = fakeWorkApi({});
    renderTimeline({ showFacts: false, items: [note('n1', '09/03/2027 — Memoria depositata')] });
    expect(api.work()).toEqual([]);
    expect(screen.queryByRole('form', { name: 'Nuova voce del diario' })).toBeNull();
    expect(screen.getByText('Non c’è ancora nulla con una data.')).toBeInTheDocument();
  });

  it('adds a note to the diary', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/diary': { status: 201, data: fx.diary[0] } });
    renderTimeline({ practiceCode: 'P-001' });
    await userEvent.type(await screen.findByLabelText('Testo della voce'), 'Sentito il cliente.');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }));
    await waitFor(() => expect(JSON.parse(api.sent.find((c) => c.method === 'post' && c.url === '/work/diary')?.data as string)).toEqual({ practice: 'P-001', text: 'Sentito il cliente.', kind: 'note' }));
  });
});
