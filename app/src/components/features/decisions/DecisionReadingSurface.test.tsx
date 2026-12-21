import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { appStore } from '../../../store/useAppStore';
import type { Annotation, Highlight } from '../../../types';
import type { DecisionIdentity, DecisionText } from '../../../types/decisions';
import { decisionProjection } from '../../../utils/decisionRender';
import { DECISION_TEXTS } from '../../../utils/__fixtures__/decisionTexts';
// Whether the decision's reader is wide enough for its margin beside the text (a ResizeObserver jsdom has not).
const wideness = vi.hoisted(() => ({ value: false }));
vi.mock('../../../hooks/useWideEnough', () => ({ useWideEnough: () => wideness.value }));
import { DecisionReadingSurface } from './DecisionReadingSurface';
import { _resetPanelClosedForTests } from '../../../spike/variante';
import { DecisionView } from './DecisionView';
import { DecisionCardContext } from './decisionCardContext';
import { findRootsFor } from '../../../utils/findTargets';
import { findTargetsInScope } from '../../../utils/findScope';

const IDENTITY: DecisionIdentity = { corte: 'cassazione', archivio: 'civile', numero: 99999, anno: 2024 };
const TESTO: DecisionText = {
  epigrafe: 'LA CORTE DI CASSAZIONE\nsezione terza civile',
  motivazione: 'Il ricorrente invoca l\'art. 2043 c.c. e,\n\nquanto al termine, l\'art. 5 della stessa disciplina.',
  dispositivo: 'P.Q.M. rigetta il ricorso.',
};

const textOf = (root: Element) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let out = '';
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out += n.nodeValue;
  return out;
};

const KEY = 'cassazione:civile:99999:2024';
const loadHighlights = vi.fn();
const loadAnnotations = vi.fn();
const addHighlight = vi.fn();
const addAnnotation = vi.fn();
const removeHighlight = vi.fn();
const removeAnnotation = vi.fn();
// What the surface records is the call: the store keeps an entry only when it names a practice's subject.
const pushReadingBack = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  appStore.setState({
    searchTrigger: null, readingBackStack: [], highlights: [], annotations: [],
    loadHighlightsForArticle: loadHighlights, loadAnnotationsForArticle: loadAnnotations,
    addHighlight, addAnnotation, removeHighlight, removeAnnotation, pushReadingBack,
  });
  // The colour of new highlights as it starts (H1), the highlighter off (A4): a test that changes them never leaks it.
  appStore.setState((s) => ({ readingTool: null, highlighterEraser: false, settings: { ...s.settings, highlightColor: 'yellow' } }));
});

const H = { id: 'h1', normaKey: KEY, articleId: '', rangeSerialized: '', text: 'ricorso', color: 'green', startOffset: 3 } as Highlight;
const N = { id: 'n1', normaKey: KEY, articleId: '', text: 'da verificare', createdAt: '', anchorText: 'fondato', startOffset: 13 } as Annotation;
const seed = (highlights: Highlight[], annotations: Annotation[]) => appStore.setState({ highlights, annotations });

// A selection inside the first line of the first paragraph, the way a mouse leaves it.
async function selectText(container: HTMLElement, from: number, to: number) {
  const line = container.querySelector('.vlx-dec-line')!;
  // the line's text may be cut by marks: offsets are counted across its text nodes
  const at = (offset: number): [Node, number] => {
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let left = offset;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (left <= n.nodeValue!.length) return [n, left];
      left -= n.nodeValue!.length;
    }
    throw new Error('offset beyond the line');
  };
  const range = document.createRange();
  range.setStart(...at(from));
  range.setEnd(...at(to));
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.mouseUp(container.querySelector('.group\\/content')!);
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}
Range.prototype.getBoundingClientRect ??= () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) });


