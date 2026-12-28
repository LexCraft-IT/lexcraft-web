import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MeasureView } from './MeasureView';
import { appStore } from '../../../store/useAppStore';
import { dossierService } from '../../../services/dossierService';
import { parseMeasurePath } from '../../../utils/measureLabels';
import type { FetchMeasureAnswer, MeasureReference } from '../../../types/measures';

const REF: MeasureReference = { autorita: 'garante_privacy', numero: '112', anno: 2023 };

const FOUND: FetchMeasureAnswer = {
  esito: 'trovata',
  autorita: 'garante_privacy',
  identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' },
  attributi: { titolo: 'Ordinanza ingiunzione nei confronti di X', tipologia: 'Prescrizioni del Garante', docweb: 9870832, data: '2023-03-30' },
  testo: { testo: 'Registro dei provvedimenti n. 112 del 30 marzo 2023\n\nIL GARANTE\nPREMESSO che…\n\nTutto il resto.' },
  intestazione: 'VEDI ANCHE\n[doc. web n. 9870832]',
  fonte: { nome: 'Garante per la protezione dei dati personali', url: 'https://www.garanteprivacy.it/web/guest/home/docweb/-/docweb-display/docweb/9870832' },
};

function view(answer: FetchMeasureAnswer | null, reference: MeasureReference = REF) {
  const onRetry = vi.fn();
  const utils = render(<MemoryRouter><MeasureView answer={answer} reference={reference} onRetry={onRetry} /></MemoryRouter>);
  return { ...utils, onRetry };
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
});

