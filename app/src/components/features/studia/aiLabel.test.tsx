import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { SchedaPubblica } from '../../../types/comunita';
import type { SchedaDiRipasso } from '../../../types/studia';
import { CommunityCardDetail } from './CommunityCardDetail';
import { CommunityCards } from './CommunityCards';
import { ReviewCard } from './ReviewCard';
import { validationWords } from './validationWords';

const WHY = 'Scritta con l’intelligenza artificiale e controllata sulle fonti. La validazione è di persone.';
const votes = (favorevoli: number, soglia = 2, migliorabili = 0, errate = 0) => ({ favorevoli, soglia, migliorabili, errate });

const card: SchedaPubblica = {
  id: 'c1', materia: 'DIRITTO_CIVILE', istituto: 'Risoluzione', tipo: 'ISTITUTO_DEFINIZIONE', domanda: 'Quando?', risposta: 'Se grave.', spiegazione: null,
  stato: 'PROPOSTA_COMMUNITY', createdAt: '2026-12-23T10:00:00Z', updatedAt: '2026-12-23T10:00:00Z', origine: null, ancore: [],
  autore: { id: 'u2', name: 'LexCraft — Redazione', identity: 'pseudonym', qualification: 'altro', score: null },
  licenza: 'CC BY 4.0', punteggio: 3, mioVoto: 0, aggiunta: false, mia: false, generataConIa: true, validazione: votes(1),
};

describe('the validators’ votes in words', () => {
  it('counts the approvals against the server’s threshold while proposed, and the approvals once validated', () => {
    expect(validationWords('PROPOSTA_COMMUNITY', votes(0))).toBe('0 di 2 validazioni');
    expect(validationWords('PROPOSTA_COMMUNITY', votes(1, 3))).toBe('1 di 3 validazioni');
    expect(validationWords('PROPOSTA_COMMUNITY', votes(0, 1))).toBe('0 di 1 validazione');
    expect(validationWords('VALIDATA', votes(3))).toBe('3 favorevoli');
    expect(validationWords('VALIDATA', votes(1, 1))).toBe('1 favorevole');
  });

  it('says the votes against', () => {
    expect(validationWords('PROPOSTA_COMMUNITY', votes(1, 2, 1))).toBe('1 di 2 validazioni · 1 chiede di migliorarla');
    expect(validationWords('PROPOSTA_COMMUNITY', votes(0, 2, 2, 1))).toBe('0 di 2 validazioni · 2 chiedono di migliorarla · 1 la giudica errata');
  });

  it('says nothing for a card that is not public, or from a server that does not count', () => {
    expect(validationWords('BOZZA_PERSONALE', votes(0))).toBeNull();
    expect(validationWords('VALIDATA', undefined)).toBeNull();
    expect(validationWords('VALIDATA', null)).toBeNull();
  });
});

describe('«Generata con l’IA»', () => {
  const detail = (extra: Partial<SchedaPubblica> = {}) => render(<CommunityCardDetail card={{ ...card, ...extra }} onOpenAnchor={vi.fn()} onPatch={vi.fn()} />);

  it('is on the tile, with the votes, and adds no button inside the link', () => {
    render(<MemoryRouter><CommunityCards cards={[card]} selectedId={undefined} /></MemoryRouter>);
    const tile = screen.getByRole('link');
    expect(tile).toHaveTextContent('Generata con l’IA');
    expect(tile).toHaveTextContent('Proposta· 1 di 2 validazioni');
    expect(tile.querySelector('button')).toBeNull();
    // The profile's «altro» is no qualification: the name stands alone.
    expect(tile).toHaveTextContent('LexCraft — Redazione');
    expect(tile).not.toHaveTextContent('altro');
  });

  it('explains itself when pressed, and closes again', async () => {
    const user = userEvent.setup();
    detail();
    const label = screen.getByRole('button', { name: 'Generata con l’IA' });
    expect(label).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(WHY)).not.toBeInTheDocument();
    await user.click(label);
    expect(screen.getByText(WHY)).toBeInTheDocument();
    await user.click(label);
    expect(screen.queryByText(WHY)).not.toBeInTheDocument();
  });

  it('stays once the card is validated, and is absent from a card people wrote', () => {
    const { unmount } = detail({ stato: 'VALIDATA', validazione: votes(3) });
    expect(screen.getByRole('button', { name: 'Generata con l’IA' })).toBeInTheDocument();
    expect(screen.getByText(/3 favorevoli/)).toBeInTheDocument();
    unmount();
    detail({ generataConIa: false });
    expect(screen.queryByText('Generata con l’IA')).not.toBeInTheDocument();
  });

  it('is on the card under review from the question, the votes only after the answer', () => {
    const due: SchedaDiRipasso = { ...card, nuova: true, comunita: true, anteprima: { 1: 1, 2: 1, 3: 1, 4: 1 } };
    const props = { card: due, focusKey: 1, onOpenAnchor: vi.fn() };
    const { rerender } = render(<ReviewCard {...props} revealed={false} />);
    expect(screen.getByRole('button', { name: 'Generata con l’IA' })).toBeInTheDocument();
    expect(screen.queryByText(/validazioni/)).not.toBeInTheDocument();
    rerender(<ReviewCard {...props} revealed />);
    expect(screen.getByText(/1 di 2 validazioni/)).toBeInTheDocument();
  });
});
