import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const fetchMeasure = vi.fn();
vi.mock('../../../services/measureService', () => ({ fetchMeasure: (...args: unknown[]) => fetchMeasure(...args) }));

import { MeasurePage } from './MeasurePage';

function page(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="provvedimenti/*" element={<MeasurePage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => fetchMeasure.mockReset());

describe('MeasurePage', () => {
  it('asks the route for the reference the address names, and titles the page with the citation', async () => {
    fetchMeasure.mockResolvedValue({
      esito: 'trovata', autorita: 'consob',
      identita: { autorita: 'consob', tipo: 'delibera', numero: '23623', data: '2025-07-02' },
      attributi: { titolo: 'Delibera n. 23623' }, testo: { testo: 'Testo della delibera' }, fonte: { nome: 'Consob' },
    });
    page('/provvedimenti/consob/delibera/23623');
    expect(fetchMeasure).toHaveBeenCalledWith({ autorita: 'consob', tipo: 'delibera', numero: '23623' });
    // The frontispiece (R6): the authority small over the measure's own name, its day under it.
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Consob Delibera n. 23623');
    expect(screen.getByText('del 2 luglio 2025')).toBeTruthy();
    expect(screen.getByText('Testo della delibera')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Prassi e autorità' }).getAttribute('href')).toBe('/provvedimenti');
    // T213: nothing beside it, the text is as wide as the page's commands and heading (the wide measure), not a
    // narrower column inside them.
    const text = screen.getByText('Testo della delibera');
    expect(text.closest('[data-page-width]')).toHaveAttribute('data-page-width', 'source');
    // From `md`: on a phone it keeps the reading measure (no change there).
    expect(text.parentElement).toHaveClass('max-w-reading', 'md:max-w-none');
  });

  it('reads a document with no number by what opens it', async () => {
    fetchMeasure.mockResolvedValue({ esito: 'non_trovata', motivo: 'non_disponibile' });
    page('/provvedimenti/garante-privacy/doc-web/1712680');
    expect(fetchMeasure).toHaveBeenCalledWith({ autorita: 'garante_privacy', docweb: 1712680 });
    expect((await screen.findByRole('alert')).textContent).toContain('doc. web n. 1712680');
  });

  it('an address that names no measure asks nothing and says so', () => {
    page('/provvedimenti/garante-privacy/abc');
    expect(fetchMeasure).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('non indica un provvedimento leggibile');
  });

  it('a network failure is a source that does not answer, never «not found»', async () => {
    fetchMeasure.mockRejectedValueOnce(new TypeError('offline'));
    page('/provvedimenti/garante-privacy/2023-03-30/112');
    expect((await screen.findByRole('alert')).textContent).toContain('Il server non ha risposto');
  });
});
