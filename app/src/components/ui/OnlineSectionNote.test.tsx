import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OnlineSectionNote } from './OnlineSectionNote';
import { ONLINE_SECTION_NOTES } from '../../services/api';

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
