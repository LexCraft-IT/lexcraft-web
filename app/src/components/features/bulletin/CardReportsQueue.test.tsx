import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CardReportsResponse, ReportedCard } from '../../../types/moderation';

const service = vi.hoisted(() => ({
  reports: vi.fn(), appeals: vi.fn(), cardReports: vi.fn(), resolveCardReports: vi.fn(), showCard: vi.fn(),
}));
vi.mock('../../../services/forumModerationService', () => ({ forumModerationService: service }));
vi.mock('../../../services/forumProfileService', () => ({ forumProfileService: { own: vi.fn().mockResolvedValue({ required: false }) } }));
const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => auth }));

import { ForumModerationPage } from './ForumModerationPage';

const urn = 'urn:nir:stato:regio.decreto:1942-03-16;262~art1453';

function reported(over: Partial<ReportedCard> = {}): ReportedCard {
  return {
    cardId: 'k1', deleted: false, materia: 'DIRITTO_CIVILE',
    card: {
      id: 'k1', istituto: 'Risoluzione per inadempimento', domanda: 'Quando si può chiedere la risoluzione?', risposta: 'Se l’inadempimento non è di scarsa importanza.',
      spiegazione: 'Art. 1455 c.c.', stato: 'VALIDATA', formato: 'DOMANDA_RISPOSTA', vero: null,
      ancore: [{ normaKey: 'cc', articleId: '1453', urn, isPrimary: true }], sentenze: [], nascosta: null, punteggio: 4,
    },
    reports: [
      { motivo: 'offensivo', dettagli: 'Tono scorretto', stato: 'pending', createdAt: '2026-12-01T10:00:00.000Z', testoSegnalato: 'Testo di prima', risoltaIl: null, notaRisoluzione: null },
      { motivo: 'spam', dettagli: null, stato: 'pending', createdAt: '2026-12-02T10:00:00.000Z', testoSegnalato: null, risoltaIl: null, notaRisoluzione: null },
      { motivo: 'offensivo', dettagli: null, stato: 'pending', createdAt: '2026-12-03T10:00:00.000Z', testoSegnalato: null, risoltaIl: null, notaRisoluzione: null },
    ],
    ...over,
  };
}
const withCard = (patch: Partial<NonNullable<ReportedCard['card']>>, over: Partial<ReportedCard> = {}) => {
  const base = reported();
  return reported({ card: { ...base.card!, ...patch }, ...over });
};
const answer = (data: ReportedCard[], over = {}): CardReportsResponse => ({ data, pagination: { page: 1, limit: 20, total: data.length, pages: 1, ...over } });
const draw = () => render(<MemoryRouter><ForumModerationPage area="cards" /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdmin = false;
  service.cardReports.mockResolvedValue(answer([reported()]));
  service.resolveCardReports.mockResolvedValue({ closed: 3, status: 'resolved' });
  service.showCard.mockResolvedValue(undefined);
  service.reports.mockResolvedValue(answer([]));
  service.appeals.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
});

