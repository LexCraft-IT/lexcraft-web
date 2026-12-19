import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../services/studiaService', () => ({
  studiaService: { session: vi.fn(), courseSession: vi.fn(), review: vi.fn(), progress: vi.fn(), percorso: vi.fn() },
}));
vi.mock('../../../services/assistantService', () => ({
  assistantService: { features: vi.fn(async () => ({ assistantPassages: false, lingoCourses: false })) },
}));
vi.mock('../dossier/DossierItemReader', () => ({ DossierItemReader: () => <div data-testid="article-reader" /> }));

import { studiaService } from '../../../services/studiaService';
import type { Progressi, SchedaDiRipasso } from '../../../types/studia';
import { xpFields } from './__fixtures__/xp';
import { ReviewSession } from './ReviewSession';

const session = vi.mocked(studiaService.session);
const review = vi.mocked(studiaService.review);

/** The dashboard's read as the end screen asks it. */
const progressAnswer = (): Progressi => ({
  oggi: { giorno: '2026-10-19', ripassi: 3, obiettivo: 10, raggiunto: false, dovute: 0, nuove: 0 },
  serie: { attuale: 2, record: 9, ultimiGiorni: ['13', '14', '15', '16', '17', '18', '19'].map((d) => ({ giorno: `2026-10-${d}`, stato: 'fatto' as const })) },
  stati: { nuove: 0, apprendimento: 1, consolidate: 0 },
  materie: [],
  calendario: [],
  prossimi: [],
  ...xpFields(),
});

const card = (id: string, extra: Partial<SchedaDiRipasso> = {}): SchedaDiRipasso => ({
  id, materia: 'DIRITTO_CIVILE', istituto: 'Mora', tipo: 'ISTITUTO_DEFINIZIONE',
  domanda: `Domanda ${id}?`, risposta: `Risposta ${id}.`, spiegazione: null, stato: 'BOZZA_PERSONALE',
  createdAt: '2026-10-05T10:00:00Z', updatedAt: '2026-10-05T10:00:00Z', origine: null, ancore: [],
  nuova: false, comunita: false, anteprima: { '1': 1, '2': 3, '3': 8, '4': 21 },
  ...extra,
});

/** A true/false card: the statement is true. */
const trueFalse = (id: string, vero = true) =>
  card(id, { formato: 'VERO_FALSO', vero, domanda: `Affermazione ${id}.`, risposta: `Perché ${id}.` });
/** A fill-in-the-blank card with two gaps, the second with an alternative. */
const cloze = (id: string) =>
  card(id, { formato: 'COMPLETAMENTO', domanda: 'La [[mora]] del debitore si ha con la [[diffida|costituzione in mora]] scritta.', risposta: 'La mora del debitore si ha con la diffida scritta.' });

function setDesktop(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function renderSession(cards: SchedaDiRipasso[]) {
  session.mockResolvedValue({ conteggi: { dovute: cards.length, nuove: 0 }, cards });
  render(
    <MemoryRouter initialEntries={['/learn/ripasso/sessione']}>
      <Routes>
        <Route path="/learn/ripasso" element={<p>Landing</p>} />
        <Route path="/learn/ripasso/sessione" element={<ReviewSession />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  setDesktop(true);
  session.mockReset();
  review.mockReset();
  review.mockResolvedValue({ registrata: true, prossimoRipasso: '2026-10-12', scheduledDays: 1 });
  vi.mocked(studiaService.progress).mockResolvedValue(progressAnswer());
  vi.mocked(studiaService.percorso).mockResolvedValue([]);
});

afterEach(() => setDesktop(false));

const gradeNames = () => within(screen.getByRole('group', { name: 'Come è andata?' })).getAllByRole('button').map((b) => b.textContent ?? '');

describe('review: question and answer, unchanged', () => {
  it('reveals with «Mostra risposta», offers the four grades and sends no answer', async () => {
    const user = userEvent.setup();
    renderSession([card('a')]);
    await user.click(await screen.findByRole('button', { name: /Mostra risposta/ }));
    expect(gradeNames()).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: /Bene/ }));
    expect(review).toHaveBeenCalledTimes(1);
    expect(review.mock.calls[0][0]).toEqual({ cardId: 'a', rating: 3, durataMs: expect.any(Number) });
    expect('risposta' in review.mock.calls[0][0]).toBe(false);
  });

  it('ignores V and F, which are for true/false cards', async () => {
    const user = userEvent.setup();
    renderSession([card('a')]);
    await screen.findByText('Domanda a?');
    await user.keyboard('vf');
    expect(screen.queryByRole('group', { name: 'Come è andata?' })).toBeNull();
    expect(review).not.toHaveBeenCalled();
  });
});

