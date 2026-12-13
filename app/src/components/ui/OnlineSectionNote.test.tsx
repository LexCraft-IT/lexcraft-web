import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const app = vi.hoisted(() => ({ inApp: false, available: true }));
vi.mock('../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => app.inApp, useDesktopAppAnswer: () => app.inApp, desktopAppAnswer: () => Promise.resolve(app.inApp), _resetInDesktopAppForTests: () => {} }));
vi.mock('../../services/localOnline', () => ({
  getOnlineState: vi.fn(async () => ({ available: app.available, signedIn: true, glosse: true })),
  openOnWeb: vi.fn(async () => {}),
}));

import { getOnlineState, openOnWeb } from '../../services/localOnline';
import { OnlineSectionNote } from './OnlineSectionNote';
import { ONLINE_SECTION_NOTES } from '../../services/api';

beforeEach(() => {
  app.inApp = false;
  app.available = true;
  vi.mocked(openOnWeb).mockClear();
  vi.mocked(getOnlineState).mockClear();
});

describe('OnlineSectionNote', () => {
  it('is a quiet status line with the section\'s own text: not an alert, no button, no link, no red', () => {
    render(<OnlineSectionNote text={ONLINE_SECTION_NOTES.forum} />);
    const note = screen.getByRole('status');
    expect(note).toHaveTextContent('I dossier pubblici si leggono sul web di LexCraft.');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(note.className).not.toMatch(/red-/);
    expect(note.className).toMatch(/slate-600/);
  });

  it('has one short sentence per section, plain, with no exclamation mark and no «Riprova»', () => {
    expect(ONLINE_SECTION_NOTES).toEqual({
      forum: 'I dossier pubblici si leggono sul web di LexCraft.',
      community: 'La Community si legge sul web di LexCraft.',
      moderation: 'La moderazione del Forum si fa sul web di LexCraft.',
      communityWrite: 'Rispondere, votare e segnalare si fa sul web di LexCraft.',
      learn: 'Learn si usa sul web di LexCraft.',
      connectApp: 'Collegare un’app AI si fa sul web di LexCraft.',
      merlt: 'I dati di MERL-T si gestiscono sul web di LexCraft.',
    });
    for (const text of Object.values(ONLINE_SECTION_NOTES)) {
      expect(text).not.toMatch(/!|riprova|https?:/i);
      expect(text).toMatch(/LexCraft\.$/);
    }
  });
});

describe('OnlineSectionNote — «Apri nel browser» in the desktop app (spec 2026-12-13-search-two-views §3.3)', () => {
  it('offers to open the same page of LexCraft online, where the app has an online origin', async () => {
    app.inApp = true;
    window.history.pushState({}, '', '/learn/ripasso?materia=civile');
    render(<OnlineSectionNote text={ONLINE_SECTION_NOTES.learn} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Apri nel browser' }));
    await waitFor(() => expect(openOnWeb).toHaveBeenCalledWith('/learn/ripasso?materia=civile'));
    expect(await screen.findByRole('status')).toHaveTextContent('Si apre nel browser.');
  });

  it('opens the page it is given, when it is given one', async () => {
    app.inApp = true;
    render(<OnlineSectionNote text={ONLINE_SECTION_NOTES.community} webPath="/forum/community" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Apri nel browser' }));
    await waitFor(() => expect(openOnWeb).toHaveBeenCalledWith('/forum/community'));
  });

  it('offers nothing in an app built without LexCraft online, and asks nothing on the web', async () => {
    app.inApp = true;
    app.available = false;
    render(<OnlineSectionNote text={ONLINE_SECTION_NOTES.learn} />);
    await waitFor(() => expect(getOnlineState).toHaveBeenCalled());
    expect(screen.queryByRole('button')).toBeNull();
    app.inApp = false;
    vi.mocked(getOnlineState).mockClear();
    render(<OnlineSectionNote text={ONLINE_SECTION_NOTES.forum} />);
    expect(getOnlineState).not.toHaveBeenCalled();
  });
});
