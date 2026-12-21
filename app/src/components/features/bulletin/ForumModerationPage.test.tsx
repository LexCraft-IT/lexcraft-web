import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Appeal, ReportedProfile, ReportQueueResponse, ReportedContribution } from '../../../types/moderation';

const service = vi.hoisted(() => ({ reports: vi.fn(), resolve: vi.fn(), show: vi.fn(), empty: vi.fn(), appeals: vi.fn(), decideAppeal: vi.fn(), profileReports: vi.fn(), resolveProfileReports: vi.fn(), restoreProfileName: vi.fn() }));
vi.mock('../../../services/forumModerationService', () => ({ forumModerationService: service }));
const profiles = vi.hoisted(() => ({ own: vi.fn() }));
vi.mock('../../../services/forumProfileService', () => ({ forumProfileService: profiles }));
const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => auth }));

import { FORUM_REPORTS_CHANGED_EVENT } from '../../../hooks/useForumNotifications';
import { ForumModerationPage } from './ForumModerationPage';

function reported(over: Partial<ReportedContribution> = {}): ReportedContribution {
  return {
    kind: 'comment', itemId: 'c1', threadId: 't1', materia: 'DIRITTO_CIVILE', count: 2,
    reasons: ['altro', 'offensivo'], firstReportedAt: '2026-12-01T10:00:00.000Z',
    reports: [
      { reason: 'offensivo', details: 'Insulta chi ha scritto', status: 'pending', createdAt: '2026-12-01T10:00:00.000Z', reportedText: 'Testo di prima', resolvedAt: null, resolutionNote: null },
      { reason: 'offensivo', details: 'segnalazione', status: 'pending', createdAt: '2026-12-02T10:00:00.000Z', reportedText: 'Testo di oggi', resolvedAt: null, resolutionNote: null },
    ],
    deleted: false,
    item: { title: null, body: 'Testo di oggi', author: 'prova1', authorName: null, authorId: null, isHidden: false, hiddenReason: null, emptied: false, editedAt: null },
    anchor: { normaKey: 'k', articleId: '1453', articleLabel: 'art. 1453 c.c.', decisionLabel: null, passage: null },
    ...over,
  };
}
const answer = (data: ReportedContribution[], over = {}): ReportQueueResponse => ({ data, pagination: { page: 1, limit: 20, total: data.length, pages: 1, ...over } });
const draw = () => render(<MemoryRouter><ForumModerationPage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdmin = false;
  profiles.own.mockResolvedValue({ required: false });
  service.reports.mockResolvedValue(answer([reported()]));
  service.resolve.mockResolvedValue(undefined);
  service.show.mockResolvedValue(undefined);
  service.empty.mockResolvedValue(undefined);
  service.appeals.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
  service.decideAppeal.mockResolvedValue(undefined);
});