describe('MeasureView', () => {
  it('says it is loading while there is no answer', () => {
    view(null);
    expect(screen.getByRole('status').textContent).toContain('Caricamento del provvedimento');
  });

  it('shows what the source says, the page\'s lines apart, the text as plain paragraphs and the source', () => {
    view(FOUND);
    expect(screen.getByText('Ordinanza ingiunzione nei confronti di X')).toBeTruthy();
    expect(screen.getByText('Prescrizioni del Garante')).toBeTruthy();
    // The day is the frontispiece's (`MeasurePage`), not said again in the details.
    expect(screen.queryByText(/Data del documento/)).toBeNull();
    // the lines above the text sit in a fold of their own, never among the paragraphs
    const fold = screen.getByText('Intestazione della pagina').closest('details')!;
    expect(fold.textContent).toContain('VEDI ANCHE');
    const paragraphs = [...document.querySelectorAll('article p')].filter((p) => !fold.contains(p)).map((p) => p.textContent);
    expect(paragraphs).toContain('Registro dei provvedimenti n. 112 del 30 marzo 2023');
    expect(paragraphs).toContain('IL GARANTE\nPREMESSO che…');
    expect(screen.getByText('Fonte: Garante per la protezione dei dati personali')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Apri sulla fonte/ });
    expect(link.getAttribute('href')).toContain('garanteprivacy.it');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it.each([
    ['silenzio', 'Il sito del Garante non ha ancora risposto: questa è la copia letta il 28 dicembre 2026.'],
    ['rifiuto', 'Il sito del Garante in questo momento non accetta richieste: questa è la copia letta il 28 dicembre 2026.'],
  ])('says over the text that it is a copy, why, and the day it was read in Rome (%s)', (copia, words) => {
    view({ ...FOUND, copia, letto_il: '2026-12-27T23:30:00+00:00' } as FetchMeasureAnswer);
    expect(screen.getByRole('alert').textContent).toBe(words);
    expect(screen.getByText('Registro dei provvedimenti n. 112 del 30 marzo 2023')).toBeTruthy();
  });

  it('a copy is added to a dossier as the text just read is: its details alone, and the source is not asked', async () => {
    const addItem = vi.spyOn(dossierService, 'addItem').mockResolvedValue({ id: 'srv' } as Awaited<ReturnType<typeof dossierService.addItem>>);
    const asked = vi.spyOn(globalThis, 'fetch');
    try {
      const sent = [];
      for (const answer of [FOUND, { ...FOUND, copia: 'rifiuto', letto_il: '2026-12-20T09:05:00+00:00' } as FetchMeasureAnswer]) {
        appStore.setState({ dossiers: [{ id: 'd1', title: 'Dossier di prova', createdAt: '2026-12-01T00:00:00Z', items: [] }] });
        const { unmount } = view(answer);
        fireEvent.click(screen.getByRole('button', { name: /Aggiungi al dossier/ }));
        fireEvent.click(await screen.findByRole('button', { name: /Dossier di prova/ }));
        expect(await screen.findByText('Aggiunto a «Dossier di prova»')).toBeTruthy();
        sent.push(addItem.mock.lastCall);
        unmount();
      }
      expect(sent[1]).toEqual(sent[0]);
      expect(JSON.stringify(sent[1])).not.toMatch(/PREMESSO|copia|letto_il/);
      expect(addItem).toHaveBeenCalledTimes(2);
      expect(asked.mock.calls.filter(([url]) => String(url).includes('fetch_measure'))).toEqual([]);
    } finally {
      addItem.mockRestore();
      asked.mockRestore();
    }
  });

  it('a copy whose day is not said is still a copy, and a text just read has no notice', () => {
    const { unmount } = view({ ...FOUND, copia: 'silenzio' } as FetchMeasureAnswer);
    expect(screen.getByRole('alert').textContent).toContain('questa è una copia letta in precedenza.');
    unmount();
    view({ ...FOUND, letto_il: '2026-12-28T09:05:00+00:00' } as FetchMeasureAnswer);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not say the day twice when the source\'s title says it', () => {
    view({ ...FOUND, attributi: { ...FOUND.attributi, titolo: 'Provvedimento del 30 marzo 2023' } } as FetchMeasureAnswer);
    // The frontispiece says the day (`MeasurePage`): a title that only repeats it is not drawn again.
    expect(screen.queryByText('Provvedimento del 30 marzo 2023')).toBeNull();
    expect(screen.queryByText(/Data del documento/)).toBeNull();
  });

  it('keeps a source\'s title that names its object, the day in it or not', () => {
    view({ ...FOUND, attributi: { ...FOUND.attributi, titolo: 'Ordinanza ingiunzione nei confronti di Alfa - 30 marzo 2023' } } as FetchMeasureAnswer);
    expect(screen.getByText('Ordinanza ingiunzione nei confronti di Alfa - 30 marzo 2023')).toBeTruthy();
  });

  it('never draws a link to a source that is not https', () => {
    view({ ...FOUND, fonte: { nome: 'Garante', url: 'javascript:alert(1)' } } as FetchMeasureAnswer);
    expect(screen.queryByRole('link', { name: /Apri sulla fonte/ })).toBeNull();
  });

  it('never draws a link to a site other than the two authorities\'', () => {
    view({ ...FOUND, fonte: { nome: 'Garante', url: 'https://www.garanteprivacy.it.example.org/x' } } as FetchMeasureAnswer);
    expect(screen.queryByRole('link', { name: /Apri sulla fonte/ })).toBeNull();
  });

  it('copies the citation with the web document number, and the link to that web document', async () => {
    view(FOUND);
    // In «Altre azioni» (R6).
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sul provvedimento' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copia citazione' }));
    await screen.findByText('Citazione copiata');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Garante privacy, provv. 30 marzo 2023, n. 112 [doc. web n. 9870832]');
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sul provvedimento' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copia collegamento' }));
    await screen.findByText('Collegamento copiato');
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(`${window.location.origin}/provvedimenti/garante-privacy/doc-web/9870832`);
  });

  it('a document with no identity is read, and says it cannot be added to a practice', () => {
    view({
      esito: 'trovata', autorita: 'garante_privacy', identita: null,
      attributi: { titolo: 'FAQ sul cookie wall' }, testo: { testo: 'Domanda\n\nRisposta' },
      fonte: { nome: 'Garante per la protezione dei dati personali' },
    });
    expect(screen.getByText(/non ha un numero né una data/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Copia collegamento/ })).toBeNull();
  });

  it('offers «Aggiungi al dossier» only for a measure that has an identity', () => {
    const { unmount } = view(FOUND);
    expect(screen.getByRole('button', { name: /Aggiungi al dossier/ })).toBeTruthy();
    unmount();
    view({ esito: 'trovata', autorita: 'garante_privacy', identita: null, attributi: {}, testo: { testo: 'x' }, fonte: {} });
    expect(screen.queryByRole('button', { name: /Aggiungi al dossier/ })).toBeNull();
  });

  it('a measure found without text says so', () => {
    view({ ...FOUND, testo: { testo: '  ' } } as FetchMeasureAnswer);
    expect(screen.getByRole('alert').textContent).toContain('non mostra il testo');
  });

  it('lists the candidates of an ambiguous reference, each as a link to its page', () => {
    view({
      esito: 'ambigua',
      candidati: [
        { identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' }, attributi: { docweb: 1 } },
        { identita: null, attributi: { docweb: 2, titolo: 'Senza numero' } },
      ],
    });
    expect(screen.getByRole('alert').textContent).toContain('più provvedimenti');
    expect(screen.getByRole('link', { name: 'Garante privacy, provv. 30 marzo 2023, n. 112 [doc. web n. 1]' }).getAttribute('href'))
      .toBe('/provvedimenti/garante-privacy/doc-web/1');
    expect(screen.getByRole('link', { name: 'Garante privacy: Senza numero' }).getAttribute('href'))
      .toBe('/provvedimenti/garante-privacy/doc-web/2');
  });

  it('two measures with one number and day are two links, each to a page that asks for that one', () => {
    const identita = { autorita: 'garante_privacy' as const, numero: '112', data: '2023-03-30' };
    view({ esito: 'ambigua', candidati: [{ identita, attributi: { docweb: 1 } }, { identita, attributi: { docweb: 2 } }] });
    const asked = screen.getAllByRole('link').map((a) => parseMeasurePath(a.getAttribute('href')!));
    expect(asked).toEqual([{ autorita: 'garante_privacy', docweb: 1 }, { autorita: 'garante_privacy', docweb: 2 }]);
  });

  it.each([
    ['inesistente', /Nessun provvedimento n\. 112 del 2023 .*controlla il numero/],
    ['non_disponibile', /La fonte non mostra n\. 112 del 2023 .*spostato o pubblicato solo come file/],
    ['non_verificabile', /non esclude che esista/],
  ] as const)('not found (%s) says why, and never that it does not exist unless the source says so', (motivo, words) => {
    view({ esito: 'non_trovata', motivo });
    expect(screen.getByRole('alert').textContent).toMatch(words);
  });

  it('a numbered act of CONSOB that is listed and has no page exists: the reference is not doubted', () => {
    view({ esito: 'non_trovata', motivo: 'non_disponibile' }, { autorita: 'consob', tipo: 'delibera', numero: '23623' });
    const said = screen.getByRole('alert').textContent;
    expect(said).toContain('Il Bollettino della Consob elenca delibera n. 23623, ma non ne mostra il testo');
    expect(said).not.toMatch(/non è esatto/);
  });

  it('a web document the source does not show is never said to exist: the number may be unknown to it', () => {
    view({ esito: 'non_trovata', motivo: 'non_disponibile' }, { autorita: 'garante_privacy', docweb: 1 });
    const said = screen.getByRole('alert').textContent;
    expect(said).toContain('La fonte non mostra doc. web n. 1 (Garante privacy)');
    expect(said).not.toMatch(/esiste/);
  });

  it('blames our own failures on no authority, and offers «Riprova»', () => {
    const { onRetry, unmount } = view({ esito: 'fonte_non_raggiungibile', fonte: 'quota' });
    expect(screen.getByRole('alert').textContent).toContain('limite di richieste');
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    unmount();
    view({ esito: 'fonte_non_raggiungibile', fonte: 'garante_privacy' });
    expect(screen.getByRole('alert').textContent).toContain('Il sito del Garante privacy non risponde');
  });

  it('an unexpected error and a refused request have their own words', () => {
    const { unmount } = view({ esito: 'errore_interno' });
    expect(screen.getByRole('alert').textContent).toContain('Errore imprevisto');
    unmount();
    view({ esito: 'richiesta_non_valida', errori: { numero: 'numero non valido' } });
    expect(screen.getByRole('alert').textContent).toContain('numero non valido');
  });
});
