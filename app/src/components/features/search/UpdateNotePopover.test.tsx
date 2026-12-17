import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UpdateNotePopover } from './UpdateNotePopover';
import { decisionPieces } from '../../../utils/decisionPieces';

function setup(paragraphs: string[]) {
  const anchor = document.createElement('span');
  anchor.textContent = '(119)';
  document.body.appendChild(anchor);
  const onClose = vi.fn();
  render(<UpdateNotePopover noteId="119" paragraphs={paragraphs} anchorEl={anchor} onClose={onClose} />);
  return { onClose, anchor };
}

describe('UpdateNotePopover', () => {
  it('shows the note under its title', () => {
    setup(['Il D.P.R. 12 aprile 1990, n. 75 ha disposto…', 'Ha inoltre disposto…']);
    const dialog = screen.getByRole('dialog', { name: 'Aggiornamento (119)' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Il D.P.R. 12 aprile 1990, n. 75 ha disposto…')).toBeInTheDocument();
    expect(screen.getByText('Ha inoltre disposto…')).toBeInTheDocument();
  });

  it('closes with its button and with Escape', () => {
    const { onClose } = setup(['Testo della nota.']);
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi nota' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not treat a press on its own chip as outside, but does for the rest of the page', () => {
    const { onClose, anchor } = setup(['Testo della nota.']);
    fireEvent.pointerDown(anchor);
    fireEvent.mouseDown(anchor);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when the note has no text', () => {
    setup([]);
    expect(screen.getByText('La nota non ha testo nella versione scaricata.')).toBeInTheDocument();
  });
});

describe('UpdateNotePopover — the decisions a note cites (T202)', () => {
  const NOTE_71 = 'La Corte Costituzionale con sentenza 20-23 giugno 1994, n. 253 (in G.U. 1a s.s. 29/6/1994, n. 27) ha dichiarato '
    + '"l\'illegittimità costituzionale dell\'art. 669-terdecies del codice di procedura civile".';

  function setupRouted(paragraphs: string[]) {
    const anchor = document.createElement('span');
    document.body.appendChild(anchor);
    const onClose = vi.fn();
    render(
      <MemoryRouter initialEntries={['/dossier']}>
        <Routes>
          <Route path="/dossier" element={<UpdateNotePopover noteId="71" paragraphs={paragraphs} anchorEl={anchor} onClose={onClose} rulingLinks={{}} />} />
          <Route path="/sentenze/:corte/:numero/:anno" element={<p>pagina della sentenza</p>} />
        </Routes>
      </MemoryRouter>,
    );
    return { onClose };
  }

  it('links the decision by the words the note writes, adding none', () => {
    setupRouted([NOTE_71]);
    const link = screen.getByRole('link', { name: /sentenza 20-23 giugno 1994, n\. 253/ });
    expect(link).toHaveAttribute('href', '/sentenze/corte-costituzionale/253/1994');
    expect(link.closest('p')?.textContent).toBe(NOTE_71);
  });

  it('opens the decision at once and closes the note', () => {
    const { onClose } = setupRouted([NOTE_71]);
    fireEvent.click(screen.getByRole('link', { name: /n\. 253/ }));
    expect(screen.getByText('pagina della sentenza')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it('a decision named without its year stays text', () => {
    setupRouted(['La Corte costituzionale con sentenza n. 253 ha dichiarato.']);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('a decision written with two years stays text: the Court numbers by the year of deposit', () => {
    const note = 'La Corte costituzionale con sentenza 4 dicembre 2013 - 13 gennaio 2014, n. 1 ha dichiarato.';
    setupRouted([note]);
    expect(screen.queryByRole('link')).toBeNull();
    expect(decisionPieces(note).map((p) => p.text).join('')).toBe(note);
  });

  it('a decision the reader cannot open stays text', () => {
    setupRouted(['La Corte costituzionale con sentenza 3 marzo 2099, n. 5 ha dichiarato.']);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('draws no link where the caller does not say where it opens (Study Mode, the comparison)', () => {
    setup([NOTE_71]);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText(NOTE_71)).toBeInTheDocument();
  });

  it('cuts a paragraph into pieces that are the paragraph itself', () => {
    expect(decisionPieces(NOTE_71).map((p) => p.text).join('')).toBe(NOTE_71);
    expect(decisionPieces('')).toEqual([{ text: '' }]);
  });
});
