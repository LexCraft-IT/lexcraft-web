import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DossierMeasuresSection } from './DossierMeasuresSection';
import { countsLine, layoutDossier } from './dossierLayout';
import type { DossierItem } from '../../../types';

const item = (id: string, data: object): DossierItem => ({ id, type: 'provvedimento', addedAt: 'x', data } as DossierItem);
const GARANTE = item('m1', {
  autorita: 'garante_privacy', numero: '112', data: '2023-03-30', docweb: 9870832, etichetta: 'copia vecchia',
});
const CONSOB = item('m2', { autorita: 'consob', tipo: 'delibera', numero: '23623', data: '2025-07-02', etichetta: 'x' });

describe('DossierMeasuresSection', () => {
  it('draws each measure by its recomputed citation, linked to its reading page, with a bin', () => {
    const onRemove = vi.fn();
    render(<MemoryRouter><DossierMeasuresSection measures={[GARANTE, CONSOB] as never} onRemove={onRemove} /></MemoryRouter>);
    expect(screen.getByRole('region', { name: /Prassi e autorità/ })).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Garante privacy, provv. 30 marzo 2023, n. 112 [doc. web n. 9870832]' });
    expect(link.getAttribute('href')).toBe('/provvedimenti/garante-privacy/doc-web/9870832');
    expect(screen.getByRole('link', { name: 'Consob, delibera 2 luglio 2025, n. 23623' }).getAttribute('href'))
      .toBe('/provvedimenti/consob/delibera/2025-07-02/23623');
    fireEvent.click(screen.getAllByRole('button', { name: 'Rimuovi provvedimento' })[1]);
    expect(onRemove).toHaveBeenCalledWith(CONSOB);
    // the citation says the day: no line under it repeats it
    expect(screen.queryByText('30 marzo 2023')).toBeNull();
  });

  it('opens the one saved of two measures with one number and day, and by the number when no web document is kept', () => {
    const twin = (id: string, docweb?: number) => item(id, { autorita: 'garante_privacy', numero: '112', data: '2023-03-30', docweb, etichetta: 'x' });
    render(<MemoryRouter><DossierMeasuresSection measures={[twin('a', 1), twin('b', 2), twin('c')] as never} onRemove={vi.fn()} /></MemoryRouter>);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/provvedimenti/garante-privacy/doc-web/1', '/provvedimenti/garante-privacy/doc-web/2', '/provvedimenti/garante-privacy/2023-03-30/112',
    ]);
  });

  it('draws nothing with no measure', () => {
    const { container } = render(<MemoryRouter><DossierMeasuresSection measures={[]} onRemove={vi.fn()} /></MemoryRouter>);
    expect(container.firstChild).toBeNull();
  });
});

describe('the dossier\'s layout and counts hold the measures apart', () => {
  it('lists them in their own block, never among the notes, and says so in the counts', () => {
    const layout = layoutDossier([GARANTE, CONSOB, { id: 'n', type: 'note', data: 'nota', addedAt: 'x' }]);
    expect(layout.measures.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(layout.notes.map((n) => n.id)).toEqual(['n']);
    expect(countsLine([GARANTE, CONSOB])).toContain('2 provvedimenti');
    expect(countsLine([GARANTE])).toContain('1 provvedimento');
    // a dossier of measures alone does not open with «0 fonti · 0 articoli»
    expect(countsLine([GARANTE, CONSOB])).toBe('2 provvedimenti');
  });
});
