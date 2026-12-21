import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CommunityNotification } from '../../../services/notificationService';

const service = vi.hoisted(() => ({ getCommunityNotifications: vi.fn(), markCommunityRead: vi.fn() }));
vi.mock('../../../services/notificationService', () => ({ notificationService: service }));

import { COMMUNITY_NOTIFICATIONS_CHANGED_EVENT } from '../../../hooks/useForumNotifications';
import { CommunityNotifications } from './CommunityNotifications';

const row = (over: Partial<CommunityNotification> = {}): CommunityNotification => ({
  id: 'n1', kind: 'reply', createdAt: '2026-12-01T10:00:00.000Z', readAt: null, threadId: 't1', commentId: 'c1', category: null,
  thread: { title: 'Titolo', normaKey: 'k', articleId: '1453', articleLabel: null, decisionLabel: null }, ...over,
});
const answer = (data: CommunityNotification[], pages = 1) => ({ data, unread: data.filter((one) => !one.readAt).length, pagination: { page: 1, limit: 20, total: data.length, pages } });
const draw = () => render(<MemoryRouter><CommunityNotifications /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  service.markCommunityRead.mockResolvedValue(undefined);
});

describe('CommunityNotifications', () => {
  it('says what happened to each contribution, and opening one marks it alone as read', async () => {
    const told = vi.fn();
    window.addEventListener(COMMUNITY_NOTIFICATIONS_CHANGED_EVENT, told);
    service.getCommunityNotifications.mockResolvedValue(answer([
      row(), row({ id: 'n2', kind: 'comment' }), row({ id: 'n3', kind: 'accepted' }), row({ id: 'n4', kind: 'hidden', commentId: null, category: 'dati_personali', threadId: 't2' }),
      row({ id: 'n5', kind: 'validated' }), row({ id: 'n6', kind: 'appeal', thread: { title: '', normaKey: 'k', articleId: '1453', articleLabel: 'art. 1453 c.c.', decisionLabel: null } }),
    ]));
    draw();
    expect(await screen.findByRole('link', { name: /Nuova risposta alla tua discussione/ })).toHaveAttribute('href', '/forum/community/t1');
    expect(service.getCommunityNotifications).toHaveBeenCalledWith({ unread: true, page: 1 });
    for (const said of [/Nuovo commento alla tua risposta/, /La tua risposta è stata accettata/, /Un tuo contributo è stato validato/, /Il tuo ricorso è stato deciso.*art. 1453 c.c./]) {
      expect(screen.getByRole('link', { name: said })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('link', { name: /La tua discussione è stata nascosta dalla moderazione \(dati personali\)/ }));
    await waitFor(() => expect(told).toHaveBeenCalledTimes(1));
    expect(service.markCommunityRead).toHaveBeenCalledWith({ ids: ['n4'] });
    window.removeEventListener(COMMUNITY_NOTIFICATIONS_CHANGED_EVENT, told);
  });

  it('says how an appeal was decided, and why', async () => {
    service.getCommunityNotifications.mockResolvedValue(answer([
      row({ kind: 'appeal', appeal: { status: 'upheld', reason: 'Era una citazione' } }), row({ id: 'n2', kind: 'appeal', appeal: { status: 'rejected', reason: 'Il tono resta offensivo' } }),
    ]));
    draw();
    expect(await screen.findByRole('link', { name: /ricorso è stato accolto.*Motivo: Era una citazione/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ricorso è stato respinto.*Motivo: Il tono resta offensivo/ })).toBeInTheDocument();
  });

  it('marks them all read, and keeps the read ones behind «Tutte le notifiche»', async () => {
    service.getCommunityNotifications.mockResolvedValueOnce(answer([row()])).mockResolvedValueOnce(answer([]));
    draw();
    fireEvent.click(await screen.findByRole('button', { name: 'Segna come lette' }));
    await waitFor(() => expect(screen.queryByRole('link')).not.toBeInTheDocument());
    expect(service.markCommunityRead).toHaveBeenCalledWith({ all: true });
    service.getCommunityNotifications.mockResolvedValue(answer([row({ readAt: '2026-12-02T10:00:00.000Z' })]));
    fireEvent.click(screen.getByRole('button', { name: 'Tutte le notifiche' }));
    expect(await screen.findByRole('link')).not.toHaveTextContent('Da leggere');
    expect(service.getCommunityNotifications).toHaveBeenLastCalledWith({ page: 1 });
  });

  it('says so when they cannot be read, and is silent in the desktop app', async () => {
    service.getCommunityNotifications.mockRejectedValueOnce({ status: 500 });
    const first = draw();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossibile caricare le notifiche');
    first.unmount();
    service.getCommunityNotifications.mockRejectedValueOnce({ status: 503, data: { code: 'online_section' } });
    const { container } = draw();
    await waitFor(() => expect(service.getCommunityNotifications).toHaveBeenCalledTimes(2));
    expect(container).toBeEmptyDOMElement();
  });
});