describe('DecisionReadingSurface', () => {
  it('links «art. 2043 c.c.» and leaves a bare «art. 5» as text', () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{ sezione: '3' }} />);
    const links = [...container.querySelectorAll('.citation-hover')];
    expect(links.length).toBeGreaterThan(0);
    expect(links.every((l) => /2043|c\.c\./.test(l.textContent ?? ''))).toBe(true);
    expect(links.some((l) => /art\. 5\b/.test(l.textContent ?? ''))).toBe(false);
    expect(container.textContent).toContain('l\'art. 5 della stessa');
    expect(container.querySelector('.vlx-art.vlx-decision')).not.toBeNull();
  });

  it('keeps the contract: the rendered text nodes spell the projection, the citation spans only wrap', () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} />);
    expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(TESTO));
  });

  it('a click searches the norm beside the host and records the way back to the decision', () => {
    const { container } = render(
      <DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{ sezione: '3' }} hostTabId="dec-tab" />,
    );
    fireEvent.click(container.querySelector('.citation-hover')!, { metaKey: true });
    expect(appStore.getState().searchTrigger).toEqual({
      act_type: 'codice civile', act_number: '', date: '', article: '2043',
      version: 'vigente', besideId: 'dec-tab',
    });
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(
      { tabId: 'dec-tab', blockId: 'dec-tab', articleId: '', label: 'Cass. civ., sez. III, n. 99999/2024' },
    );
  });

  it('a host block names the place the way back returns to, inside the host (a decision row of a practice)', () => {
    const { container } = render(
      <DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{ sezione: '3' }} hostTabId="practice-1" hostBlockId="decision-1" />,
    );
    fireEvent.click(container.querySelector('.citation-hover')!, { metaKey: true });
    expect(appStore.getState().searchTrigger).toMatchObject({ besideId: 'practice-1' });
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(
      { tabId: 'practice-1', blockId: 'decision-1', articleId: '', label: 'Cass. civ., sez. III, n. 99999/2024' },
    );
  });

  it('without a host tab the norm opens by the ordinary search and no way back is recorded', () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} />);
    fireEvent.click(container.querySelector('.citation-hover')!, { metaKey: true });
    expect(appStore.getState().searchTrigger).toMatchObject({ act_type: 'codice civile', article: '2043' });
    expect(appStore.getState().searchTrigger).not.toHaveProperty('besideId');
    expect(appStore.getState().readingBackStack).toEqual([]);
  });

  it('hands a cited norm to a host that holds norms (the dossier, D7d), with the link: no search, nothing left, the text as it was', () => {
    const open = vi.fn();
    const onLeave = vi.fn();
    const { container } = render(
      <DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} onLeave={onLeave} citedNorms={{ holds: () => true, open }} />,
    );
    const link = container.querySelector<HTMLElement>('.citation-hover')!;
    fireEvent.click(link, { metaKey: true });
    expect(open).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ act_type: 'codice civile', article: '2043' }), link);
    expect(appStore.getState().searchTrigger).toBeNull();
    expect(onLeave).not.toHaveBeenCalled();
    expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(TESTO));
  });

  // The real mount (ArticleBody -> SafeHTML -> DOMPurify), over every fixture. The carriage-return
  // fixture is a renderer-level case: the readers normalise CR to LF (italgiure:v4), so none
  // reaches a page, and the sanitiser's re-serialisation would read one as a line feed. A decision
  // without text never mounts the surface (DecisionView draws a notice instead).
  for (const [name, testo] of Object.entries(DECISION_TEXTS).filter(([n, t]) => n !== 'carriage_return' && decisionProjection(t) !== '')) {
    it(`${name}: the rendered text nodes spell the projection`, () => {
      const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={testo} attributi={{}} />);
      expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(testo));
    });
  }

  it('copies a selection across two lines with the space between them, as the plain view did', () => {
    const { container } = render(
      <DecisionReadingSurface identity={IDENTITY} testo={{ motivazione: 'prima riga\nseconda riga' }} attributi={{}} />,
    );
    const lines = container.querySelectorAll('.vlx-dec-line');
    expect(lines).toHaveLength(2);
    const range = document.createRange();
    range.setStart(lines[0].firstChild!, 6);
    range.setEnd(lines[1].firstChild!, 7);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    const setData = vi.fn();
    const notPrevented = fireEvent.copy(container.querySelector('.vlx-decision')!, { clipboardData: { setData } });
    expect(notPrevented).toBe(false);
    expect(setData).toHaveBeenCalledWith('text/plain', 'riga seconda');
  });
});

describe('DecisionReadingSurface — the decisions the text cites', () => {
  const CITING: DecisionText = {
    motivazione: 'Così Cass. civ., sez. III, n. 99999/2024 (questa stessa), Sez. U, n. 9100 del 2015, Corte cost. n. 71/2020 e C-634/21.',
  };
  const openDecision = vi.fn(() => ({ practiceId: 'p', decisionId: 'd' }));
  const originalOpen = appStore.getState().openDecision;
  beforeEach(() => appStore.setState({ openDecision } as never));
  afterEach(() => appStore.setState({ openDecision: originalOpen }));
  const written = (container: HTMLElement) => [...container.querySelectorAll('.decision-cite')].map((e) => e.textContent);

  it('links them, not the decision to itself, and reads a bare section as the Cassazione’s', () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={CITING} attributi={{}} />);
    expect(written(container)).toEqual(['Sez. U, n. 9100 del 2015', 'Corte cost. n. 71/2020', 'C-634/21']);
    expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(CITING));
  });

  it('reads a bare section as a Cassazione citation only inside a Cassazione decision', () => {
    const { container } = render(
      <DecisionReadingSurface identity={{ corte: 'corte_costituzionale', numero: 5, anno: 2020 }} testo={CITING} attributi={{}} />,
    );
    expect(written(container)).toEqual(['Cass. civ., sez. III, n. 99999/2024', 'Corte cost. n. 71/2020', 'C-634/21']);
  });

  it('a click records the way back, then opens the decision beside the host', () => {
    const { container } = render(
      <DecisionReadingSurface identity={IDENTITY} testo={CITING} attributi={{ sezione: '3' }} hostTabId="practice-1" hostBlockId="decision-1" />,
    );
    fireEvent.click(container.querySelector('.decision-cite')!, { metaKey: true });
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(
      { tabId: 'practice-1', blockId: 'decision-1', articleId: '', label: 'Cass. civ., sez. III, n. 99999/2024' },
    );
    expect(openDecision).toHaveBeenCalledExactlyOnceWith(
      { corte: 'cassazione', numero: 9100, anno: 2015, sezione: 'U' },
      { fromLink: true, besideId: 'practice-1' },
    );
  });
});

