import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RassegneVolumesPage } from '../RassegneVolumesPage';
import { clearRassegneCache } from '../useRassegne';
import { RassegneError } from '../../../../services/rassegneService';
import type { RassegnaCapitoloResponse, RassegnaIndiceResponse, RassegnaVolume } from '../types';

const fetchRassegneVolumi = vi.fn();
const fetchRassegnaIndice = vi.fn();
const fetchRassegnaCapitolo = vi.fn();
vi.mock('../../../../services/rassegneService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/rassegneService')>()),
  fetchRassegneVolumi: (...args: unknown[]) => fetchRassegneVolumi(...args),
  fetchRassegnaIndice: (...args: unknown[]) => fetchRassegnaIndice(...args),
  fetchRassegnaCapitolo: (...args: unknown[]) => fetchRassegnaCapitolo(...args),
}));

const triggerSearch = vi.fn();
vi.mock('../../../../store/useAppStore', () => ({
  useAppStore: (select: (state: { triggerSearch: typeof triggerSearch }) => unknown) => select({ triggerSearch }),
}));

const N = 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:';
const CC_2043 = `${N}regio.decreto:1942-03-16;262:2~art2043`;
const L_241 = `${N}legge:1990-08-07;241`;

/** Invented volumes and passages: no text of the reviews enters the repository. */
const volume = (id: number, anno: number, archivio: string, numero: number | null, passi = 6): RassegnaVolume => ({
  id, anno, archivio, numero, passi,
  titolo: `Massimario ${anno} ${archivio === 'misto' ? 'CIVILE E PENALE' : archivio.toUpperCase()}${numero ? ` Vol. ${numero}` : ''}`,
});

const VOLUMES = [volume(9001, 2024, 'civile', 1, 1325), volume(9003, 2024, 'penale', 1), volume(9004, 2019, 'misto', null)];

const INDEX: RassegnaIndiceResponse = {
  volume: VOLUMES[0],
  parti: [
    { nome: 'PARTE PRIMA', titolo: 'I DIRITTI', capitoli: [{
      id: 9101, nome: 'CAPITOLO I', titolo: 'LA RESPONSABILITÀ', autori: ['Anna Rossi', 'Bruno Verdi'], passi: 4,
      sezioni: [{ id: 9111, numero: '1', titolo: 'Il danno.', passi: 2 }, { id: 9112, numero: '1.1', titolo: 'Il nesso.', passi: 2 }],
    }] },
    // a section outside any chapter and any part
    { nome: null, titolo: null, capitoli: [{
      id: null, nome: '', titolo: '', autori: [], passi: 1,
      sezioni: [{ id: 9201, numero: 'PREMESSA', titolo: '', passi: 1 }],
    }] },
  ],
};

const CHAPTER: RassegnaCapitoloResponse = {
  volume: { id: 9001, anno: 2024, archivio: 'civile', numero: 1, titolo: 'Massimario 2024 CIVILE Vol. 1' },
  archivio: 'civile',
  parte: { nome: 'PARTE PRIMA', titolo: 'I DIRITTI' },
  capitolo: { id: 9101, nome: 'CAPITOLO I', titolo: 'LA RESPONSABILITÀ', autori: ['Anna Rossi', 'Bruno Verdi'] },
  sezioni: [
    { id: 9111, numero: '1', titolo: 'Il danno.', url: 'https://example.invalid/rassegne/9111', items: [
      {
        id: 'massimario|9001|9111|0',
        // characters a renderer must not touch: two spaces, a no-break space, «<<» as text, an entity as text
        testo: 'Il danno  ingiusto (art. 2043) <<non>> si presume &apos; mai.',
        articoli: [{ urn: CC_2043, citazione: 'art. 2043 cod. civ.' }, { urn: L_241, citazione: 'legge n. 241 del 1990' }],
        pronunce: [{ key: 'cassazione:civile:1234:2024', corte: 'cassazione', archivio: 'civile', numero: 1234, anno: 2024, sezione: 'U', rv: ['670001-01'] }],
      },
      { id: 'massimario|9001|9111|1', testo: 'Secondo passo.', articoli: [], pronunce: [] },
    ] },
    { id: 9112, numero: '1.1', titolo: 'Il nesso.', url: 'https://example.invalid/rassegne/9112', items: [
      { id: 'massimario|9001|9112|0', testo: 'Il nesso causale resta fermo.', articoli: [], pronunce: [] },
    ] },
  ],
  passi: 3,
  precedente: null,
  successivo: { sezione: 9121, tipo: 'capitolo', nome: 'CAPITOLO II', titolo: 'LA RISOLUZIONE' },
  fonte: 'Ufficio del Massimario',
};

