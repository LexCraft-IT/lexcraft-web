import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomeRooms } from './HomeRooms';

const progress = vi.hoisted(() => vi.fn());
const feed = vi.hoisted(() => vi.fn());
vi.mock('../../../services/studiaService', () => ({ studiaService: { progress } }));
vi.mock('../../../services/articleDiscussionService', () => ({ articleDiscussionService: { feed } }));

const PROGRESS = {
  oggi: { giorno: '2026-12-14', ripassi: 0, obiettivo: 20, raggiunto: false, dovute: 3, nuove: 0 },
  serie: { attuale: 1, record: 4, ultimiGiorni: [{ giorno: '2026-12-14', stato: 'oggi' }] },
  stati: { nuove: 1, apprendimento: 2, consolidate: 4 },
  materie: [], calendario: [], prossimi: [],
};
const THREAD = {
  id: 't1', title: '[PROVA] Il danno da perdita di chance', materia: null, replyCount: 2, voteCount: 0,
  user: { username: 'prova' }, target: { kind: 'article' }, articleLabel: 'art. 2043 c.c.', deleted: false,
};

const show = (learn = true, forum = true) => render(<MemoryRouter><HomeRooms learn={learn} forum={forum} /></MemoryRouter>);

describe('HomeRooms (rifinitura 2, R7)', () => {
  it('says the review of today and offers it', async () => {
    progress.mockResolvedValue(PROGRESS);
    feed.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
    show();
    expect(await screen.findByRole('heading', { name: '3 schede da ripassare oggi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ripassa ora' })).toHaveAttribute('href', '/learn/ripasso');
    expect(await screen.findByRole('heading', { name: 'Ancora nessuna discussione' })).toBeInTheDocument();
  });

  it('with only new cards the day is not empty: it says them and starts the review', async () => {
    progress.mockResolvedValue({ ...PROGRESS, oggi: { ...PROGRESS.oggi, dovute: 0, nuove: 1 }, stati: { nuove: 1, apprendimento: 0, consolidate: 0 } });
    feed.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
    show();
    expect(await screen.findByRole('heading', { name: '1 scheda nuova da imparare' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inizia' })).toHaveAttribute('href', '/learn/ripasso');
  });

  it('lists the first discussions with their counts', async () => {
    progress.mockResolvedValue({ ...PROGRESS, oggi: { ...PROGRESS.oggi, dovute: 0 }, stati: { nuove: 0, apprendimento: 0, consolidate: 0 } });
    feed.mockResolvedValue({ data: [THREAD], pagination: { page: 1, limit: 20, total: 12, pages: 1 } });
    show();
    expect(await screen.findByRole('heading', { name: 'Non hai ancora schede da ripassare.' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '12 discussioni su norme e sentenze' })).toBeInTheDocument();
    expect(screen.getByText('[PROVA] Il danno da perdita di chance').closest('a')).toHaveAttribute('href', '/forum/community/t1');
    expect(screen.getByText('2 risposte')).toBeInTheDocument();
  });

  it('says in one line when a source does not answer, and draws only the rooms asked', async () => {
    progress.mockRejectedValue(new Error('down'));
    show(true, false);
    expect(await screen.findByRole('heading', { name: 'Il ripasso non si legge ora' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Forum: le discussioni' })).toBeNull();
  });
});