describe('DecisionReadingSurface — a Corte costituzionale decision cites its own precedents', () => {
  const CC: DecisionIdentity = { corte: 'corte_costituzionale', numero: 99, anno: 2024 };
  const OWN: DecisionText = {
    motivazione: 'Come già affermato con l\'ordinanza n. 207 del 2018 e con le sentenze n. 253 del 2009 e n. 12 del 2010; non così la sentenza n. 7 del 2017 della Corte di cassazione. Questa sentenza n. 99 del 2024 è la presente.',
  };
  const openDecision = vi.fn(() => ({ practiceId: 'p', decisionId: 'd' }));
  const originalOpen = appStore.getState().openDecision;
  beforeEach(() => appStore.setState({ openDecision } as never));
  afterEach(() => appStore.setState({ openDecision: originalOpen }));
  const written = (container: HTMLElement) => [...container.querySelectorAll('.decision-cite')].map((e) => e.textContent);

  it('reads «ordinanza/sentenza n. … del …» as the Court’s own, not the decision itself nor one of another court', () => {
    const { container } = render(<DecisionReadingSurface identity={CC} testo={OWN} attributi={{}} />);
    expect(written(container)).toEqual(['ordinanza n. 207 del 2018', 'sentenze n. 253 del 2009', 'n. 12 del 2010']);
    expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(OWN));
  });

  it('a click opens the precedent beside the host', () => {
    const { container } = render(<DecisionReadingSurface identity={CC} testo={OWN} attributi={{}} hostTabId="practice-1" />);
    fireEvent.click(container.querySelector('.decision-cite')!, { metaKey: true });
    expect(openDecision).toHaveBeenCalledExactlyOnceWith({ corte: 'corte_costituzionale', numero: 207, anno: 2018 }, { fromLink: true, besideId: 'practice-1' });
  });

  it('is the Court’s own rule: a Cassazione decision links no bare «sentenza n. …»', () => {
    const { container } = render(<DecisionReadingSurface identity={{ corte: 'cassazione', archivio: 'civile', numero: 99999, anno: 2024 }} testo={OWN} attributi={{}} />);
    expect(written(container)).toEqual([]);
  });
});

