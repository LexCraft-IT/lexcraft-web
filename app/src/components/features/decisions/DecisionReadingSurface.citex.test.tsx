import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { appStore } from '../../../store/useAppStore';
import type { DecisionIdentity, DecisionText } from '../../../types/decisions';
import { decisionBlocks, decisionProjection } from '../../../utils/decisionRender';
import type { CitationSpan } from '../../../utils/citationSpans';
const wideness = vi.hoisted(() => ({ value: false }));
vi.mock('../../../hooks/useWideEnough', () => ({ useWideEnough: () => wideness.value }));
import { DecisionReadingSurface } from './DecisionReadingSurface';

// citex's links in a decision's text (T204): with every block's answer they are the norm links; without, the parser's own,
// as ever.
const IDENTITY: DecisionIdentity = { corte: 'cassazione', archivio: 'civile', numero: 99999, anno: 2024 };
const TESTO: DecisionText = {
  epigrafe: 'LA CORTE DI CASSAZIONE\nsezione terza civile',
  motivazione: 'Il ricorrente invoca l\'art. 2043 c.c. e,\n\nquanto al termine, l\'art. 5 della stessa disciplina.',
  dispositivo: 'P.Q.M. rigetta il ricorso.',
};
// The hook keeps a ready answer by its fingerprint: a test of its own has fingerprints of its own.
const shas = (salt: string) => ({ epigrafe: `${salt}a`.padEnd(64, '0'), motivazione: `${salt}b`.padEnd(64, '0'), dispositivo: `${salt}c`.padEnd(64, '0') });
const PLAIN = decisionProjection(TESTO);

const span = (words: string, extra: Partial<CitationSpan>): CitationSpan => {
  const projection = decisionBlocks(TESTO).find((b) => b.key === 'motivazione')!.text.replace(/\n/g, '');
  const at = projection.indexOf(words);
  return { id: words, start: at, end: at + words.length, projection_start: at, projection_end: at + words.length, text: words,
    kind: 'norma', status: 'resolved', reason: null, norm: null, deduced: null, ...extra };
};
const READY = (sha256: string, spans: CitationSpan[]) => ({ sha256, status: 'ready', spans });
const civile = { tipo_atto: 'codice civile', data: null, numero_atto: null, allegato: null };
const ANSWERS = (SHA: ReturnType<typeof shas>) => [
  READY(SHA.epigrafe, []),
  READY(SHA.motivazione, [
    // citex reads it as the code's article 2043, drawn deduced here, and holds «art. 5» back.
    span('art. 2043 c.c.', { status: 'deduced', deduced: { rule: 'ivi' }, norm: { ...civile, numero_articolo: '2043' } }),
    span('art. 5', { kind: 'rinvio', status: 'unresolved', reason: 'not_certain' }),
  ]),
  READY(SHA.dispositivo, []),
];

const textOf = (root: Element) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let out = '';
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out += n.nodeValue;
  return out;
};
const answersWith = (items: object[]) => vi.spyOn(globalThis, 'fetch').mockImplementation((input) => (String(input) === '/extract_citations_spans'
  ? Promise.resolve(new Response(JSON.stringify({ contract: 'citations/1', items })))
  : Promise.resolve(new Response('[]'))) as Promise<Response>);
const asked = (fetchMock: ReturnType<typeof answersWith>) => fetchMock.mock.calls.filter(([input]) => String(input) === '/extract_citations_spans');

beforeEach(() => {
  appStore.setState({ searchTrigger: null, readingBackStack: [], highlights: [], annotations: [], loadHighlightsForArticle: vi.fn(), loadAnnotationsForArticle: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe('DecisionReadingSurface with citex\'s spans', () => {
  it('asks the blocks once, with the surface decision, and draws the links from the answers', async () => {
    const SHA = shas('1');
    const fetchMock = answersWith(ANSWERS(SHA));
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} testoSha256={SHA} attributi={{}} />);
    await waitFor(() => expect(container.querySelector('.citation-deduced')).not.toBeNull());
    expect(asked(fetchMock)).toHaveLength(1);
    expect(JSON.parse(String((asked(fetchMock)[0][1] as RequestInit).body)).items).toEqual(
      [SHA.epigrafe, SHA.motivazione, SHA.dispositivo].map((sha256) => ({ sha256, context: { surface: 'decision' } })));
    const text = container.querySelector('.vlx-decision')!;
    expect([...text.querySelectorAll('.citation-hover')].map((a) => a.textContent)).toEqual(['art. 2043 c.c.']);
    expect(text.querySelector('.citation-deduced')).toHaveAttribute('data-deduced-rule', 'ivi');
    expect(text.querySelector('.citation-open')).toHaveAttribute('title', 'Riferimento trovato: l’atto non è certo');
    expect(textOf(text)).toBe(PLAIN);
  });

  it('with no fingerprints it is the page as it was: nothing asked, and the same html as with answers that never come', async () => {
    const SHA = shas('2');
    const fetchMock = answersWith([]);
    const plain = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} attributi={{}} />);
    const today = plain.container.querySelector('.vlx-decision')!.innerHTML;
    plain.unmount();
    expect(asked(fetchMock)).toHaveLength(0);
    expect(today).toContain('class="citation-hover"');

    // Answers that are not ready (a switch off, a service down): the parser's links stand, byte for byte.
    fetchMock.mockRestore();
    const disabled = answersWith(Object.values(SHA).map((sha256) => ({ sha256, status: 'disabled' })));
    const withSha = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} testoSha256={SHA} attributi={{}} />);
    await waitFor(() => expect(asked(disabled)).toHaveLength(1));
    expect(withSha.container.querySelector('.vlx-decision')!.innerHTML).toBe(today);
  });

  it('while one block has no answer the parser keeps every link, and citex\'s verdict on another is not drawn', async () => {
    const SHA = shas('3');
    const answers = ANSWERS(SHA);
    answersWith([answers[0], answers[1], { sha256: SHA.dispositivo, status: 'unavailable' }]);
    const { container } = render(<DecisionReadingSurface identity={IDENTITY} testo={TESTO} testoSha256={SHA} attributi={{}} />);
    await waitFor(() => expect(document.querySelector('.vlx-decision')).not.toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 50));
    const text = container.querySelector('.vlx-decision')!;
    expect(text.querySelector('.citation-deduced')).toBeNull();
    expect(text.querySelector('.citation-open')).toBeNull();
    expect([...text.querySelectorAll('.citation-hover')].map((a) => a.textContent)).toEqual(['art. 2043 c.c.']);
  });
});
