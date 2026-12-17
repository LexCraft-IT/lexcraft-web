import { describe, expect, it } from 'vitest';
import { decisionCitationMarks, type DecisionBlockKey } from '../decisionCitationSpans';
import { decisionBlocks, decisionProjection, renderDecisionHtml } from '../decisionRender';
import { wrapDecisionCitationsInHtml } from '../decisionCitationMatcher';
import { sanitizeHTML } from '../sanitizeHtml';
import type { CitationSpan, SpansAnswer } from '../citationSpans';
import type { DecisionText } from '../../types/decisions';

// A decision's blocks are read each by its own answer, in its own projection; the marks are the whole text's. The blocks
// here have blanks at their edges (stripped), newlines inside (invisible) and an astral character before a span (two units).
const TESTO: DecisionText = {
  epigrafe: '  \nTribunale 😀 di Roma, art. 12 c.p.c.\nsezione prima.\n',
  motivazione: "\n Vista l'art. 2043 c.c. 😀 e l'art. 5\nnonché il d.lgs.\n196/2003.\n  ",
  dispositivo: "P.Q.M. 😀 si applica l'art. 2 della legge 241/1990.",
};
const PLAIN = decisionProjection(TESTO);
const FINGERPRINTS: Partial<Record<DecisionBlockKey, string>> = { epigrafe: 'e', motivazione: 'm', dispositivo: 'd' };

/** A span on `words` of the block, counted in the block's own projection, as the core counts it. */
function span(key: DecisionBlockKey, words: string, extra: Partial<CitationSpan>): CitationSpan {
  const block = decisionBlocks(TESTO).find((b) => b.key === key)!;
  const projection = block.text.replace(/\n/g, '');
  const at = projection.indexOf(words.replace(/\n/g, ''));
  return {
    id: words, start: at, end: at + words.length, projection_start: at, projection_end: at + words.replace(/\n/g, '').length,
    text: words, kind: 'norma', status: 'resolved', reason: null, norm: null, deduced: null, ...extra,
  };
}
const answer = (sha: string, spans: CitationSpan[], status = 'ready'): SpansAnswer => ({ sha256: sha, status, spans });
const civile = { tipo_atto: 'codice civile', data: null, numero_atto: null, allegato: null };

const ANSWERS = (): Partial<Record<DecisionBlockKey, SpansAnswer>> => ({
  epigrafe: answer('e', []),
  motivazione: answer('m', [
    span('motivazione', "art. 2043 c.c.", { norm: { ...civile, numero_articolo: '2043' } }),
    // The words span a line break: the span's text keeps it, the projection does not.
    span('motivazione', "d.lgs.\n196/2003", { kind: 'norma', status: 'identified' }),
    span('motivazione', "art. 5", { kind: 'rinvio', status: 'unresolved', reason: 'act_named_elsewhere' }),
  ]),
  dispositivo: answer('d', [
    span('dispositivo', "art. 2 della legge 241/1990", { norm: { tipo_atto: 'legge', data: '1990-08-07', numero_atto: '241', numero_articolo: '2', allegato: null } }),
  ]),
});

const draw = (answers: Partial<Record<DecisionBlockKey, SpansAnswer>>) => {
  const read = decisionCitationMarks(TESTO, FINGERPRINTS, answers, PLAIN);
  const page = document.createElement('template');
  page.innerHTML = sanitizeHTML(wrapDecisionCitationsInHtml(
    renderDecisionHtml({ testo: TESTO, highlights: [], annotations: [], citations: read?.marks }), { within: 'cassazione' }));
  return { read, page: page.content };
};