describe('DecisionReadingSurface — notes and highlights', () => {
  const MOTIVAZIONE = { motivazione: 'Il ricorso è fondato.' };

  it('loads, renders and creates highlights under the decision key', async () => {
    seed([{ ...H, text: 'fondato', startOffset: 13 }], []);
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    expect(loadHighlights).toHaveBeenCalledWith(KEY, '');
    expect(loadAnnotations).toHaveBeenCalledWith(KEY, '');
    expect(container.querySelector('mark')?.textContent).toBe('fondato');
    await selectText(container, 3, 10);
    // One click, in the colour chosen in the reading bar (H1): yellow until another is chosen.
    fireEvent.click(await screen.findByRole('button', { name: 'Evidenzia in giallo' }));
    expect(addHighlight).toHaveBeenCalledWith(KEY, '', 'ricorso', expect.any(String), 'yellow', 3);
  });

  it('the ink is chosen once in the reading bar, with what each colour is suggested for, and every new highlight takes it (H1, A4)', async () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    // The bar's icon alone: its words in a tooltip.
    expect(screen.getByRole('button', { name: 'Evidenziatore (giallo)' })).toHaveAttribute('title', expect.stringMatching(/^Evidenziatore \(giallo\): /));
    fireEvent.click(screen.getByRole('button', { name: 'Colore dell’evidenziatore' }));
    const menu = screen.getByRole('menu', { name: 'Colore dell’evidenziatore' });
    const choices = within(menu).getAllByRole('menuitemradio');
    expect(choices.map((c) => c.textContent)).toEqual([
      'GialloPunto centrale', 'VerdeCondizione o presupposto', 'RossoDa rivedere', 'BluDefinizione o eccezione', 'Nessun coloreToglie le evidenziazioni',
    ]);
    expect(choices[0]).toHaveAttribute('aria-checked', 'true');
    // Any colour, whatever it is suggested for; chosen with nothing selected, it turns the tool on.
    fireEvent.click(choices[2]);
    expect(appStore.getState().settings.highlightColor).toBe('red');
    const toggle = screen.getByRole('button', { name: 'Evidenziatore (rosso)' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    // On, the words selected take it as the mouse lets go, with no bar.
    await selectText(container, 3, 10);
    await waitFor(() => expect(addHighlight).toHaveBeenCalledWith(KEY, '', 'ricorso', expect.any(String), 'red', 3));
    expect(screen.queryByRole('button', { name: 'Evidenzia in rosso' })).toBeNull();
    // Off, the bar is back, and its one click (or H) takes the same ink, never asking.
    fireEvent.click(toggle);
    addHighlight.mockClear();
    await selectText(container, 3, 10);
    expect(screen.queryByRole('list', { name: 'Uso suggerito dei colori' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Evidenzia in rosso' }));
    expect(addHighlight).toHaveBeenCalledWith(KEY, '', 'ricorso', expect.any(String), 'red', 3);
  });

  // L-73 (LC142): the selection's actions open in the page, under the paragraph the selection ends in, not over it.
  it('the selection\'s actions open under the paragraph, in the text, with no dialog', async () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    await selectText(container, 3, 10);
    const space = await screen.findByRole('region', { name: 'Testo selezionato' });
    expect(space.closest('[data-reader-slot]')?.previousElementSibling?.classList.contains('vlx-dec-para')).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('anchors a note on the selection, with the composer on the words', async () => {
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    await selectText(container, 3, 10);
    fireEvent.click(await screen.findByTitle('Aggiungi nota (N)'));
    const box = await screen.findByRole('textbox');
    fireEvent.change(box, { target: { value: 'da verificare' } });
    fireEvent.click(screen.getByRole('button', { name: /Salva/ }));
    expect(addAnnotation).toHaveBeenCalledWith(KEY, '', 'da verificare', { anchorText: 'ricorso', startOffset: 3 });
  });

  // 12 Dec 2026 (the owners' walkthrough): the browser's selection is lost when the focus goes into the editor; the words stay
  // marked through the custom highlight (root rule 23: no node of the text changes) until the note is saved.
  it('keeps the words of a note being written marked in the text, and unmarks them once it is saved', async () => {
    const g = globalThis as unknown as { CSS?: unknown; Highlight?: unknown };
    const saved = { css: g.CSS, highlight: g.Highlight };
    const registry = new Map<string, { ranges: Range[] }>();
    g.CSS = { highlights: registry };
    g.Highlight = class { ranges: Range[]; constructor(...ranges: Range[]) { this.ranges = ranges; } };
    try {
      const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
      const textBefore = container.textContent;
      await selectText(container, 3, 10);
      fireEvent.click(await screen.findByTitle('Aggiungi nota (N)'));
      const box = await screen.findByRole('textbox');
      await waitFor(() => expect(registry.get('vlx-composing')?.ranges.map(String)).toEqual(['ricorso']));
      expect(container.textContent).toBe(textBefore);
      fireEvent.change(box, { target: { value: 'da verificare' } });
      fireEvent.click(screen.getByRole('button', { name: /Salva/ }));
      await waitFor(() => expect(registry.has('vlx-composing')).toBe(false));
    } finally {
      g.CSS = saved.css;
      g.Highlight = saved.highlight;
    }
  });

  // A mark that outlives its editor reads as a selection nobody made: in the panel beside the text, a tab turned away takes it.
  it('clears the mark of a note being written when its voice is closed, and paints it again when it opens (R6)', async () => {
    const g = globalThis as unknown as { CSS?: unknown; Highlight?: unknown };
    const saved = { css: g.CSS, highlight: g.Highlight };
    const registry = new Map<string, { ranges: Range[] }>();
    g.CSS = { escape: (v: string) => (saved.css as typeof CSS).escape(v), highlights: registry };
    g.Highlight = class { ranges: Range[]; constructor(...ranges: Range[]) { this.ranges = ranges; } };
    try {
      const { container } = render(
        <DecisionCardContext.Provider value={<p>Estremi della decisione</p>}>
          <DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />
        </DecisionCardContext.Provider>,
      );
      await selectText(container, 3, 10);
      fireEvent.click(await screen.findByTitle('Aggiungi nota (N)'));
      const notesVoice = () => container.querySelector('[data-margin-voice="notes"] h3 button')!;
      await waitFor(() => expect(notesVoice()).toHaveAttribute('aria-expanded', 'true'));
      await waitFor(() => expect(registry.get('vlx-composing')?.ranges.map(String)).toEqual(['ricorso']));
      fireEvent.click(notesVoice());
      await waitFor(() => expect(registry.has('vlx-composing')).toBe(false));
      fireEvent.click(notesVoice());
      await waitFor(() => expect(registry.get('vlx-composing')?.ranges.map(String)).toEqual(['ricorso']));
    } finally {
      g.CSS = saved.css;
      g.Highlight = saved.highlight;
    }
  });

  it('draws «A margine» as voices, the same for every court: Estremi, Passaggi chiave, Le tue note, Glosse, Evidenziazioni (R6)', () => {
    const { container } = render(
      <DecisionCardContext.Provider value={<p>Estremi della decisione</p>}>
        <DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />
      </DecisionCardContext.Provider>,
    );
    const ids = [...container.querySelectorAll('aside[data-spike-decpanel] [data-margin-voice]')].map((v) => v.getAttribute('data-margin-voice'));
    expect(ids).toEqual(['card', 'passages', 'notes', 'glosses', 'highlights']);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByText('Estremi della decisione')).toBeInTheDocument();
  });

  it('the glosses\' voice is the discussion: opened it comes into view, closed it closes the discussion (R6)', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    try {
      const { container } = render(
        <DecisionCardContext.Provider value={<p>Estremi della decisione</p>}>
          <DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />
        </DecisionCardContext.Provider>,
      );
      const voice = () => container.querySelector('[data-margin-voice="glosses"] h3 button')!;
      fireEvent.click(voice());
      await waitFor(() => expect(voice()).toHaveAttribute('aria-expanded', 'true'));
      await waitFor(() => expect(scrolled.mock.contexts.some((el) => (el as Element).getAttribute('data-margin-voice') === 'glosses')).toBe(true));
      fireEvent.click(voice());
      await waitFor(() => expect(voice()).toHaveAttribute('aria-expanded', 'false'));
    } finally {
      scrolled.mockRestore();
    }
  });

  it('draws the sign on an annotated paragraph and its popover lists the notes and highlights', async () => {
    seed([H], [N]);
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    const sign = container.querySelector<HTMLElement>('.vlx-sign[data-block="0"]')!;
    expect(sign).not.toBeNull();
    expect(container.querySelectorAll('.vlx-sign')).toHaveLength(1);
    fireEvent.click(sign);
    const dialog = await screen.findByRole('region', { name: /Annotazioni · Il ricorso è fondato\./ });
    expect(within(dialog).getByText('da verificare')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/ricorso/).length).toBeGreaterThan(0);
    fireEvent.click(within(dialog).getAllByRole('button', { name: /Rimuovi/ })[0]);
    expect(removeHighlight.mock.calls.length + removeAnnotation.mock.calls.length).toBe(1);
  });

  it('keeps the contract with signs and marks on: the text nodes still spell the projection', () => {
    const plain = decisionProjection(TESTO);
    const word = 'ricorrente';
    const at = plain.indexOf(word);
    const later = plain.indexOf('termine');
    seed(
      [{ ...H, text: word, startOffset: at }],
      [{ ...N, anchorText: 'termine', startOffset: later }],
    );
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} />);
    expect(container.querySelector('mark')?.textContent).toBe(word);
    expect(container.querySelector('.note-anchor')?.textContent).toBe('termine');
    expect(container.querySelectorAll('.vlx-sign').length).toBeGreaterThan(0);
    expect(textOf(container.querySelector('.vlx-decision')!)).toBe(decisionProjection(TESTO));
  });

  it('lists a highlight whose words are gone, with its text, and removes it on request', async () => {
    seed([{ ...H, text: 'parole sparite' }], []);
    render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    const box = await screen.findByRole('region', { name: 'Non ritrovate nel testo attuale (1)' });
    expect(within(box).getByText('«parole sparite»')).toBeInTheDocument();
    expect(within(box).getByText('Il testo della fonte è cambiato dopo che le hai create.')).toBeInTheDocument();
    fireEvent.click(within(box).getByRole('button', { name: 'Rimuovi evidenziazione «parole sparite»' }));
    expect(removeHighlight).toHaveBeenCalledWith('h1');
  });

  it('does not list a free note (no anchor) as lost: the notes panel holds it', () => {
    seed([], [{ ...N, anchorText: undefined, startOffset: undefined } as Annotation]);
    render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    expect(screen.queryByRole('region', { name: /Non ritrovate/ })).toBeNull();
  });

  it('lists a lost note with its words and removes it', async () => {
    seed([], [{ ...N, anchorText: 'altro testo' }]);
    render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    const box = await screen.findByRole('region', { name: 'Non ritrovate nel testo attuale (1)' });
    fireEvent.click(within(box).getByRole('button', { name: 'Rimuovi nota «da verificare»' }));
    expect(removeAnnotation).toHaveBeenCalledWith('n1');
  });

  it('says the notes list is empty in the decision\'s own words', async () => {
    render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Apri note' }));
    expect(await screen.findByText('Nessuna nota su questa decisione.')).toBeInTheDocument();
  });

  // LC139 (L-73): «Note» and «Evidenziazioni» open in the page under the toolbar, one at a time.
  it('opens the notes and the highlights in the page, one at a time', async () => {
    seed([H], []);
    render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Apri note' }));
    expect(await screen.findByRole('region', { name: /^Note su / })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Gestisci evidenziazioni' }));
    expect(await screen.findByRole('region', { name: 'Evidenziazioni' })).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole('region', { name: /^Note su / })).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hides the highlights from the picker without losing them', async () => {
    seed([H], []);
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Gestisci evidenziazioni' }));
    fireEvent.click(within(await screen.findByRole('region', { name: 'Evidenziazioni' })).getByRole('button', { name: 'Nascondi' }));
    await waitFor(() => expect(container.querySelector('.highlights-hidden')).not.toBeNull());
    expect(container.querySelector('mark')).not.toBeNull();
  });
});

