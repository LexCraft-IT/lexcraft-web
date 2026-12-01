// Banco (Luca 28-11): in the panel's «Giurisprudenza» a decision's name opens the decision in the tab, with «‹ Indietro».
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { NormaVisitata } from '../../../types';
import type { FetchDecisionAnswer, SearchDecisionsAnswer } from '../../../types/decisions';

vi.mock('../../../services/decisionSearchService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/decisionSearchService')>()),
  searchDecisions: vi.fn(),
}));
const fetchDecision = vi.fn();
vi.mock('../../../services/decisionService', () => ({ fetchDecision: (...a: unknown[]) => fetchDecision(...a) }));
vi.mock('../rassegne/RassegnePanel', () => ({ RassegnePanel: () => null }));
vi.mock('../dossier/AddToDossierPopover', () => ({ AddToDossierPopover: () => null }));
import { searchDecisions } from '../../../services/decisionSearchService';
import { clearDecisionCache } from '../../../utils/decisionFetchCache';
import { clearDecisionSearchCache } from '../../../utils/decisionSearchCache';
import { CaseLawSection } from './CaseLawSection';
import { CaseLawReading } from './caseLaw/caseLawReader';

const NORMA: NormaVisitata = {
  tipo_atto: 'codice civile', numero_articolo: '2043', data: '1942-03-16', numero_atto: '262',
  urn: 'urn:nir:stato:regio.decreto:1942-03-16;262:2~art2043',
};
const IDENTITY = { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 24908, anno: 2026 };
const PAGE: SearchDecisionsAnswer = {
  esito: 'risultati', totale: 1, pagina: 1, modo: 'indice', archivio: 'civile', archivio_dal: '2021-01-04',
  decisioni: [{ identita: IDENTITY, attributi: {}, trovata: 'indice', frammento: null }],
};
const FOUND: FetchDecisionAnswer = {
  esito: 'trovata', identita: IDENTITY, attributi: { sezione: '3', tipo: 'sentenza', data_deposito: '2026-03-12' },
  testo: { motivazione: 'RITENUTO IN FATTO che la domanda' }, fonte: { nome: 'Corte di cassazione' }, avvisi: [],
};

beforeEach(() => {
  vi.mocked(searchDecisions).mockReset().mockResolvedValue(PAGE);
  fetchDecision.mockReset().mockResolvedValue(FOUND);
  clearDecisionCache();
  clearDecisionSearchCache();
  window.sessionStorage.clear();
});

describe('«Giurisprudenza» in the panel: a decision read in the tab', () => {
  it('opens the decision in the tab on a click of its name, and «Indietro» brings the list back', async () => {
    render(<MemoryRouter><CaseLawSection embedded norma={NORMA} articleUrn={NORMA.urn} tabId="tab-1" /></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Cerca nell’archivio della Cassazione' }));
    const name = await screen.findByRole('button', { name: 'Cass. civ., n. 24908/2026' });
    await userEvent.click(name);

    const reading = screen.getByRole('region', { name: 'Cass. civ., n. 24908/2026' });
    expect(await screen.findByText(/RITENUTO IN FATTO/)).toBeInTheDocument();
    expect(reading).toContainElement(screen.getByText(/RITENUTO IN FATTO/));
    expect(screen.getByRole('button', { name: 'Indietro' })).toHaveFocus();
    // the list waits, hidden, not gone
    expect(document.querySelector('[data-spike-caselaw-body]')).toHaveAttribute('hidden');

    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.queryByRole('region', { name: 'Cass. civ., n. 24908/2026' })).toBeNull();
    expect(document.querySelector('[data-spike-caselaw-body]')).not.toHaveAttribute('hidden');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cass. civ., n. 24908/2026' })).toHaveFocus());
  });

  it('a decision our reader cannot load shows its estremi, its text and the link out', async () => {
    const back = vi.fn();
    render(
      <MemoryRouter>
        <CaseLawReading
          onBack={back}
          item={{
            label: 'Corte giust. UE, C-829/24', decision: null, date: '2026-01-15', when: '15 gennaio 2026', detail: 'ECLI:EU:C:2026:1',
            badges: ['Ordinanza'], source: 'EUR-Lex', externalHref: 'https://eur-lex.europa.eu/legal-content/IT/TXT/?uri=CELEX:62024CO0829', text: 'La massima.',
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('ECLI:EU:C:2026:1')).toBeInTheDocument();
    expect(screen.getByText('Ordinanza')).toBeInTheDocument();
    expect(screen.getByText('La massima.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Apri sulla fonte/ })).toHaveAttribute('href', expect.stringContaining('eur-lex'));
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(back).toHaveBeenCalledOnce();
  });
});