/** The reader's page, where an article opens: here a way back. */
function Reader() {
  const navigate = useNavigate();
  // bare-button: a stand-in for the reader's page, in a test.
  return <button type="button" onClick={() => navigate(-1)}>Torna indietro</button>;
}

function open(entry: string | { pathname: string; state: unknown }) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/" element={<Reader />} />
        <Route path="/rassegne" element={<p>La ricerca</p>} />
        <Route path="/rassegne/volumi" element={<RassegneVolumesPage />} />
        <Route path="/rassegne/volumi/:volume" element={<RassegneVolumesPage />} />
        <Route path="/rassegne/volumi/:volume/:sezione" element={<RassegneVolumesPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearRassegneCache();
  fetchRassegneVolumi.mockReset();
  fetchRassegnaIndice.mockReset();
  fetchRassegnaCapitolo.mockReset();
  triggerSearch.mockReset();
});

describe('«Volumi»: the volumes by year', () => {
  it('lists every volume under its year, each opening its index', async () => {
    fetchRassegneVolumi.mockResolvedValue({ volumi: VOLUMES });
    open('/rassegne/volumi');
    expect(screen.getByRole('heading', { level: 1, name: 'Rassegne' })).toBeInTheDocument();
    expect(screen.getByText('Carico i volumi…')).toBeInTheDocument();
    expect(await screen.findByText(/3 volumi, dal 2019 al 2024/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['2024', '2019']);
    const year = screen.getByRole('region', { name: '2024' });
    const links = within(year).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['Rassegna civile · vol. 11.325 passi', 'Rassegna penale · vol. 16 passi']);
    expect(links[0]).toHaveAttribute('href', '/rassegne/volumi/9001');
    expect(within(screen.getByRole('region', { name: '2019' })).getByRole('link')).toHaveTextContent('Rassegna civile e penale');
    // the two views of the page, as links
    const views = screen.getByRole('navigation', { name: 'Viste delle rassegne' });
    expect(within(views).getByRole('link', { name: 'Volumi' })).toHaveAttribute('aria-current', 'page');
    expect(within(views).getByRole('link', { name: 'Cerca' })).toHaveAttribute('href', '/rassegne');
  });

  it('counts one volume, or the volumes of one year, in plain words', async () => {
    fetchRassegneVolumi.mockResolvedValueOnce({ volumi: [VOLUMES[0]] });
    const one = open('/rassegne/volumi');
    expect(await screen.findByText(/^1 volume, del 2024\./)).toBeInTheDocument();
    one.unmount();
    clearRassegneCache();
    fetchRassegneVolumi.mockResolvedValueOnce({ volumi: VOLUMES.slice(0, 2) });
    open('/rassegne/volumi');
    expect(await screen.findByText(/^2 volumi, del 2024\./)).toBeInTheDocument();
  });

  it('says when no store is built, and when the API has no such route yet', async () => {
    fetchRassegneVolumi.mockResolvedValueOnce({ volumi: [] });
    const first = open('/rassegne/volumi');
    expect(await screen.findByText('Le rassegne non sono ancora caricate su questa installazione.')).toBeInTheDocument();
    first.unmount();
    clearRassegneCache();
    fetchRassegneVolumi.mockRejectedValueOnce(new RassegneError(404));
    open('/rassegne/volumi');
    expect(await screen.findByText('I volumi non sono ancora disponibili su questa installazione.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull();
  });

  it('a failure offers «Riprova», which asks again; the quota has its own line', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchRassegneVolumi.mockRejectedValueOnce(new RassegneError(503)).mockRejectedValueOnce(new RassegneError(429)).mockResolvedValueOnce({ volumi: VOLUMES });
    open('/rassegne/volumi');
    expect(await screen.findByText('Le rassegne non sono disponibili al momento.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Hai fatto molte richieste in poco tempo: riprova tra qualche minuto.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText(/3 volumi/)).toBeInTheDocument();
    expect(fetchRassegneVolumi).toHaveBeenCalledTimes(3);
    quiet.mockRestore();
  });
});

describe('«Volumi»: a volume\'s index', () => {
  it('draws the parts, the chapters with their authors and each chapter\'s paragraphs, every line a way in', async () => {
    fetchRassegnaIndice.mockResolvedValue(INDEX);
    open('/rassegne/volumi/9001');
    expect(await screen.findByRole('heading', { level: 2, name: 'Rassegna civile 2024 · vol. 1' })).toBeInTheDocument();
    expect(fetchRassegnaIndice).toHaveBeenCalledWith(9001);
    expect(screen.getByText('Massimario 2024 CIVILE Vol. 1 · 1.325 passi')).toBeInTheDocument();
    const part = screen.getByRole('region', { name: 'PARTE PRIMA · I DIRITTI' });
    expect(within(part).getByRole('link', { name: 'CAPITOLO I · LA RESPONSABILITÀ' })).toHaveAttribute('href', '/rassegne/volumi/9001/9111');
    expect(within(part).getByText(/di Anna Rossi, Bruno Verdi/)).toBeInTheDocument();
    expect(within(part).getByRole('link', { name: '§ 1.1 Il nesso.' })).toHaveAttribute('href', '/rassegne/volumi/9001/9112');
    // what sits outside any part and any chapter: its own line, no chapter over it
    const loose = screen.getByRole('region', { name: 'Fuori dalle parti' });
    expect(within(loose).getAllByRole('link').map((a) => a.textContent)).toEqual(['PREMESSA']);
    expect(screen.getByRole('link', { name: 'Tutti i volumi' })).toHaveAttribute('href', '/rassegne/volumi');
  });

  it('says when the volume is not among those loaded', async () => {
    fetchRassegnaIndice.mockRejectedValue(new RassegneError(404));
    open('/rassegne/volumi/9009');
    expect(await screen.findByText('Questo volume non è tra quelli caricati.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tutti i volumi' })).toBeInTheDocument();
  });

  it('asks nothing for an address that is not made of numbers', () => {
    open('/rassegne/volumi/novantasei');
    expect(screen.getByText('Questo indirizzo non porta a un volume.')).toBeInTheDocument();
    expect(fetchRassegnaIndice).not.toHaveBeenCalled();
  });
});

describe('«Volumi»: a chapter, whole', () => {
  it('draws where it sits, each paragraph as a heading and each passage as it is stored, character for character', async () => {
    fetchRassegnaCapitolo.mockResolvedValue(CHAPTER);
    open('/rassegne/volumi/9001/9111');
    const title = await screen.findByRole('heading', { level: 2, name: 'CAPITOLO I · LA RESPONSABILITÀ' });
    expect(fetchRassegnaCapitolo).toHaveBeenCalledWith(9001, 9111);
    expect(title).toHaveFocus();
    expect(screen.getByText('Rassegna civile 2024 · vol. 1 › PARTE PRIMA · I DIRITTI')).toBeInTheDocument();
    expect(screen.getByText(/di Anna Rossi, Bruno Verdi/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['§ 1 Il danno.', '§ 1.1 Il nesso.']);
    const section = screen.getByRole('region', { name: '§ 1 Il danno.' });
    const passages = within(section).getAllByRole('listitem');
    // rule 23's line, should a passage ever be marked: the text nodes spell the stored text
    expect(passages[0].querySelector('p')!.textContent).toBe(CHAPTER.sezioni[0].items[0].testo);
    expect(passages[0].querySelector('p')!.childElementCount).toBe(0);
    expect(within(section).getByRole('link', { name: 'Apri sul portale del Massimario' })).toHaveAttribute('href', 'https://example.invalid/rassegne/9111');
    // a decision it cites is a link to its address; an act without an article is plain text
    expect(within(passages[0]).getByRole('link', { name: /1234\/2024/ })).toHaveAttribute('href', '/sentenze/cassazione-civile/1234/2024');
    expect(within(passages[0]).queryByRole('button', { name: 'legge n. 241 del 1990' })).toBeNull();
    expect(within(passages[0]).getByText('legge n. 241 del 1990')).toBeInTheDocument();
    expect(within(passages[0]).getByRole('button', { name: 'Aggiungi alla pratica' })).toBeInTheDocument();
    // the ways on: the index, the list, the next chapter (this is the volume's first)
    expect(screen.getByRole('link', { name: 'Indice del volume' })).toHaveAttribute('href', '/rassegne/volumi/9001');
    const near = screen.getByRole('navigation', { name: 'Capitoli vicini' });
    expect(within(near).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]))
      .toEqual([['SuccessivoCAPITOLO II · LA RISOLUZIONE', '/rassegne/volumi/9001/9121']]);
  });

  it('opens at the passage a result or the panel chose, and at the section of the address otherwise', async () => {
    fetchRassegnaCapitolo.mockResolvedValue(CHAPTER);
    const chosen = open({ pathname: '/rassegne/volumi/9001/9111', state: { passo: 'massimario|9001|9111|1' } });
    await waitFor(() => expect(screen.getByText('Secondo passo.').closest('li')).toHaveFocus());
    chosen.unmount();
    open('/rassegne/volumi/9001/9112');
    await waitFor(() => expect(screen.getByRole('region', { name: '§ 1.1 Il nesso.' })).toHaveFocus());
    // the chapter was in memory: any of its sections reads it without asking again
    expect(fetchRassegnaCapitolo).toHaveBeenCalledTimes(1);
  });

  it('opens an article in the reader, and the way back finds the passage it was opened from', async () => {
    fetchRassegnaCapitolo.mockResolvedValue(CHAPTER);
    open('/rassegne/volumi/9001/9111');
    const section = await screen.findByRole('region', { name: '§ 1 Il danno.' });
    await userEvent.click(within(section).getByRole('button', { name: 'art. 2043 c.c.' }));
    expect(triggerSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '2043' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }));
    await waitFor(() => expect(screen.getByText(/si presume/).closest('li')).toHaveFocus());
  });

  it('reads a section outside any chapter alone, under its own name', async () => {
    fetchRassegnaCapitolo.mockResolvedValue({
      ...CHAPTER, parte: null, capitolo: null, passi: 1,
      precedente: { sezione: 9121, tipo: 'capitolo', nome: 'CAPITOLO II', titolo: 'LA RISOLUZIONE' },
      // the next one is a numbered section read alone: named as its own page names it
      successivo: { sezione: 9202, tipo: 'sezione', nome: '1', titolo: 'Una sezione sciolta.' },
      sezioni: [{ id: 9201, numero: 'PREMESSA', titolo: '', url: 'https://example.invalid/rassegne/9201', items: [{ id: 'massimario|9001|9201|0', testo: 'Una premessa.', articoli: [], pronunce: [] }] }],
    } satisfies RassegnaCapitoloResponse);
    open('/rassegne/volumi/9001/9201');
    expect(await screen.findByRole('heading', { level: 2, name: 'PREMESSA' })).toBeInTheDocument();
    expect(screen.getByText('1 passo')).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Capitoli vicini' })).getAllByRole('link').map((a) => a.textContent))
      .toEqual(['PrecedenteCAPITOLO II · LA RISOLUZIONE', 'Successivo§ 1 Una sezione sciolta.']);
  });

  it('says when the chapter is not among those loaded, and offers «Riprova» when the reviews do not answer', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchRassegnaCapitolo.mockRejectedValueOnce(new RassegneError(404));
    const missing = open('/rassegne/volumi/9001/4242');
    expect(await screen.findByText('Questo capitolo non è tra quelli caricati.')).toBeInTheDocument();
    missing.unmount();
    fetchRassegnaCapitolo.mockRejectedValueOnce(new RassegneError(undefined)).mockResolvedValueOnce(CHAPTER);
    open('/rassegne/volumi/9001/9111');
    await userEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'CAPITOLO I · LA RESPONSABILITÀ' })).toBeInTheDocument();
    // what failed is told by its status alone, once: neither the volume nor the section is written
    expect(quiet.mock.calls).toEqual([['[rassegne] volumes load failed', { error: 'rassegne: no answer' }]]);
    quiet.mockRestore();
  });
});