describe('DecisionView — what has no text or no identity', () => {
  const FOUND = {
    esito: 'trovata' as const,
    identita: IDENTITY,
    attributi: { testo_assente: 'oscuramento' },
    testo: {},
    avvisi: [{ tipo: 'testo_non_disponibile' as const }],
    fonte: { nome: 'Italgiure', url: 'https://www.italgiure.giustizia.it/', licenza: 'x' },
  };
  const view = (answer: unknown) => render(
    <DecisionView answer={answer as never} reference={IDENTITY} onRetry={() => {}} onChooseCandidate={() => {}} onOpenPalette={() => {}} />,
  );

  it('a decision found without its text lists every note and highlight under the notice', async () => {
    seed([H], [N]);
    view(FOUND);
    const box = await screen.findByRole('region', { name: 'Non ritrovate nel testo attuale (2)' });
    expect(within(box).getByText(/La fonte non mostra più il testo/)).toBeInTheDocument();
    expect(loadHighlights).toHaveBeenCalledWith(KEY, '');
  });

  it('draws nothing for a decision with no notes and no text', () => {
    view(FOUND);
    expect(screen.queryByRole('region', { name: /Non ritrovate/ })).toBeNull();
  });

  it('an ambiguous reference takes no notes: no tools, nothing loaded', () => {
    view({ esito: 'ambigua', candidati: [{ identita: IDENTITY, attributi: {} }] });
    expect(screen.queryByRole('button', { name: /note|evidenziazioni/i })).toBeNull();
    expect(loadHighlights).not.toHaveBeenCalled();
  });
});

