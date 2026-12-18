import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { renderArticleHtml } from '../articleRender';
import { parseArticleStructure } from '../articleStructure';
import { wrapCitationsBeforeNotes, wrapCitationsInHtml } from '../citationMatcher';
import { wrapDecisionCitationsInHtml } from '../decisionCitationMatcher';
import { citationMarks, type CitationSpan, type ReadNorm, type SpansAnswer } from '../citationSpans';
import { sanitizeHTML } from '../sanitizeHtml';
import { decisionCitationMarks } from '../decisionCitationSpans';
import { decisionProjection, renderDecisionHtml } from '../decisionRender';
import { CITATION_SPANS_ROUTE, CITATIONS_CONTRACT } from '../../services/citationSpansService';

// The core and the web meet in conventions/contract/citations.json: the core's suite gives these answers for these
// texts, and here the web draws them. The examples are hand-written: they say nothing of how well citex reads.

interface Example { id: string; text: string; context: ReadNorm & { surface: string }; answer: SpansAnswer & { spans: CitationSpan[]; region: { start: number; end: number } } }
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
  // As ArticleTabContent does: with the whole text read, no pass of the parser's own.
  const normLinked = read_?.whole ? html : (read_ ? wrapCitationsBeforeNotes : wrapCitationsInHtml)(html, read);
  page.innerHTML = sanitizeHTML(wrapDecisionCitationsInHtml(normLinked));
  const links = [...page.content.querySelectorAll<HTMLElement>('.citation-hover')];
  return {
    text: page.content.textContent ?? '',
    dropped: read_?.dropped,
    whole: read_?.whole,
    // The links drawn dashed, with the rule the core gave.
    deduced: links.filter((a) => a.classList.contains('citation-deduced')).map((a) => [a.textContent, a.dataset.deducedRule]),
    links: links.map((a): Record<string, unknown> => ({ text: a.textContent, ...JSON.parse(a.dataset.citation!) })),
    open: [...page.content.querySelectorAll<HTMLElement>('.citation-open')].map((a) => ({ text: a.textContent, title: a.title })),
  };
}

const example = (id: string): Example => CONTRACT.examples.find((e) => e.id === id)!;
const linked = (s: CitationSpan) => (s.status === 'resolved' || s.status === 'deduced') && Boolean(s.norm?.numero_articolo);

