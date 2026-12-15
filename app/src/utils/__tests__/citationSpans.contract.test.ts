import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { renderArticleHtml } from '../articleRender';
import { parseArticleStructure } from '../articleStructure';
import { wrapCitationsBeforeNotes, wrapCitationsInHtml } from '../citationMatcher';
import { wrapDecisionCitationsInHtml } from '../decisionCitationMatcher';
import { citationMarks, type CitationSpan, type ReadNorm, type SpansAnswer } from '../citationSpans';
import { sanitizeHTML } from '../sanitizeHtml';
import { CITATION_SPANS_ROUTE, CITATIONS_CONTRACT } from '../../services/citationSpansService';

// The core and the web meet in conventions/contract/citations.json: the core's suite gives these answers for these
// texts, and here the web draws them. The examples are hand-written: they say nothing of how well citex reads.

interface Example { id: string; text: string; context: ReadNorm; answer: SpansAnswer & { spans: CitationSpan[]; region: { start: number; end: number } } }
interface Contract { contract: string; route: string; examples: Example[] }

function contract(from: string): Contract {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'contract', 'citations.json');
    if (existsSync(candidate)) return JSON.parse(readFileSync(candidate, 'utf8')) as Contract;
    if (dirname(dir) === dir) throw new Error('conventions/contract/citations.json not found above ' + from);
  }
}
const CONTRACT = contract(__dirname);

function draw(text: string, answer: SpansAnswer | null, read: ReadNorm) {
  const structure = parseArticleStructure(text);
  const read_ = citationMarks(text, structure.updates?.start ?? null, answer, read);
  const html = renderArticleHtml({ raw: text, structure, highlights: [], annotations: [], citations: read_?.marks });
  const page = document.createElement('template');
  page.innerHTML = sanitizeHTML(wrapDecisionCitationsInHtml((read_ ? wrapCitationsBeforeNotes : wrapCitationsInHtml)(html, read)));
  const links = [...page.content.querySelectorAll<HTMLElement>('.citation-hover')];
  return {
    text: page.content.textContent ?? '',
    dropped: read_?.dropped,
    links: links.map((a): Record<string, unknown> => ({ text: a.textContent, ...JSON.parse(a.dataset.citation!) })),
    open: [...page.content.querySelectorAll<HTMLElement>('.citation-open')].map((a) => ({ text: a.textContent, title: a.title })),
  };
}

const example = (id: string): Example => CONTRACT.examples.find((e) => e.id === id)!;

describe('the citations contract, drawn', () => {
  it('names the route and the contract this app speaks', () => {
    expect([CONTRACT.route, CONTRACT.contract]).toEqual([CITATION_SPANS_ROUTE, CITATIONS_CONTRACT]);
  });

  it.each(CONTRACT.examples.map((e) => [e.id, e] as const))('%s: every span on its words, and not a character moved', (_, e) => {
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.dropped).toBe(0);
    expect(drawn.text).toBe(e.text.replace(/\n/g, ''));
    const opens = e.answer.spans.filter((s) => (s.status === 'resolved' || s.status === 'deduced') && s.norm?.numero_articolo);
    const inNotes = drawn.links.slice(drawn.links.length - opens.length);
    expect(inNotes.map((l) => [l.text, l.act_type, l.article])).toEqual(
      opens.map((s) => [s.text, s.norm!.tipo_atto, s.norm!.numero_articolo]));
    for (const s of e.answer.spans.filter((x) => x.status === 'unresolved')) {
      expect(inNotes.some((l) => l.text === s.text)).toBe(false);
    }
  });

  // contracts #6: the core joins «(con l'art. N)» to the amending act named in the sentence (source «context»).
  it("the amending act's own article opens the amending act, never the act being read", () => {
    const e = example('note-cp-241-92');
    expect(draw(e.text, null, e.context).links.map((l) => l.text)).not.toContain('art. 5, comma 2');
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.links.map((l) => l.text)).toEqual(['art. 5, comma 2', '241', '276', '280', '283', '284', '285', '286', '289', '295', 'art. 12, comma 1']);
    for (const text of ['art. 5, comma 2', 'art. 12, comma 1']) {
      expect(drawn.links.find((l) => l.text === text)).toMatchObject({ act_type: 'legge', act_number: '304' });
    }
    expect(drawn.open).toEqual([{ text: 'L. 29 maggio 1982, n. 304', title: 'l. 304/1982' }]);
  });

  it('an article given by the context says so, and a generic reference stays plain text', () => {
    const e = example('synthetic-context-act');
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.links.find((l) => l.text === 'art. 99')).toEqual({ text: 'art. 99', act_type: 'codice penale', article: '99', confidence: 0.7, fromContext: true });
    expect(drawn.links.find((l) => l.text === 'art. 2')).toMatchObject({ act_type: 'decreto legislativo', act_number: '1', article: '2' });
    expect(drawn.open).toContainEqual({ text: 'articolo 4', title: "Riferimento trovato: l'atto non è indicato qui" });
    expect(drawn.open.map((o) => o.text)).not.toContain('Tale norma');
  });

  it('above the notes the parser goes on as before', () => {
    const e = example('text-cp-640-notes');
    const above = (answer: SpansAnswer | null) => {
      const { links } = draw(e.text, answer, e.context);
      const body = e.text.slice(0, e.answer.region.start);
      return links.filter((l) => body.includes(String(l.text)));
    };
    expect(above(e.answer).map((l) => l.text)).toEqual(expect.arrayContaining(
      draw(e.text.slice(0, e.answer.region.start), null, e.context).links.map((l) => l.text)));
  });
});