describe('review: true/false', () => {
  it('asks «Vero» or «Falso» instead of «Mostra risposta», and keeps the reason hidden', async () => {
    renderSession([trueFalse('a')]);
    expect(await screen.findByText('Affermazione a.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Vero/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Falso/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mostra risposta/ })).toBeNull();
    expect(screen.queryByText('Perché a.')).toBeNull();
  });

  it('records a wrong answer at once as «Di nuovo» with what was answered, shows the reason and goes on with «Avanti»', async () => {
    const user = userEvent.setup();
    review.mockResolvedValue({ registrata: true, prossimoRipasso: '2026-10-11', scheduledDays: 0, esito: { esatta: false } });
    renderSession([trueFalse('a', true), card('b')]);
    await user.click(await screen.findByRole('button', { name: /^Falso/ }));
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(review.mock.calls[0][0]).toEqual({ cardId: 'a', rating: 1, durataMs: expect.any(Number), risposta: { vero: false } });
    expect(await screen.findByText('Risposta sbagliata')).toBeInTheDocument();
    expect(screen.getByText('Perché a.')).toBeInTheDocument();
    // «Di nuovo» is the only way on, and it is not a grade to choose.
    expect(screen.queryByRole('group', { name: 'Come è andata?' })).toBeNull();
    // Going on posts nothing more.
    await user.click(screen.getByRole('button', { name: /Avanti/ }));
    expect(await screen.findByText('Domanda b?')).toBeInTheDocument();
    expect(review).toHaveBeenCalledTimes(1);
  });

  it('offers «Difficile», «Bene», «Facile» after a right answer, never «Di nuovo», and sends the grade with the answer', async () => {
    const user = userEvent.setup();
    renderSession([trueFalse('a', true)]);
    await user.click(await screen.findByRole('button', { name: /^Vero/ }));
    expect(await screen.findByText('Risposta esatta')).toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();
    const names = gradeNames();
    expect(names).toHaveLength(3);
    expect(names.join(' ')).toMatch(/Difficile.*Bene.*Facile/);
    expect(names.join(' ')).not.toMatch(/Di nuovo/);
    await user.click(screen.getByRole('button', { name: /Bene/ }));
    expect(review.mock.calls[0][0]).toEqual({ cardId: 'a', rating: 3, durataMs: expect.any(Number), risposta: { vero: true } });
  });

  it('answers with the keys V and F, then grades with 2–4 and ignores 1', async () => {
    const user = userEvent.setup();
    renderSession([trueFalse('a', false)]);
    await screen.findByText('Affermazione a.');
    await user.keyboard('f');
    expect(await screen.findByText('Risposta esatta')).toBeInTheDocument();
    await user.keyboard('1');
    expect(review).not.toHaveBeenCalled();
    await user.keyboard('4');
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(review.mock.calls[0][0]).toMatchObject({ cardId: 'a', rating: 4, risposta: { vero: false } });
  });

  it('keeps a pass for practice unsent: a card that came back is checked, not posted', async () => {
    const user = userEvent.setup();
    review.mockResolvedValue({ registrata: true, prossimoRipasso: '2026-10-11', scheduledDays: 0, esito: { esatta: false } });
    renderSession([trueFalse('a', true)]);
    await user.click(await screen.findByRole('button', { name: /^Falso/ }));
    await user.click(await screen.findByRole('button', { name: /Avanti/ }));
    // The same card again, as practice.
    await user.click(await screen.findByRole('button', { name: /^Falso/ }));
    expect(await screen.findByText('Risposta sbagliata')).toBeInTheDocument();
    expect(screen.getByText('Ripasso di pratica: non registrato')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Avanti/ }));
    expect(review).toHaveBeenCalledTimes(1);
  });

  it('says «Non registrato: riprova» when the wrong answer did not reach the server, and sends it again on «Avanti»', async () => {
    const user = userEvent.setup();
    review.mockRejectedValueOnce(new Error('offline'));
    renderSession([trueFalse('a', true), card('b')]);
    await user.click(await screen.findByRole('button', { name: /^Falso/ }));
    expect(await screen.findByText('Non registrato: riprova')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Avanti/ }));
    expect(await screen.findByText('Domanda b?')).toBeInTheDocument();
    expect(review).toHaveBeenCalledTimes(2);
    expect(review.mock.calls[1][0]).toMatchObject({ cardId: 'a', rating: 1, risposta: { vero: false } });
  });
});

describe('review: refusals and keys (T209 review)', () => {
  it('drops a card whose grade the server refuses (400), instead of sending the same grade for ever', async () => {
    const user = userEvent.setup();
    review.mockRejectedValueOnce(Object.assign(new Error('refused'), { status: 400 }));
    renderSession([trueFalse('a', true), card('b')]);
    await user.click(await screen.findByRole('button', { name: /^Falso/ }));
    expect(await screen.findByText('Domanda b?')).toBeInTheDocument();
    expect(review).toHaveBeenCalledTimes(1);
  });

  it('does not answer a true/false card with 1 or 2, so a key pressed twice grades nothing', async () => {
    const user = userEvent.setup();
    renderSession([trueFalse('a', false)]);
    await screen.findByText('Affermazione a.');
    await user.keyboard('22');
    expect(screen.queryByText('Risposta esatta')).not.toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();
  });
});

