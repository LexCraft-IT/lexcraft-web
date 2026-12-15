import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { DecisionSearchHit, SearchDecisionsAnswer } from '../../../../types/decisions';

const search = vi.fn<(...a: unknown[]) => Promise<SearchDecisionsAnswer>>();
vi.mock('../../../../utils/decisionSearchCache', () => ({ searchDecisionsCached: (...a: unknown[]) => search(...a), clearDecisionSearchCache: () => {} }));

import { CaseLawPreview, PREVIEW_DELAY_MS } from './CaseLawPreview';
import { forgetCaseLawPreviews } from './caseLawPreviewMemory';

const NORMA = { tipo_atto: 'codice civile', numero_articolo: '2043' } as never;
const hit = (numero: number): DecisionSearchHit => ({
  identita: { corte: 'cassazione', archivio: 'civile', numero, anno: 2024 },
  attributi: { sezione: '3', tipo: 'ordinanza', data_deposito: '2024-04-22' },
  trovata: 'indice', frammento: null,
});
const FOUND: SearchDecisionsAnswer = {
  esito: 'risultati', totale: 42, pagina: 1, modo: 'indice', archivio: null, archivio_dal: null,
  decisioni: [hit(1), hit(2), hit(3), hit(4)],
};
const show = (props: Partial<Parameters<typeof CaseLawPreview>[0]> = {}) => render(
  <MemoryRouter>
    <CaseLawPreview norma={NORMA} articleKey="urn:2043" active onOpenAll={vi.fn()} fallback={<p>Cerca le decisioni</p>} {...props} />
  </MemoryRouter>,
);

beforeEach(() => { vi.useFakeTimers(); search.mockReset(); forgetCaseLawPreviews(); });
afterEach(() => { vi.useRealTimers(); });

describe('CaseLawPreview (R3, G-810)', () => {
  it('asks after a second of reading, then shows the first three and «Tutte le N»', async () => {
    search.mockResolvedValue(FOUND);
    const onOpenAll = vi.fn();
    show({ onOpenAll });
    expect(screen.getByText('Cerca le decisioni')).toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    // The index's own first page, argument for argument: its cache key, so opening the index asks nothing again.
    expect(search).toHaveBeenCalledWith({ norma: { tipo_atto: 'codice civile', numero_articolo: '2043' } }, 1, 'indice');
    const list = screen.getByRole('list', { name: 'Le prime decisioni che citano l’articolo' });
    expect(list.querySelectorAll('li')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Tutte le 42' }));
    expect(onOpenAll).toHaveBeenCalled();
  });

  it('a page leafed through asks nothing, nor a closed voice', async () => {
    search.mockResolvedValue(FOUND);
    const { unmount } = show();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS - 1); });
    unmount();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    show({ active: false });
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS * 2); });
    expect(search).not.toHaveBeenCalled();
  });

  it('read again in the session, the article shows them at once', async () => {
    search.mockResolvedValue(FOUND);
    const first = show();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    first.unmount();
    show();
    await act(async () => {});
    expect(screen.getByRole('list', { name: 'Le prime decisioni che citano l’articolo' })).toBeInTheDocument();
  });

  it('with none in the index the voice says so and keeps the command that opens it', async () => {
    search.mockResolvedValue({ ...FOUND, totale: 0, decisioni: [] } as SearchDecisionsAnswer);
    show();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    expect(screen.getByText('Nell’indice della Cassazione nessuna decisione cita l’articolo.')).toBeInTheDocument();
    expect(screen.getByText('Cerca le decisioni')).toBeInTheDocument();
  });

  it('remounted (the index closed again), it draws the first three at once, never the command in between', async () => {
    search.mockResolvedValue(FOUND);
    const first = show();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    first.unmount();
    show();
    expect(screen.getByRole('list', { name: 'Le prime decisioni che citano l’articolo' })).toBeInTheDocument();
    expect(screen.queryByText('Cerca le decisioni')).toBeNull();
  });

  it('the court not answering, the voice keeps its command', async () => {
    search.mockResolvedValue({ esito: 'fonte_non_raggiungibile', fonte: 'cassazione' });
    show();
    await act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });
    expect(screen.getByText('Cerca le decisioni')).toBeInTheDocument();
  });
});