describe('citex over a decision, block by block', () => {
  it('puts each span at its block\'s start plus its own offset, whatever the edges and the astral characters before it', () => {
    const { read } = draw(ANSWERS());
    expect(read!.dropped).toBe(0);
    // Every mark is, in the whole projection, exactly its words: the blocks before it count by their stripped length.
    expect(read!.marks.map((m) => PLAIN.slice(m.start, m.end))).toEqual(expect.arrayContaining([
      'art. 2043 c.c.', 'art. 5', 'art. 2 della legge 241/1990',
    ]));
    // The edge blanks are not in the projection and the newlines neither: the starts follow from the blocks alone.
    const blocks = decisionBlocks(TESTO);
    expect(blocks.map((b) => b.start)).toEqual([0, blocks[0].text.replace(/\n/g, '').length, blocks[0].text.replace(/\n/g, '').length + blocks[1].text.replace(/\n/g, '').length]);
    const twoThousandFortyThree = read!.marks.find((m) => PLAIN.slice(m.start, m.end) === 'art. 2043 c.c.')!;
    expect(twoThousandFortyThree.start).toBe(blocks[1].start + blocks[1].text.replace(/\n/g, '').indexOf('art. 2043 c.c.'));
  });

  it('draws the whole text, every norm link from the marks, the parser filling where citex is silent, and not a character moved', () => {
    const { page } = draw(ANSWERS());
    expect(page.textContent).toBe(PLAIN);
    const links = [...page.querySelectorAll<HTMLElement>('.citation-hover')].map((a) => [a.textContent, JSON.parse(a.dataset.citation!)]);
    expect(links.map(([text]) => text)).toEqual([
      // The epigrafe has no span: the parser's own reading, with no act being read.
      'art. 12 c.p.c.', 'art. 2043 c.c.', 'art. 2 della legge 241/1990',
    ]);
    expect(links[2][1]).toMatchObject({ act_type: 'legge', act_number: '241', date: '1990-08-07', article: '2' });
    // A mark over words that run across a line break is drawn on each line, as the parser's links are.
    expect([...page.querySelectorAll<HTMLElement>('.citation-open')].map((a) => [a.textContent, a.title])).toEqual([
      ['art. 5', "Riferimento trovato: l'atto non è indicato qui"],
      ['d.lgs.', 'Atto riconosciuto: il testo non è disponibile in LexCraft'],
      ['196/2003', 'Atto riconosciuto: il testo non è disponibile in LexCraft'],
    ]);
  });

  it('a span that does not land on its words is dropped and counted, and the parser has the words again', () => {
    const answers = ANSWERS();
    const shifted = answers.dispositivo!.spans![0];
    shifted.projection_start! += 1;
    shifted.projection_end! += 1;
    const { read, page } = draw(answers);
    expect(read!.dropped).toBe(1);
    expect([...page.querySelectorAll('.citation-hover')].map((a) => a.textContent)).toContain('art. 2 della legge 241/1990');
    expect(page.textContent).toBe(PLAIN);
    // Out of its block, or with no place at all: the same.
    for (const change of [(s: CitationSpan) => { s.projection_end = 99999; }, (s: CitationSpan) => { delete s.projection_start; }]) {
      const other = ANSWERS();
      change(other.motivazione!.spans![0]);
      expect(decisionCitationMarks(TESTO, FINGERPRINTS, other, PLAIN)!.dropped).toBe(1);
    }
  });

  it('is null (the reader keeps its parser) while a block has no ready answer, or no fingerprint', () => {
    const pending = ANSWERS();
    pending.dispositivo = answer('d', [], 'pending');
    expect(decisionCitationMarks(TESTO, FINGERPRINTS, pending, PLAIN)).toBeNull();
    const missing = ANSWERS();
    delete missing.epigrafe;
    expect(decisionCitationMarks(TESTO, FINGERPRINTS, missing, PLAIN)).toBeNull();
    expect(decisionCitationMarks(TESTO, { epigrafe: 'e', motivazione: 'm' }, ANSWERS(), PLAIN)).toBeNull();
    expect(decisionCitationMarks(TESTO, undefined, ANSWERS(), PLAIN)).toBeNull();
    // A block with nothing in it has nothing to read.
    expect(decisionCitationMarks({ motivazione: '  \n ' }, undefined, {}, '')).toBeNull();
    expect(decisionCitationMarks({ motivazione: 'Testo.', dispositivo: '\n' }, { motivazione: 'm' }, { motivazione: answer('m', []) }, 'Testo.')).toEqual({ marks: [], dropped: 0 });
  });

  it('draws with a highlight over a citation: the marks nest, no character moves', () => {
    const { read } = draw(ANSWERS());
    const at = PLAIN.indexOf('2043');
    const html = renderDecisionHtml({
      testo: TESTO, annotations: [], citations: read!.marks,
      highlights: [{ id: 'h', normaKey: 'k', articleId: '', rangeSerialized: '', text: '2043 c.c. 😀', color: 'yellow', startOffset: at } as never],
    });
    const page = document.createElement('div');
    page.innerHTML = html;
    expect(page.textContent).toBe(PLAIN);
    expect(page.querySelector('mark')).not.toBeNull();
    // The highlight cuts the link in two pieces, which together are its words.
    expect([...page.querySelectorAll('.citation-hover')].map((a) => a.textContent).join('|')).toContain('art. |2043 c.c.');
  });
});