describe('review: fill-in-the-blank', () => {
  it('draws one field per gap in the text and never shows the gaps\' words', async () => {
    renderSession([cloze('a')]);
    expect(await screen.findByLabelText('Lacuna 1 di 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Lacuna 2 di 2')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/mora|diffida|costituzione|\[\[/);
    expect(screen.getByRole('button', { name: /Verifica/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mostra risposta/ })).toBeNull();
    // The first gap takes the focus: the person types at once.
    // The focus lands from an effect after the render: waited for, not read at once (it flaked under CI's load).
    await waitFor(() => expect(screen.getByLabelText('Lacuna 1 di 2')).toHaveFocus());
  });

  it('marks each gap and records a wrong answer as «Di nuovo» with the gaps in order', async () => {
    const user = userEvent.setup();
    renderSession([cloze('a')]);
    await user.type(await screen.findByLabelText('Lacuna 1 di 2'), 'Mora');
    await user.type(screen.getByLabelText('Lacuna 2 di 2'), 'ingiunzione');
    await user.click(screen.getByRole('button', { name: /Verifica/ }));
    expect(await screen.findByText('Risposta sbagliata')).toBeInTheDocument();
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(review.mock.calls[0][0]).toEqual({ cardId: 'a', rating: 1, durataMs: expect.any(Number), risposta: { lacune: ['Mora', 'ingiunzione'] } });
    // The first gap is right (case does not count), the second wrong; the whole text is shown.
    expect(within(screen.getByLabelText('Lacuna 1 di 2').closest('span')!).getByText('giusta')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Lacuna 2 di 2').closest('span')!).getByText('sbagliata')).toBeInTheDocument();
    expect(screen.getByText('La mora del debitore si ha con la diffida scritta.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Come è andata?' })).toBeNull();
  });

  it('takes an alternative, ignores spaces, case and the final point, and then offers three grades', async () => {
    const user = userEvent.setup();
    renderSession([cloze('a')]);
    await user.type(await screen.findByLabelText('Lacuna 1 di 2'), '  MORA ');
    await user.type(screen.getByLabelText('Lacuna 2 di 2'), 'Costituzione   in mora.');
    await user.click(screen.getByRole('button', { name: /Verifica/ }));
    expect(await screen.findByText('Risposta esatta')).toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();
    expect(gradeNames().join(' ')).not.toMatch(/Di nuovo/);
    await user.click(screen.getByRole('button', { name: /Facile/ }));
    expect(review.mock.calls[0][0]).toEqual({ cardId: 'a', rating: 4, durataMs: expect.any(Number), risposta: { lacune: ['  MORA ', 'Costituzione   in mora.'] } });
  });

  it('counts an accent as a difference', async () => {
    const user = userEvent.setup();
    renderSession([card('a', { formato: 'COMPLETAMENTO', domanda: 'Il debitore è [[inadempiente]]; la [[perdita]] è sua.', risposta: 'x' })]);
    await user.type(await screen.findByLabelText('Lacuna 1 di 2'), 'inadempiente');
    await user.type(screen.getByLabelText('Lacuna 2 di 2'), 'perdità');
    await user.click(screen.getByRole('button', { name: /Verifica/ }));
    expect(await screen.findByText('Risposta sbagliata')).toBeInTheDocument();
  });

  it('moves to the next gap on Enter and verifies on Enter in the last one', async () => {
    const user = userEvent.setup();
    renderSession([cloze('a')]);
    const first = await screen.findByLabelText('Lacuna 1 di 2');
    await user.type(first, 'mora{Enter}');
    await waitFor(() => expect(screen.getByLabelText('Lacuna 2 di 2')).toHaveFocus());
    expect(screen.queryByText(/Risposta (esatta|sbagliata)/)).toBeNull();
    await user.type(screen.getByLabelText('Lacuna 2 di 2'), 'diffida{Enter}');
    expect(await screen.findByText('Risposta esatta')).toBeInTheDocument();
  });

  it('grades a right answer with the keys 2–4', async () => {
    const user = userEvent.setup();
    renderSession([cloze('a')]);
    await user.type(await screen.findByLabelText('Lacuna 1 di 2'), 'mora{Enter}diffida{Enter}');
    await screen.findByText('Risposta esatta');
    await user.keyboard('2');
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(review.mock.calls[0][0]).toMatchObject({ rating: 2, risposta: { lacune: ['mora', 'diffida'] } });
  });

  it('keeps what is typed to its own card', async () => {
    const user = userEvent.setup();
    review.mockResolvedValue({ registrata: true, prossimoRipasso: '2026-10-12', scheduledDays: 1 });
    renderSession([cloze('a'), cloze('b')]);
    await user.type(await screen.findByLabelText('Lacuna 1 di 2'), 'mora{Enter}diffida{Enter}');
    await screen.findByText('Risposta esatta');
    await user.click(screen.getByRole('button', { name: /Bene/ }));
    await waitFor(() => expect(screen.queryByText('Risposta esatta')).toBeNull());
    expect(await screen.findByLabelText('Lacuna 1 di 2')).toHaveValue('');
  });
});
