import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { SearchMeasuresAnswer } from '../../../types/measures';

const searchMeasures = vi.fn();
vi.mock('../../../services/measureService', () => ({ searchMeasures: (...args: unknown[]) => searchMeasures(...args) }));

import { AuthoritiesPage } from './AuthoritiesPage';
import { resultAddress } from '../../../utils/measureDisplay';

const GARANTE_PAGE: SearchMeasuresAnswer = {
  esito: 'risultati', autorita: 'garante_privacy', pagina: 1, per_pagina: 10, totale: 23,
  risultati: [
    { docweb: 9870832, titolo: 'Ordinanza ingiunzione nei confronti di X', data: '2023-03-30', tipologia: 'Prescrizioni del Garante', estratto: 'Il Garante…' },
    { docweb: 9759745, titolo: 'Blocco del trattamento', data: '2022-04-01' },
    { docweb: 9900001, titolo: 'Provvedimento del 25 novembre 2026', data: '2026-11-25', tipologia: 'Ordinanza ingiunzione o revoca' },
  ],
  tipi: [
    { id: '10', nome: 'Provvedimenti (tutti i tipi)' },
    { id: '11', nome: 'Linee guida', sotto: '10' },
  ],
};

function page() {
  return render(<MemoryRouter><AuthoritiesPage /></MemoryRouter>);
}

beforeEach(() => searchMeasures.mockReset());

describe('AuthoritiesPage', () => {
  it('asks nothing until the user searches, and says so', () => {
    page();
    expect(searchMeasures).not.toHaveBeenCalled();
    expect(screen.getByText(/premi «Cerca»/)).toBeTruthy();
  });

  it('searches the authority chosen with the words, and lists what comes, each opening in the reader', async () => {
    searchMeasures.mockResolvedValue(GARANTE_PAGE);
    page();
    fireEvent.change(screen.getByLabelText('Parole'), { target: { value: 'videosorveglianza' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(await screen.findByRole('link', { name: 'Ordinanza ingiunzione nei confronti di X' })).toBeTruthy();
    expect(searchMeasures).toHaveBeenCalledWith({ autorita: 'garante_privacy', q: 'videosorveglianza', tipo: '', dal: '', al: '', pagina: 1 });
    expect(screen.getByRole('link', { name: 'Blocco del trattamento' }).getAttribute('href')).toBe('/provvedimenti/garante-privacy/doc-web/9759745');
    expect(screen.getByText('23 risultati, pagina 1 di 3')).toBeTruthy();
    // two of the same day are told apart by the web document number, and a day the title says is not said again
    expect(screen.getByText('Prescrizioni del Garante · 30 marzo 2023 · doc. web n. 9870832')).toBeTruthy();
    expect(screen.getByText('Ordinanza ingiunzione o revoca · doc. web n. 9900001')).toBeTruthy();
    // the kinds the authority's list offers come with the first page
    expect((screen.getByLabelText('Tipo') as HTMLSelectElement).options.length).toBe(2);
  });

  it('turns the page with the same search, and the next of the last is not offered', async () => {
    searchMeasures.mockResolvedValue(GARANTE_PAGE);
    page();
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    await screen.findByRole('link', { name: 'Blocco del trattamento' });
    searchMeasures.mockResolvedValue({ ...GARANTE_PAGE, pagina: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Pagina successiva' }));
    await waitFor(() => expect(searchMeasures).toHaveBeenLastCalledWith(expect.objectContaining({ pagina: 2 })));
    searchMeasures.mockResolvedValue({ ...GARANTE_PAGE, pagina: 3 });
    fireEvent.click(await screen.findByRole('button', { name: 'Pagina successiva' }));
    await waitFor(() => expect(screen.getByText('23 risultati, pagina 3 di 3')).toBeTruthy());
    expect((screen.getByRole('button', { name: 'Pagina successiva' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('changing authority forgets the kinds and the days and searches the other site', async () => {
    searchMeasures.mockResolvedValue(GARANTE_PAGE);
    page();
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    await screen.findByLabelText('Tipo');
    fireEvent.change(screen.getByLabelText('Dal'), { target: { value: '2023-01-01' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Consob' }));
    expect(screen.queryByLabelText('Tipo')).toBeNull();
    expect((screen.getByLabelText('Dal') as HTMLInputElement).value).toBe('');
    searchMeasures.mockResolvedValue({ esito: 'risultati', autorita: 'consob', pagina: 1, per_pagina: 50, risultati: [], tipi: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(await screen.findByText('Nessun risultato con questi criteri.')).toBeTruthy();
    expect(searchMeasures).toHaveBeenLastCalledWith(expect.objectContaining({ autorita: 'consob' }));
  });

  it('refuses a first day after the last one without asking', () => {
    page();
    fireEvent.change(screen.getByLabelText('Dal'), { target: { value: '2024-01-01' } });
    fireEvent.change(screen.getByLabelText('Al'), { target: { value: '2023-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(screen.getByText('La data iniziale non può seguire quella finale.')).toBeTruthy();
    expect(searchMeasures).not.toHaveBeenCalled();
  });

  it('says a source that does not answer in the page\'s words, and «Riprova» asks the same again', async () => {
    searchMeasures.mockResolvedValueOnce({ esito: 'fonte_non_raggiungibile', fonte: 'garante_privacy' });
    page();
    fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect((await screen.findByRole('alert')).textContent).toContain('non risponde');
    searchMeasures.mockResolvedValueOnce(GARANTE_PAGE);
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await screen.findByRole('link', { name: 'Blocco del trattamento' });
    expect(searchMeasures).toHaveBeenCalledTimes(2);
  });
});

describe('resultAddress', () => {
  it('opens a Garante result by its web document number', () => {
    expect(resultAddress('garante_privacy', { titolo: 't', docweb: 5 })).toBe('/provvedimenti/garante-privacy/doc-web/5');
  });
  it('opens a CONSOB result by its page, else by its identity, else not at all', () => {
    expect(resultAddress('consob', { titolo: 't', pagina: 'delibera-n-23623' })).toBe('/provvedimenti/consob/pagina/delibera-n-23623');
    expect(resultAddress('consob', { titolo: 't', identita: { autorita: 'consob', tipo: 'delibera', numero: '23623', data: '2025-07-02' } }))
      .toBe('/provvedimenti/consob/delibera/2025-07-02/23623');
    expect(resultAddress('consob', { titolo: 't' })).toBeNull();
  });
});