describe('the citations contract, drawn', () => {
  it('names the route and the contract this app speaks', () => {
    expect([CONTRACT.route, CONTRACT.contract]).toEqual([CITATION_SPANS_ROUTE, CITATIONS_CONTRACT]);
  });

  // The surface decision (a block of a decision's testo) is the decisions' reader's: drawn below, by `renderDecisionHtml`.
  const ARTICLE_READER = CONTRACT.examples.filter((e) => e.context.surface === 'note' || e.context.surface === 'article');

  it('has the examples of the surfaces note and article to draw', () => {
    expect(new Set(ARTICLE_READER.map((e) => e.context.surface))).toEqual(new Set(['note', 'article']));
  });

  it.each(ARTICLE_READER.filter((e) => e.context.surface === 'note').map((e) => [e.id, e] as const))('%s: every span on its words, and not a character moved', (_, e) => {
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.dropped).toBe(0);
    expect(drawn.text).toBe(e.text.replace(/\n/g, ''));
    const opens = e.answer.spans.filter(linked);
    const inNotes = drawn.links.slice(drawn.links.length - opens.length);
    expect(inNotes.map((l) => [l.text, l.act_type, l.article])).toEqual(
      opens.map((s) => [s.text, s.norm!.tipo_atto, s.norm!.numero_articolo]));
    for (const s of e.answer.spans.filter((x) => x.status === 'unresolved')) {
      expect(inNotes.some((l) => l.text === s.text)).toBe(false);
    }
  });

  // The surface article: the whole text is citex's, every norm link of the article comes from the marks.
  it.each(ARTICLE_READER.filter((e) => e.context.surface === 'article').map((e) => [e.id, e] as const))('%s: the whole article drawn from the marks, and not a character moved', (_, e) => {
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.whole).toBe(true);
    expect(drawn.dropped).toBe(0);
    expect(drawn.text).toBe(e.text.replace(/\n/g, ''));
    const opens = e.answer.spans.filter(linked);
    expect(opens.length).toBeGreaterThan(0);
    // Every resolved or deduced span with an article is a link on its words, in the text's order; and no other link but
    // the parser's own where citex is silent: the heading's «Art. 12» (the act being read's own number, as it ever was).
    expect(drawn.links.filter((l) => l.text !== 'Art. 12').map((l) => [l.text, l.act_type, l.article])).toEqual(
      opens.map((s) => [s.text, s.norm!.tipo_atto, s.norm!.numero_articolo]));
    // The deduced ones are drawn dashed and name their rule; the resolved ones are the plain link.
    expect(drawn.deduced).toEqual(e.answer.spans.filter((s) => s.status === 'deduced').map((s) => [s.text, s.deduced!.rule]));
    for (const s of e.answer.spans.filter((x) => x.status === 'deduced')) {
      expect(drawn.links.find((l) => l.text === s.text)).toMatchObject({ fromContext: true, deducedRule: s.deduced!.rule });
    }
    // What is found and not resolved is never a link, and its reason is on it.
    for (const s of e.answer.spans.filter((x) => x.status === 'unresolved')) {
      expect(drawn.links.some((l) => l.text === s.text)).toBe(false);
      expect(drawn.open.some((o) => o.text === s.text)).toBe(true);
    }
  });

  it('the article surface: a reference held back is marked with its reason, and the act’s own name has no link', () => {
    const e = example('synthetic-article-surface');
    const drawn = draw(e.text, e.answer, e.context);
    expect(drawn.open).toContainEqual({ text: 'art. 9', title: 'Riferimento trovato: l’atto non è certo' });
    expect(drawn.open).toContainEqual({ text: 'L. 2 marzo 2001, n. 50', title: 'l. 50/2001' });
    expect(drawn.links.find((l) => l.text === 'art. 7')).toMatchObject({ act_type: 'codice civile', article: '7', deducedRule: 'context_act' });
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
    expect(drawn.links.find((l) => l.text === 'art. 99')).toEqual({ text: 'art. 99', act_type: 'codice penale', article: '99', confidence: 0.7, fromContext: true, deducedRule: 'context_act' });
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

describe('the citations contract, drawn in a decision', () => {
  const e = example('synthetic-decision-block');
  const testo = { motivazione: e.text };
  const drawnDecision = (answer: SpansAnswer = e.answer) => {
    const plain = decisionProjection(testo);
    const read = decisionCitationMarks(testo, { motivazione: answer.sha256 }, { motivazione: answer }, plain)!;
    const page = document.createElement('template');
    page.innerHTML = sanitizeHTML(wrapDecisionCitationsInHtml(
      renderDecisionHtml({ testo, highlights: [], annotations: [], citations: read.marks }), { within: 'cassazione' }));
    return { read, page: page.content, plain };
  };

  it('every span on its words, and not a character moved', () => {
    const { read, page, plain } = drawnDecision();
    expect(read.dropped).toBe(0);
    expect(page.textContent).toBe(plain);
    expect(plain).toBe(e.text.replace(/\n/g, ''));
    const links = [...page.querySelectorAll<HTMLElement>('.citation-hover')];
    expect(links.map((a) => [a.textContent, JSON.parse(a.dataset.citation!).act_type, JSON.parse(a.dataset.citation!).article]))
      .toEqual([['art. 2043 c.c.', 'codice civile', '2043']]);
    // No act is being read: nothing in the answer is given one.
    expect(links[0].classList.contains('citation-deduced')).toBe(false);
  });

  it('what is found and not resolved is marked with its reason and never a link; the decision cited is the other reader\'s', () => {
    const { page } = drawnDecision();
    expect([...page.querySelectorAll<HTMLElement>('.citation-open')].map((a) => [a.textContent, a.title]))
      .toEqual([['art. 2 cit.', "Riferimento trovato: l'atto non è indicato qui"]]);
    expect([...page.querySelectorAll('.citation-hover')].some((a) => a.textContent === 'art. 2 cit.')).toBe(false);
    // «Cass. civ., Sez. III, n. 1234/2020» is no norm link: the decisions' reader takes it.
    expect([...page.querySelectorAll('.decision-cite')].map((a) => a.textContent).join('')).toContain('Cass. civ., Sez. III, n. 1234/2020');
    expect(page.querySelector('.decision-cite')!.closest('.citation-hover')).toBeNull();
  });
});

describe('the region the answer read', () => {
  const e = example('synthetic-article-surface');
  const whole = (text: string): SpansAnswer => ({ sha256: 'x', status: 'ready', region: { start: 0, end: text.length }, spans: [] });

  it('the whole text is a valid region whatever the notes are, null included', () => {
    for (const notes of [null, 0, 40]) {
      expect(citationMarks(e.text, notes, e.answer, e.context)).toMatchObject({ whole: true, dropped: 0 });
    }
    // With no span the parser still fills what is explicit, over the whole text.
    const text = "Art. 12.\n\nSi applica l'art. 7 del d.lgs. 196/2003, e l'art. 9.";
    const filled = citationMarks(text, null, whole(text), e.context)!;
    expect(filled.whole).toBe(true);
    // The parser's own reading: the heading's number and the bare article go to the act being read.
    expect(filled.marks.map((m) => text.slice(m.start, m.end))).toEqual(['Art. 12', 'art. 7 del d.lgs. 196/2003', 'art. 9']);
  });

  it('where citex is silent the parser stays: a bare article goes to the act being read, but never over a span citex returned', () => {
    const text = "Rubrica.\n\nSi vedano l'art. 9 e gli artt. 3, 4 e 5, nonché l'art. 11.\n\nAGGIORNAMENTO (1)\n\n La modifica dell'art. 7 resta ferma.";
    const at = (t: string) => ({ start: text.indexOf(t), end: text.indexOf(t) + t.length, text: t });
    const answer = (spans: CitationSpan[]): SpansAnswer => ({ sha256: 'x', status: 'ready', region: { start: 0, end: text.length }, spans });
    const held: CitationSpan = { id: 's1', ...at('art. 11'), kind: 'rinvio', status: 'unresolved', reason: 'not_certain', norm: null, deduced: null };
    const drawn = draw(text, answer([held]), e.context);
    expect(drawn.whole).toBe(true);
    // The bare articles of the body: the act being read (the code). The one citex held back, and the notes' bare one, no.
    expect(drawn.links.map((l) => [l.text, l.act_type, l.article])).toEqual([
      ['art. 9', 'codice civile', '9'], ['3', 'codice civile', '3'], ['4', 'codice civile', '4'], ['5', 'codice civile', '5'],
    ]);
    expect(drawn.open).toContainEqual({ text: 'art. 11', title: 'Riferimento trovato: l’atto non è certo' });
    expect(drawn.text).toBe(text.replace(/\n/g, ''));
    // With no span on it, the same words are linked: the parser's own reading.
    expect(draw(text, answer([]), e.context).links.map((l) => l.text)).toEqual(['art. 9', '3', '4', '5', 'art. 11']);
  });

  it('a region inside the notes is not the whole text, and one that starts before them is refused', () => {
    const text = 'Art. 1.\n\nCorpo.\n\nAGGIORNAMENTO (1)\n\n La L. 2 marzo 2001, n. 50 dispone.';
    const start = text.indexOf('AGGIORNAMENTO');
    const inNotes: SpansAnswer = { sha256: 'x', status: 'ready', region: { start, end: text.length }, spans: [] };
    expect(citationMarks(text, start, inNotes, e.context)).toMatchObject({ whole: false });
    expect(citationMarks(text, null, inNotes, e.context)).toBeNull();
    expect(citationMarks(text, start, { ...inNotes, region: { start: start - 3, end: text.length } }, e.context)).toBeNull();
    expect(citationMarks(text, start, { ...inNotes, region: { start: 3, end: text.length } }, e.context)).toBeNull();
    expect(citationMarks(text, null, { ...inNotes, region: { start: 0, end: text.length - 1 } }, e.context)).toBeNull();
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


// Every decision example of the contract, however its block is served: blanks at its edges, a citation over a line
// break (the renderer draws it on each line), a character outside the BMP before the spans.
describe.each(CONTRACT.examples.filter((x) => x.context.surface === 'decision').map((x) => [x.id, x] as const))(
  'the citations contract, decision example %s', (_, e) => {
    it('every span on its words, and not a character moved', () => {
      const testo = { motivazione: e.text };
      const plain = decisionProjection(testo);
      const read = decisionCitationMarks(testo, { motivazione: e.answer.sha256 }, { motivazione: e.answer }, plain)!;
      expect(read.dropped).toBe(0);
      const page = document.createElement('template');
      page.innerHTML = sanitizeHTML(renderDecisionHtml({ testo, highlights: [], annotations: [], citations: read.marks }));
      expect(page.content.textContent).toBe(plain);
      const opens = e.answer.spans.filter((s) => (s.status === 'resolved' || s.status === 'deduced') && s.norm?.numero_articolo);
      expect([...page.content.querySelectorAll('.citation-hover')].map((a) => a.textContent).join(''))
        .toBe(opens.map((s) => s.text.replace(/\n/g, '')).join(''));
      for (const s of e.answer.spans.filter((x) => x.status === 'unresolved')) {
        expect([...page.content.querySelectorAll('.citation-hover')].some((a) => a.textContent === s.text)).toBe(false);
      }
    });
  });
