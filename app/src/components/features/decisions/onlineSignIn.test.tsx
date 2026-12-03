import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// The surfaces that read the public sources in the desktop app, not yet signed in to LexCraft online (G-659): the
// panel stands where the error was. The app already looks signed in here, so the panel offers «Riprova» by hand.
vi.mock('../../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localOnline')>()),
  getOnlineState: async () => ({ available: true, signedIn: true, glosse: false }),
  requestOnlineSignIn: async () => undefined,
}));
vi.mock('../../../services/decisionSearchService');
vi.mock('../../../services/euCaseLawService');
vi.mock('../../../utils/decisionFetchCache', () => ({ fetchDecisionCached: () => Promise.resolve({ esito: 'non_trovata', motivo: 'inesistente' }) }));

import { searchDecisions } from '../../../services/decisionSearchService';
import { searchEuCaseLaw } from '../../../services/euCaseLawService';
import { ONLINE_SIGN_IN_FONTE } from '../../../services/localOnline';
import { DecisionView } from './DecisionView';
import { DecisionResultList } from './DecisionResultList';
import { EuCaseLawBlock } from './EuCaseLawBlock';
import { DecisionPreviewContent } from '../../ui/DecisionPreviewPopup';
import { CaseLawFiltersContext } from '../search/caseLaw/caseLawFiltersContext';
import { NO_FILTERS } from '../search/caseLaw/caseLawFilter';
import { clearDecisionSearchCache } from '../../../utils/decisionSearchCache';

const ANSWER = { esito: 'fonte_non_raggiungibile' as const, fonte: ONLINE_SIGN_IN_FONTE };
const REF = { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 99999, anno: 2024 };
const panel = () => screen.findByRole('region', { name: 'Collega LexCraft online' });

beforeEach(() => {
  vi.mocked(searchDecisions).mockReset();
  vi.mocked(searchEuCaseLaw).mockReset();
  clearDecisionSearchCache();
});

describe('the panel in place of the error, where a source is read', () => {
  it('a decision: the panel, and «Riprova» reads it again', async () => {
    const onRetry = vi.fn();
    render(<DecisionView answer={ANSWER} reference={REF} onRetry={onRetry} onChooseCandidate={vi.fn()} onOpenPalette={vi.fn()} />);
    await panel();
    expect(screen.queryByText(/non risponde/)).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('a search of decisions: the panel, and «Riprova» searches again', async () => {
    vi.mocked(searchDecisions).mockResolvedValue(ANSWER);
    render(
      <MemoryRouter>
        <CaseLawFiltersContext.Provider value={{ filters: NO_FILTERS, setFilters: vi.fn(), reportYears: vi.fn() } as never}>
          <DecisionResultList query={{ norma: { tipo_atto: 'codice civile', numero_articolo: '2043' }, normaLabel: 'art. 2043 c.c.' }} />
        </CaseLawFiltersContext.Provider>
      </MemoryRouter>,
    );
    await panel();
    expect(screen.queryByText(/non risponde/)).toBeNull();
    expect(searchDecisions).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    await screen.findByRole('region', { name: 'Collega LexCraft online' });
    expect(searchDecisions).toHaveBeenCalledTimes(2);
  });

  it('the Union\'s case law: the panel, and «Riprova» searches again', async () => {
    vi.mocked(searchEuCaseLaw).mockResolvedValue(ANSWER);
    render(
      <MemoryRouter>
        <EuCaseLawBlock norma={{ tipo_atto: 'regolamento ue', data: '2016', numero_atto: '679', numero_articolo: '6' }} />
      </MemoryRouter>,
    );
    await panel();
    expect(searchEuCaseLaw).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    await screen.findByRole('region', { name: 'Collega LexCraft online' });
    expect(searchEuCaseLaw).toHaveBeenCalledTimes(2);
  });

  it('a decision\'s hover preview, which has nothing to press: a plain line that points to «Collega»', () => {
    render(<DecisionPreviewContent isLoading={false} error={null} reference={REF} answer={ANSWER} />);
    expect(screen.getByText(/collega LexCraft al tuo account.*«Collega» nella ricerca/)).toBeInTheDocument();
    expect(screen.queryByText('La fonte non è raggiungibile in questo momento.')).toBeNull();
  });
});