describe('DecisionReadingSurface — the find window\'s text root', () => {
  it('registers its text root under the key the scope computes for the decision tab', () => {
    const tabId = appStore.getState().openDecision(IDENTITY, { fromLink: true }).decisionId;
    const { container, unmount } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} hostTabId={tabId} />);

    const roots = findRootsFor(tabId);
    const [target] = findTargetsInScope(appStore.getState(), 'all', null);
    expect(roots).toHaveLength(1);
    expect(roots[0].targetKey).toBe(target.targetKey);
    expect(roots[0].element).toBe(container.querySelector('.vlx-art.vlx-decision'));
    unmount();
    expect(findRootsFor(tabId)).toHaveLength(0);
  });

  it('registers nothing without a host tab', () => {
    const { unmount } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} />);
    expect(findRootsFor()).toHaveLength(0);
    unmount();
  });
});

describe('DecisionReadingSurface — the key passages', () => {
  const PRINCIPLE = 'il fornitore che consegna in ritardo la merce deperibile risponde del danno anche quando il ritardo dipende dal vettore';
  const WITH_PASSAGES: DecisionText = {
    motivazione: `Il motivo è fondato.\n\nLa Corte enuncia il seguente principio di diritto: «${PRINCIPLE}».`,
    dispositivo: 'P.Q.M.\n\nLa Corte accoglie il ricorso e condanna la controricorrente al pagamento delle spese.',
  };
  const mount = (testo: DecisionText = WITH_PASSAGES, identity: DecisionIdentity = IDENTITY) =>
    render(<DecisionReadingSurface identity={identity} testo={testo} attributi={{}} />);
  const settings = appStore.getState().settings;
  const realMatchMedia = window.matchMedia;
  /** `useIsDesktop`: the desktop draws a menu, a phone a sheet. */
  const atDesktop = (desktop: boolean) => {
    window.matchMedia = ((query: string) => ({
      matches: desktop, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  };
  beforeEach(() => atDesktop(true));
  afterEach(() => {
    appStore.setState({ settings });
    window.matchMedia = realMatchMedia;
  });

  it('marks them in the text with their label, the text nodes untouched', () => {
    const { container } = mount();
    const root = container.querySelector('.vlx-decision')!;
    expect(textOf(root)).toBe(decisionProjection(WITH_PASSAGES));
    const kinds = [...root.querySelectorAll<HTMLElement>('.vlx-key-head')].map((e) => e.dataset.keyLabel);
    expect(kinds).toEqual(['Principio di diritto', 'Dispositivo']);
    expect(container.querySelector('.key-passages-hidden')).toBeNull();
  });

  it('lists them under «Passaggi chiave» with the legend, and takes the reader to one, moving its scroller alone', async () => {
    const intoView = vi.fn();
    Element.prototype.scrollIntoView = intoView;
    // the text in a column that scrolls on its own, as the dossier's (D7d)
    render(<div data-testid="column" style={{ overflowY: 'auto' }}><DecisionReadingSurface identity={IDENTITY} testo={WITH_PASSAGES} attributi={{}} /></div>);
    const scroll = vi.fn();
    const column = screen.getByTestId('column');
    column.scrollTo = scroll as unknown as HTMLElement['scrollTo'];
    // its text taller than it (jsdom lays nothing out)
    Object.defineProperty(column, 'clientHeight', { value: 600 });
    Object.defineProperty(column, 'scrollHeight', { value: 3000 });
    fireEvent.click(screen.getByRole('button', { name: 'Passaggi chiave (2), evidenziati automaticamente' }));
    const menu = screen.getByRole('menu');
    expect(menu).toHaveAccessibleDescription('Evidenziati automaticamente: non sono le tue evidenziazioni.');
    const entries = within(menu).getAllByRole('menuitem').map((e) => e.textContent);
    expect(entries[0]).toBe('Principio di diritto: «il fornitore che consegna in ritardo la…»');
    expect(entries[1]).toBe('Dispositivo: «La Corte accoglie il ricorso»');
    expect(entries[2]).toBe('Nascondi i passaggi chiave');
    await act(async () => { fireEvent.click(within(menu).getAllByRole('menuitem')[0]); });
    expect(scroll).toHaveBeenCalledOnce();
    expect(intoView).not.toHaveBeenCalled();
    expect(await screen.findByRole('dialog', { name: 'Principio di diritto, evidenziato automaticamente' })).toBeInTheDocument();
  });

  it.each([
    ['yellow until another is chosen', undefined, 'yellow'],
    ['in the colour chosen in the bar (H1)', 'blue', 'blue'],
  ] as const)('«Fai tua» on a passage makes one highlight of the reader\'s, with its words and offset, %s', async (_, chosen, color) => {
    if (chosen) appStore.setState((s) => ({ settings: { ...s.settings, highlightColor: chosen } }));
    const { container } = mount();
    const plain = decisionProjection(WITH_PASSAGES);
    const piece = container.querySelector<HTMLElement>('[data-key-passage="principio"]')!;
    await act(async () => { fireEvent.click(piece); });
    const dialog = await screen.findByRole('dialog', { name: 'Principio di diritto, evidenziato automaticamente' });
    expect(within(dialog).getByText('Evidenziato automaticamente: non è una tua evidenziazione.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fai tua (evidenzia)' }));
    expect(addHighlight).toHaveBeenCalledExactlyOnceWith(KEY, '', PRINCIPLE, '', color, plain.indexOf(PRINCIPLE));
    expect(screen.queryByRole('dialog', { name: /evidenziato automaticamente/ })).toBeNull();
  });

  it('never stores a passage: nothing is added until the reader makes one theirs', () => {
    mount();
    expect(addHighlight).not.toHaveBeenCalled();
    expect(addAnnotation).not.toHaveBeenCalled();
    expect(appStore.getState().highlights).toEqual([]);
  });

  it('hides them all from the popover or the menu, remembers it, and shows them again', async () => {
    const { container } = mount();
    // the switch is a class on the text's container, as the highlights' is
    const hidden = () => container.querySelector('.key-passages-hidden [data-key-passage]') !== null;
    await act(async () => { fireEvent.click(container.querySelector<HTMLElement>('[data-key-passage="dispositivo"]')!); });
    fireEvent.click(within(await screen.findByRole('dialog', { name: /Dispositivo/ })).getByRole('button', { name: 'Nascondi i passaggi chiave' }));
    expect(appStore.getState().settings.showKeyPassages).toBe(false);
    expect(hidden()).toBe(true);
    // hidden, a click on the words opens nothing
    await act(async () => { fireEvent.click(container.querySelector<HTMLElement>('[data-key-passage="dispositivo"]')!); });
    expect(screen.queryByRole('dialog', { name: /evidenziato automaticamente/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Passaggi chiave \(2\)/ }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem')[0]).toBeDisabled();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Mostra i passaggi chiave' }));
    expect(appStore.getState().settings.showKeyPassages).toBe(true);
    expect(hidden()).toBe(false);
  });

  it('on a phone lists them in a sheet with the legend, and the switch is there too', async () => {
    atDesktop(false);
    Element.prototype.scrollIntoView = vi.fn();
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Passaggi chiave (2), evidenziati automaticamente' }));
    const sheet = screen.getByRole('dialog', { name: 'Passaggi chiave' });
    expect(within(sheet).getByText('Evidenziati automaticamente: non sono le tue evidenziazioni.')).toBeInTheDocument();
    expect(within(sheet).getAllByRole('button').slice(1).map((b) => b.textContent)).toEqual([
      'Principio di diritto: «il fornitore che consegna in ritardo la…»',
      'Dispositivo: «La Corte accoglie il ricorso»',
      'Nascondi i passaggi chiave',
    ]);
    await act(async () => {
      fireEvent.click(within(sheet).getByRole('button', { name: /^Dispositivo/ }));
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(screen.queryByRole('dialog', { name: 'Passaggi chiave' })).toBeNull();
    expect(await screen.findByRole('dialog', { name: 'Dispositivo, evidenziato automaticamente' })).toBeInTheDocument();
  });

  it('opens nothing on words the reader has highlighted: they are the reader\'s', async () => {
    const plain = decisionProjection(WITH_PASSAGES);
    appStore.setState({ highlights: [{ id: 'own', normaKey: KEY, articleId: '', text: PRINCIPLE, startOffset: plain.indexOf(PRINCIPLE), color: 'yellow' } as Highlight] });
    const { container } = mount();
    const covered = container.querySelector<HTMLElement>('.highlight-mark [data-key-passage="principio"]')!;
    expect(covered).not.toBeNull();
    await act(async () => { fireEvent.click(covered); });
    expect(screen.queryByRole('dialog', { name: /evidenziato automaticamente/ })).toBeNull();
  });

  it('with the highlights hidden, a passage under one answers again', async () => {
    const plain = decisionProjection(WITH_PASSAGES);
    appStore.setState({ highlights: [{ id: 'own', normaKey: KEY, articleId: '', text: PRINCIPLE, startOffset: plain.indexOf(PRINCIPLE), color: 'yellow' } as Highlight] });
    const { container } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Gestisci evidenziazioni' }));
    fireEvent.click(within(await screen.findByRole('region', { name: 'Evidenziazioni' })).getByRole('button', { name: 'Nascondi' }));
    await waitFor(() => expect(container.querySelector('.highlights-hidden')).not.toBeNull());
    await act(async () => { fireEvent.click(container.querySelector<HTMLElement>('.highlight-mark [data-key-passage="principio"]')!); });
    expect(await screen.findByRole('dialog', { name: 'Principio di diritto, evidenziato automaticamente' })).toBeInTheDocument();
  });

  it('counts none of them among the reader\'s highlights: there is nothing to export', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Gestisci evidenziazioni' }));
    const space = await screen.findByRole('region', { name: 'Evidenziazioni' });
    expect(space).toHaveTextContent('Nessuna evidenziazione');
    expect(within(space).getByRole('button', { name: 'Esporta in .txt' })).toBeDisabled();
  });

  it('leaves a link inside a passage to its own click', async () => {
    const testo: DecisionText = { motivazione: 'Il motivo è fondato.', dispositivo: 'P.Q.M.\n\nLa Corte, visto l\'art. 2043 c.c., accoglie il ricorso.' };
    const { container } = mount(testo);
    const link = container.querySelector<HTMLElement>('[data-key-passage] .citation-hover')!;
    expect(link).not.toBeNull();
    await act(async () => { fireEvent.click(link, { metaKey: true }); });
    expect(screen.queryByRole('dialog', { name: /evidenziato automaticamente/ })).toBeNull();
  });

  it('draws no menu and no mark where the rules find nothing, or for a court they were not measured on', () => {
    const { container, unmount } = mount({ motivazione: 'Il motivo è fondato.' });
    expect(screen.queryByRole('button', { name: /Passaggi chiave/ })).toBeNull();
    expect(container.querySelector('[data-key-passage]')).toBeNull();
    unmount();
    const council = mount(WITH_PASSAGES, { corte: 'consiglio_di_stato', numero: 1, anno: 2024, provvedimento: 'sentenza' } as DecisionIdentity);
    expect(council.container.querySelector('[data-key-passage]')).toBeNull();
  });
});

describe('DecisionReadingSurface — «A margine» closed and opened (Guglielmo, 17/12)', () => {
  const MOTIVAZIONE = { motivazione: 'Il ricorso è fondato.' };
  const surface = () => render(
    <DecisionCardContext.Provider value={<p>Estremi della decisione</p>}>
      <DecisionReadingSurface identity={IDENTITY} testo={MOTIVAZIONE} attributi={{}} />
    </DecisionCardContext.Provider>,
  );
  const column = (container: HTMLElement) => container.querySelector<HTMLElement>('aside[data-spike-decpanel]')!;
  const toggle = () => screen.getByRole('button', { name: 'A margine della decisione' });

  afterEach(() => {
    wideness.value = false;
    act(() => {
      window.localStorage.removeItem('lexcraft:a-margine-chiuso');
      _resetPanelClosedForTests();
    });
  });

  it('in a narrow window the column starts closed, never over the text; its button opens it; ⌘. stays the article\'s', () => {
    const { container } = surface();
    expect(column(container)).not.toBeVisible();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle());
    expect(column(container)).toBeVisible();
    // The narrow column is this reader's own: ⌘. is left to the one switch of the margins beside a text.
    const key = new KeyboardEvent('keydown', { key: '.', metaKey: true, cancelable: true });
    act(() => { window.dispatchEvent(key); });
    expect(key.defaultPrevented).toBe(false);
    expect(column(container)).toBeVisible();
    fireEvent.click(toggle());
    expect(column(container)).not.toBeVisible();
    // The narrow window's own: nothing remembered for the other readers.
    expect(window.localStorage.getItem('lexcraft:a-margine-chiuso')).toBeNull();
  });

  it('a note asked for from the text opens the column it is written in', async () => {
    const { container } = surface();
    await selectText(container, 3, 10);
    fireEvent.click(await screen.findByTitle('Aggiungi nota (N)'));
    await waitFor(() => expect(column(container)).toBeVisible());
  });

  it('a gloss asked for while the discussion is open, its column closed, opens the column', async () => {
    const { container } = surface();
    fireEvent.click(toggle());
    fireEvent.click(container.querySelector('[data-margin-voice="glosses"] h3 button')!);
    fireEvent.click(toggle());
    expect(column(container)).not.toBeVisible();
    await selectText(container, 3, 10);
    fireEvent.click(await screen.findByRole('button', { name: 'Discuti con i colleghi' }));
    await waitFor(() => expect(column(container)).toBeVisible());
  });

  it('«Crea scheda» opens a new card with the words and this decision (T212)', async () => {
    const { container } = surface();
    await selectText(container, 3, 10);
    fireEvent.click(await screen.findByRole('button', { name: 'Crea scheda' }));
    expect(await screen.findByRole('dialog', { name: 'Nuova scheda' })).toBeInTheDocument();
    expect((screen.getByLabelText('Risposta') as HTMLTextAreaElement).value).not.toBe('');
    expect(screen.getByRole('button', { name: /^Togli la sentenza (Cass\.|Corte|Cons\.|TAR|Trib\.)/ })).toBeInTheDocument();
  });

  it('«Condividi il passaggio» opens the short composer of the glosses, in their column (T212)', async () => {
    const { container } = surface();
    await selectText(container, 3, 10);
    fireEvent.click(await screen.findByRole('button', { name: 'Condividi il passaggio' }));
    await waitFor(() => expect(column(container)).toBeVisible());
    expect(await screen.findByRole('group', { name: 'Che cos’è questo passaggio' })).toBeInTheDocument();
  });

  it('closed with ⌘. while the focus is inside, the focus goes to its switch', () => {
    wideness.value = true;
    const { container } = surface();
    const inside = column(container).querySelector<HTMLElement>('button')!;
    inside.focus();
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(column(container)).not.toBeVisible();
    expect(toggle()).toHaveFocus();
  });

  it('beside the text it is the one switch of every margin, remembered; the text alone takes the room', () => {
    wideness.value = true;
    const { container } = surface();
    expect(column(container)).toBeVisible();
    fireEvent.click(toggle());
    expect(column(container)).not.toBeVisible();
    expect(container.querySelector('[data-spike-decreader]')).toHaveAttribute('data-margin-closed');
    expect(window.localStorage.getItem('lexcraft:a-margine-chiuso')).toBe('1');
    fireEvent.click(toggle());
    expect(column(container)).toBeVisible();
  });
});