describe('ForumModerationPage', () => {
  it('lists what was reported, why, and the text as it was when reported if it changed', async () => {
    draw();
    const row = await screen.findByRole('article', { name: 'Risposta o commento di prova1, su art. 1453 c.c.' });
    expect(service.reports).toHaveBeenCalledWith({ status: 'pending', page: 1 });
    expect(within(row).getByText('Testo di oggi')).toBeInTheDocument();
    expect(within(row).getByText('Testo di prima')).toBeInTheDocument();
    expect(within(row).getByText('2 segnalazioni')).toBeInTheDocument();
    expect(within(row).getByText('«Insulta chi ha scritto»')).toBeInTheDocument();
    expect(within(row).queryByText('«segnalazione»')).not.toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Apri la discussione' })).toHaveAttribute('href', '/forum/community/t1');
    expect(within(row).queryByRole('button', { name: /Svuota/ })).not.toBeInTheDocument();
  });

  it('does not repeat a discussion\'s text that has not changed since the report', async () => {
    const base = reported();
    service.reports.mockResolvedValue(answer([{
      ...base, kind: 'thread', itemId: 't1', item: { ...base.item!, title: 'Titolo', body: 'Corpo' },
      reports: [{ ...base.reports[0], reportedText: 'Titolo\n\nCorpo' }],
    }]));
    draw();
    expect(await screen.findByText('Corpo')).toBeInTheDocument();
    expect(screen.queryByText('Il testo quando è stato segnalato')).not.toBeInTheDocument();
  });

  it('hides after saying who will see what, under the category most reports give, and tells the badge', async () => {
    const told = vi.fn();
    window.addEventListener(FORUM_REPORTS_CHANGED_EVENT, told);
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Nascondi:/ }));
    const space = screen.getByRole('region', { name: 'Nascondere il contributo?' });
    expect(space).toHaveTextContent('Chi l’ha scritto riceve una notifica e lo vede ancora');
    expect(space).toHaveTextContent('Gli altri non leggono più il testo');
    expect(within(space).getByLabelText('Categoria')).toHaveValue('offensivo');
    fireEvent.click(within(space).getByRole('button', { name: 'Nascondi' }));
    expect(service.resolve).not.toHaveBeenCalled();
    expect(space).toHaveTextContent('Scrivi il motivo');
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: ' Insulti ' } });
    service.reports.mockResolvedValue(answer([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Nascondi' }));
    expect(await screen.findByText('Nessuna segnalazione da decidere.')).toBeInTheDocument();
    expect(service.resolve).toHaveBeenCalledWith('comment', 'c1', { action: 'hide', category: 'offensivo', reason: 'Insulti' });
    expect(screen.getByRole('status')).toHaveTextContent('Contributo nascosto.');
    expect(told).toHaveBeenCalledTimes(1);
    window.removeEventListener(FORUM_REPORTS_CHANGED_EVENT, told);
  });

  it('keeps the form and its words when the decision fails, and reads the list again when someone decided first', async () => {
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Archivia/ }));
    const space = screen.getByRole('region', { name: 'Archiviare le segnalazioni?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'È un’opinione' } });
    service.resolve.mockRejectedValueOnce({ status: 500, message: 'Errore del server' });
    fireEvent.click(within(space).getByRole('button', { name: 'Archivia' }));
    expect(await within(space).findByRole('alert')).toHaveTextContent('Errore del server');
    expect(within(space).getByLabelText('Motivo della decisione')).toHaveValue('È un’opinione');
    service.resolve.mockRejectedValueOnce({ status: 404, message: 'Nessuna segnalazione aperta su questo contributo' });
    fireEvent.click(within(space).getByRole('button', { name: 'Archivia' }));
    await waitFor(() => expect(service.reports).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Nessuna segnalazione aperta su questo contributo')).toBeInTheDocument();
  });

  it('offers only the filing for a contribution deleted for good', async () => {
    service.reports.mockResolvedValue(answer([reported({ deleted: true, item: null })]));
    draw();
    expect(await screen.findByRole('button', { name: /^Archivia/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nascondi/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Apri la discussione' })).not.toBeInTheDocument();
    expect(screen.getByText('Testo di prima')).toBeInTheDocument();
  });

  it('lets an administrator alone empty a contribution whose author’s account is gone', async () => {
    auth.isAdmin = true;
    const orphan = reported();
    service.reports.mockResolvedValue(answer([{ ...orphan, item: { ...orphan.item!, author: null } }]));
    draw();
    fireEvent.click(await screen.findByRole('button', { name: /^Svuota/ }));
    const space = screen.getByRole('region', { name: 'Svuotare il contributo?' });
    expect(space).toHaveTextContent('Il testo non si recupera');
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Richiesta della persona' } });
    fireEvent.click(within(space).getByRole('button', { name: 'Svuota' }));
    await waitFor(() => expect(service.empty).toHaveBeenCalledWith('comment', 'c1', 'Richiesta della persona'));
  });

  it('does not say to a subject’s moderator that a nameless author’s account is gone', async () => {
    const one = reported();
    service.reports.mockResolvedValue(answer([{ ...one, item: { ...one.item!, author: null } }]));
    draw();
    expect(await screen.findByText('autore senza un profilo nel Forum')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Svuota/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Nascondi/ }));
    expect(screen.getByRole('region', { name: 'Nascondere il contributo?' })).toHaveTextContent('se ha ancora un account, riceve una notifica');
  });

  it('shows a hidden contribution again from the upheld reports', async () => {
    draw();
    await screen.findByRole('article');
    const base = reported();
    service.reports.mockResolvedValue(answer([{ ...base, kind: 'thread', itemId: 't1', item: { ...base.item!, title: 'Titolo', isHidden: true, hiddenReason: 'spam' } }]));
    fireEvent.click(screen.getByRole('tab', { name: 'Accolte' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mostra di nuovo: Titolo' }));
    expect(service.reports).toHaveBeenLastCalledWith({ status: 'resolved', page: 1 });
    expect(screen.queryByRole('button', { name: /^Nascondi/ })).not.toBeInTheDocument();
    const space = screen.getByRole('region', { name: 'Mostrare di nuovo il contributo?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Nascosto per errore' } });
    fireEvent.click(within(space).getByRole('button', { name: 'Mostra di nuovo' }));
    await waitFor(() => expect(service.show).toHaveBeenCalledWith('thread', 't1', 'Nascosto per errore'));
  });

  it('says whose page it is to anyone the server refuses, and offers «Riprova» on a failure', async () => {
    service.reports.mockRejectedValueOnce({ status: 403, message: 'Riservato' });
    const first = draw();
    expect(await screen.findByText('Questa pagina è riservata ai moderatori del Forum.')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    first.unmount();
    service.reports.mockRejectedValueOnce({ status: 500 });
    draw();
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('article')).toBeInTheDocument();
  });
});

describe('ForumModerationPage: the appeals', () => {
  const appeal: Appeal = {
    id: 'a1', kind: 'comment', itemId: 'c1', threadId: 't1', status: 'pending', text: 'Era una critica, non un insulto', createdAt: '2026-12-03T10:00:00.000Z',
    decidedAt: null, decisionNote: null, materia: 'DIRITTO_CIVILE', hidingReason: 'Toni accesi',
    item: { title: null, body: 'Testo nascosto', category: 'offensivo', hidden: true, emptied: false },
  };
  const queue = (data: Appeal[]) => ({ data, pagination: { page: 1, limit: 20, total: data.length, pages: 1 } });

  it('are the administrators\' alone: a moderator has no tab and asks nothing', async () => {
    draw();
    await screen.findByRole('article');
    expect(screen.queryByRole('tab', { name: /Ricorsi/ })).not.toBeInTheDocument();
    expect(service.appeals).not.toHaveBeenCalled();
  });

  it('counts those waiting on the tab, shows the appeal beside the contribution and why it was hidden, and decides', async () => {
    auth.isAdmin = true;
    service.appeals.mockResolvedValue(queue([appeal]));
    draw();
    fireEvent.click(await screen.findByRole('tab', { name: /^Ricorsi ?1 in attesa$/ }));
    const row = await screen.findByRole('article', { name: /^Ricorso del/ });
    expect(row).toHaveTextContent('Era una critica, non un insulto');
    expect(row).toHaveTextContent('Testo nascosto');
    expect(row).toHaveTextContent('Nascosto come «offensivo o violento». Motivo del moderatore: Toni accesi');
    fireEvent.click(within(row).getByRole('button', { name: 'Accogli' }));
    const space = within(row).getByRole('region', { name: 'Accogliere il ricorso?' });
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'È una critica lecita' } });
    service.appeals.mockResolvedValue(queue([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Accogli' }));
    expect(await screen.findByText('Nessun ricorso da decidere.')).toBeInTheDocument();
    expect(service.decideAppeal).toHaveBeenCalledWith('a1', { action: 'uphold', reason: 'È una critica lecita' });
    expect(screen.getByRole('status')).toHaveTextContent('Ricorso accolto.');
    expect(screen.getByRole('tab', { name: 'Ricorsi' })).toBeInTheDocument();
  });
});

describe('ForumModerationPage: the reports on profiles (`forum_identity`)', () => {
  const row: ReportedProfile = {
    profileId: 'p1', deleted: false, profile: { name: 'Maria Bianchi', identity: 'real_name', qualification: 'avvocato', withdrawn: false },
    account: { username: 'prova1', email: 'prova1@example.org' }, count: 1, firstReportedAt: '2026-12-01T10:00:00.000Z',
    reports: [{ details: 'Non è lei', status: 'pending', createdAt: '2026-12-01T10:00:00.000Z', resolvedAt: null, resolutionNote: null }],
  };
  const queue = (data: ReportedProfile[]) => ({ data, pagination: { page: 1, limit: 20, total: data.length, pages: 1 } });
  const drawProfiles = () => render(<MemoryRouter><ForumModerationPage area="profiles" /></MemoryRouter>);

  it('are reached by an administrator alone, and only while the profiles are on', async () => {
    auth.isAdmin = true;
    const off = draw();
    await screen.findByRole('article');
    expect(screen.queryByRole('link', { name: 'Segnalazioni sui profili' })).not.toBeInTheDocument();
    off.unmount();
    profiles.own.mockResolvedValue({ required: true });
    const on = draw();
    expect(await screen.findByRole('link', { name: 'Segnalazioni sui profili' })).toHaveAttribute('href', '/forum/moderazione/profili');
    on.unmount();
    auth.isAdmin = false;
    draw();
    await screen.findByRole('article');
    expect(screen.queryByRole('link', { name: 'Segnalazioni sui profili' })).not.toBeInTheDocument();
  });

  it('withdraw a name with a reason the person reads, then give it back', async () => {
    profiles.own.mockResolvedValue({ required: true });
    service.profileReports.mockResolvedValue(queue([row]));
    service.resolveProfileReports.mockResolvedValue(undefined);
    service.restoreProfileName.mockResolvedValue(undefined);
    drawProfiles();
    fireEvent.click(await screen.findByRole('button', { name: 'Ritira il nome' }));
    const space = screen.getByRole('region', { name: 'Ritirare il nome?' });
    expect(space).toHaveTextContent('Chi ha il profilo legge questo motivo: non nominare chi ha segnalato.');
    fireEvent.change(within(space).getByLabelText('Motivo della decisione'), { target: { value: 'Non risulta iscritta' } });
    const withdrawn = { ...row, profile: { ...row.profile!, withdrawn: true } };
    service.profileReports.mockResolvedValue(queue([]));
    fireEvent.click(within(space).getByRole('button', { name: 'Ritira il nome' }));
    expect(await screen.findByText('Nessun profilo da decidere.')).toBeInTheDocument();
    expect(service.resolveProfileReports).toHaveBeenCalledWith('p1', { action: 'confirm', reason: 'Non risulta iscritta' });
    service.profileReports.mockResolvedValue(queue([withdrawn]));
    fireEvent.change(screen.getByLabelText('Stato delle segnalazioni'), { target: { value: 'confirmed' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Restituisci il nome' }));
    const back = screen.getByRole('region', { name: 'Restituire il nome?' });
    fireEvent.change(within(back).getByLabelText('Motivo della decisione'), { target: { value: 'Ha dato prova' } });
    fireEvent.click(within(back).getByRole('button', { name: 'Restituisci il nome' }));
    await waitFor(() => expect(service.restoreProfileName).toHaveBeenCalledWith('p1', 'Ha dato prova'));
  });

  it('offer only the filing for a profile that is gone, and say whose page it is on a 403', async () => {
    profiles.own.mockResolvedValue({ required: true });
    service.profileReports.mockResolvedValue(queue([{ ...row, deleted: true, profile: null, account: null }]));
    const first = drawProfiles();
    expect(await screen.findByRole('button', { name: 'Archivia' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ritira il nome' })).not.toBeInTheDocument();
    first.unmount();
    service.profileReports.mockRejectedValue({ status: 403 });
    drawProfiles();
    expect(await screen.findByText('Questa pagina è riservata agli amministratori.')).toBeInTheDocument();
  });
});