describe('ForumModerationPage: the reports on Learn cards', () => {
  it('lists each card whole, with its subject, state, score and every report, and never the reporter', async () => {
    draw();
    const row = await screen.findByRole('article', { name: /^Scheda: Risoluzione per inadempimento/ });
    expect(service.cardReports).toHaveBeenCalledWith({ status: 'pending', page: 1 });
    expect(within(row).getByText('Quando si può chiedere la risoluzione?')).toBeInTheDocument();
    expect(within(row).getByText('Se l’inadempimento non è di scarsa importanza.')).toBeInTheDocument();
    expect(within(row).getByText('Art. 1455 c.c.')).toBeInTheDocument();
    expect(within(row).getByText('Diritto civile')).toBeInTheDocument();
    expect(within(row).getByText('Validata')).toBeInTheDocument();
    expect(within(row).getByText('Punteggio 4')).toBeInTheDocument();
    expect(within(row).getByText('3 segnalazioni')).toBeInTheDocument();
    expect(within(row).getAllByText('Offensivo o violento')).toHaveLength(2);
    expect(within(row).getByText('Spam o pubblicità')).toBeInTheDocument();
    expect(within(row).getByText('«Tono scorretto»')).toBeInTheDocument();
    // The copy of the text as reported differs from today's: it is shown.
    expect(within(row).getByText('Testo di prima')).toBeInTheDocument();
  });

  it('does not repeat the copy when it is the card as it is now', async () => {
    const base = reported();
    const card = base.card!;
    const same = [card.istituto, card.domanda, card.risposta, card.spiegazione].join('\n\n');
    service.cardReports.mockResolvedValue(answer([{ ...base, reports: [{ ...base.reports[0], testoSegnalato: same }] }]));
    draw();
    await screen.findByRole('article');
    expect(screen.queryByText('Il testo quando è stato segnalato')).not.toBeInTheDocument();
  });

  it('marks the words of a fill-in-the-blank card’s gaps, and says «Vero» or «Falso» for a true/false one', async () => {
    service.cardReports.mockResolvedValue(answer([
      withCard({ formato: 'COMPLETAMENTO', domanda: 'La risoluzione si chiede per [[inadempimento]].', risposta: 'La risoluzione si chiede per inadempimento.' }),
      withCard({ id: 'k2', formato: 'VERO_FALSO', vero: false, domanda: 'La clausola risolutiva è sempre nulla.', risposta: 'Non lo è.' }, { cardId: 'k2' }),
    ]));
    draw();
    const [cloze, truth] = await screen.findAllByRole('article');
    expect(within(cloze).getByText('inadempimento')).toHaveClass('underline');
    expect(within(cloze).queryByText(/\[\[/)).not.toBeInTheDocument();
    expect(within(truth).getByText('Falso')).toBeInTheDocument();
    expect(within(truth).getByText('Vero o falso')).toBeInTheDocument();
  });

  it('hides after saying who will see what, under the category most reports give', async () => {
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Nascondi:/ }));
    const space = screen.getByRole('region', { name: 'Nascondere la scheda?' });
    expect(space).toHaveTextContent('Chi l’ha scritta la vede ancora');
    expect(space).toHaveTextContent('Gli altri non la trovano più');
    expect(within(space).getByLabelText('Categoria')).toHaveValue('offensivo');
    fireEvent.click(within(space).getByRole('button', { name: 'Nascondi' }));
    expect(service.resolveCardReports).not.toHaveBeenCalled();
    expect(space).toHaveTextContent('Scrivi il motivo');
    fireEvent.change(within(space).getByLabelText('Categoria'), { target: { value: 'dati_personali' } });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: ' Nome di un cliente ' } });
    service.cardReports.mockResolvedValue(answer([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Nascondi' }));
    expect(await screen.findByText('Nessuna scheda da decidere.')).toBeInTheDocument();
    expect(service.resolveCardReports).toHaveBeenCalledWith('k1', { action: 'hide', category: 'dati_personali', reason: 'Nome di un cliente' });
    expect(screen.getByRole('status')).toHaveTextContent('Scheda nascosta.');
  });

  it('dismisses the reports with a reason', async () => {
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Archivia/ }));
    const space = screen.getByRole('region', { name: 'Archiviare le segnalazioni?' });
    expect(within(space).queryByLabelText('Categoria')).not.toBeInTheDocument();
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'È una scheda corretta' } });
    service.cardReports.mockResolvedValue(answer([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Archivia' }));
    await waitFor(() => expect(service.resolveCardReports).toHaveBeenCalledWith('k1', { action: 'dismiss', reason: 'È una scheda corretta' }));
    expect(await screen.findByText('Segnalazioni archiviate.')).toBeInTheDocument();
  });

  it('shows a hidden card again from the upheld reports, and offers no hiding on it', async () => {
    draw();
    await screen.findByRole('article');
    service.cardReports.mockResolvedValue(answer([withCard({ nascosta: { il: '2026-12-04T10:00:00.000Z', motivo: 'spam' } })]));
    fireEvent.change(screen.getByLabelText('Stato delle segnalazioni'), { target: { value: 'resolved' } });
    const show = await screen.findByRole('button', { name: /^Mostra di nuovo:/ });
    expect(service.cardReports).toHaveBeenLastCalledWith({ status: 'resolved', page: 1 });
    expect(screen.getByText('Nascosta: spam')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nascondi/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Archivia/ })).not.toBeInTheDocument();
    fireEvent.click(show);
    const space = screen.getByRole('region', { name: 'Mostrare di nuovo la scheda?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Nascosta per errore' } });
    fireEvent.click(within(space).getByRole('button', { name: 'Mostra di nuovo' }));
    await waitFor(() => expect(service.showCard).toHaveBeenCalledWith('k1', 'Nascosta per errore'));
  });

  it('accepts new reports on a card already hidden, keeping its category, without a category to choose', async () => {
    service.cardReports.mockResolvedValue(answer([withCard({ nascosta: { il: '2026-12-04T10:00:00.000Z', motivo: 'spam' } })]));
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Accogli le segnalazioni:/ }));
    expect(screen.queryByRole('button', { name: /^Nascondi:/ })).not.toBeInTheDocument();
    const space = screen.getByRole('region', { name: 'Accogliere le segnalazioni?' });
    expect(within(space).queryByLabelText('Categoria')).not.toBeInTheDocument();
    expect(space).toHaveTextContent('resta nascosta, con la categoria che ha già');
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Ancora dati personali' } });
    service.cardReports.mockResolvedValue(answer([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Accogli' }));
    await waitFor(() => expect(service.resolveCardReports).toHaveBeenCalledWith('k1', expect.objectContaining({ action: 'hide', reason: 'Ancora dati personali' })));
    expect(await screen.findByText('Segnalazioni accolte.')).toBeInTheDocument();
  });

  it('says calmly in the desktop app that the moderation is online', async () => {
    service.cardReports.mockRejectedValue({ status: 503, data: { code: 'online_section' } });
    draw();
    expect(await screen.findByText(/sul web di LexCraft|sul web/i)).toBeInTheDocument();
    expect(screen.queryByText(/Impossibile caricare/)).not.toBeInTheDocument();
  });

  it('offers only the filing for a card gone for good, and keeps the copies of its text', async () => {
    service.cardReports.mockResolvedValue(answer([reported({ deleted: true, card: null, materia: null })]));
    draw();
    expect(await screen.findByRole('button', { name: /^Archivia/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nascondi/ })).not.toBeInTheDocument();
    expect(screen.getByText('Testo di prima')).toBeInTheDocument();
  });

  it('keeps the form and its words when the decision fails', async () => {
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Archivia/ }));
    const space = screen.getByRole('region', { name: 'Archiviare le segnalazioni?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'È corretta' } });
    service.resolveCardReports.mockRejectedValueOnce({ status: 500, message: 'Errore del server' });
    fireEvent.click(within(space).getByRole('button', { name: 'Archivia' }));
    expect(await within(space).findByRole('alert')).toHaveTextContent('Errore del server');
    expect(within(space).getByLabelText('Motivo della decisione')).toHaveValue('È corretta');
  });

  it('reads the list again with the server’s words when someone decided first (404) or the card is gone (409)', async () => {
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Archivia/ }));
    let space = screen.getByRole('region', { name: 'Archiviare le segnalazioni?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'È corretta' } });
    service.resolveCardReports.mockRejectedValueOnce({ status: 404, message: 'Nessuna segnalazione aperta su questa scheda' });
    fireEvent.click(within(space).getByRole('button', { name: 'Archivia' }));
    await waitFor(() => expect(service.cardReports).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Nessuna segnalazione aperta su questa scheda')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /^Nascondi/ }));
    space = screen.getByRole('region', { name: 'Nascondere la scheda?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Non è corretta' } });
    service.resolveCardReports.mockRejectedValueOnce({ status: 409, message: 'La scheda non c’è più: si può solo archiviare la segnalazione' });
    fireEvent.click(within(space).getByRole('button', { name: 'Nascondi' }));
    await waitFor(() => expect(service.cardReports).toHaveBeenCalledTimes(3));
    expect(await screen.findByText('La scheda non c’è più: si può solo archiviare la segnalazione')).toBeInTheDocument();
  });

  it('says whose page it is on a 403, and offers «Riprova» on a failure', async () => {
    service.cardReports.mockRejectedValueOnce({ status: 403, message: 'Riservato' });
    const first = draw();
    expect(await screen.findByText('Questa pagina è riservata ai moderatori del Forum.')).toBeInTheDocument();
    first.unmount();
    service.cardReports.mockRejectedValueOnce({ status: 500 });
    draw();
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('article')).toBeInTheDocument();
  });

  it('is reached from the moderation page by a link, for any moderator', async () => {
    render(<MemoryRouter><ForumModerationPage /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: 'Schede di Learn' })).toHaveAttribute('href', '/forum/moderazione/schede');
  });
});
