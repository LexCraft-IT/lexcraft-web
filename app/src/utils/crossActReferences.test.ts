import { describe, expect, it } from 'vitest';
import { crossActReferences } from './crossActReferences';

const legge190 = { tipo_atto: 'legge', numero_atto: '190', data: '2012-11-06' };

describe('crossActReferences', () => {
  it('lists the norms of other acts once each, with how often, in the text\'s order', () => {
    const html = '<div class="vlx-b vlx-comma">ai sensi dell\'articolo 2635 del codice civile e dell\'articolo 97 della Costituzione, '
      + 'nonché dell\'articolo 2635 del codice civile</div>';
    const found = crossActReferences(html, legge190);
    expect(found.map((r) => [r.citation.act_type, r.citation.article, r.count])).toEqual([
      ['codice civile', '2635', 2],
      ['costituzione', '97', 1],
    ]);
    expect(found.every((r) => r.label.length > 0 && r.key.length > 0)).toBe(true);
  });

  it('leaves out a reference inside the act being read', () => {
    const html = '<div class="vlx-b vlx-comma">di cui al comma 2 dell\'articolo 3 e all\'articolo 2043 del codice civile</div>';
    expect(crossActReferences(html, legge190).map((r) => r.citation.article)).toEqual(['2043']);
  });

  it('leaves out the update notes, which cite the acts that changed the text', () => {
    const html = '<div class="vlx-b vlx-comma">come previsto dall\'articolo 2043 del codice civile</div>'
      + '<div class="vlx-updates"><div class="vlx-updates-body">Il D.Lgs. 14 marzo 2013, n. 33 ha disposto (con l\'art. 52) la modifica</div></div>';
    expect(crossActReferences(html, legge190).map((r) => r.citation.article)).toEqual(['2043']);
  });

  it('takes a code cited by name from inside that code as the code itself', () => {
    const html = '<div class="vlx-b vlx-comma">salvo quanto disposto dall\'art. 2043 c.c. e dall\'art. 185 c.p.</div>';
    expect(crossActReferences(html, { tipo_atto: 'codice civile', numero_atto: '262' }).map((r) => r.citation.act_type)).toEqual(['codice penale']);
  });

  it('is empty for a text that cites nothing outside its act', () => {
    expect(crossActReferences('<div class="vlx-b vlx-comma">Qualunque fatto doloso o colposo</div>', { tipo_atto: 'codice civile' })).toEqual([]);
  });
});