describe('what is not to be trusted', () => {
  const e = example('note-cp-241-92');
  // The span of «241», whatever its place in the list (contracts #6 put the amending act's article before it).
  const at241 = e.answer.spans.findIndex((x) => x.text === '241');
  const changed = (change: (a: Example['answer']) => void): SpansAnswer => {
    const answer = structuredClone(e.answer);
    change(answer);
    return answer;
  };

  it('a span whose text is not at its offsets is dropped and counted, and the parser has its words again', () => {
    const drawn = draw(e.text, changed((a) => { a.spans[at241].start += 1; a.spans[at241].end += 1; }), e.context);
    expect(drawn.dropped).toBe(1);
    // «articoli 241, … e 295 del codice penale»: explicit, so the parser reads it too.
    expect(drawn.links.find((l) => l.text === '241')).toMatchObject({ act_type: 'codice penale', article: '241' });
    expect(drawn.text).toBe(e.text.replace(/\n/g, ''));
  });

  it('an explicit citation citex missed keeps the parser’s link, a bare article does not', () => {
    const text = "AGGIORNAMENTO (1)\n\n La modifica dell'art. 7 del d.lgs. 196/2003 e dell'art. 9 resta ferma.";
    const empty: SpansAnswer = { sha256: 'x', status: 'ready', region: { start: 0, end: text.length }, spans: [] };
    expect(draw(text, empty, e.context).links).toMatchObject([{ act_type: 'decreto legislativo', act_number: '196', article: '7' }]);
  });

  it('any other status, or an answer for other words, leaves the parser everywhere', () => {
    const today = draw(e.text, null, e.context).links;
    expect(today.length).toBeGreaterThan(0);
    for (const status of ['pending', 'unknown', 'too_long', 'busy', 'unavailable', 'disabled', 'nuovo']) {
      expect(draw(e.text, { sha256: 'x', status }, e.context).links).toEqual(today);
    }
    expect(draw(e.text, changed((a) => { a.region.end -= 1; }), e.context).links).toEqual(today);
    expect(citationMarks('Testo senza note.', null, e.answer, e.context)).toBeNull();
  });

  it('a title or an act’s name cannot leave its attribute', () => {
    const drawn = draw(e.text, changed((a) => { a.spans[at241].norm!.tipo_atto = '"><img src=x onerror=alert(1)>'; }), e.context);
    expect(drawn.text).toBe(e.text.replace(/\n/g, ''));
    expect(drawn.links.find((l) => l.text === '241')?.act_type).toBe('"><img src=x onerror=alert(1)>');
  });
});

