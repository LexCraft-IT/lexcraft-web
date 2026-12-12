import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  decisionKey, decisionPath, formatDecisionCitation, formatDecisionHeading, formatDecisionShort,
  identityFromKey, linkableDecisionPath, notFoundMessage, parseDecisionPath,
} from '../decisionLinks';
import {
  EDU_NAME_MAX, EDU_STATE_NAMES, eduApplicationLabel, eduApplicationPhrase, eduApplicationYear, eduCaseName, eduJudgmentDay, eduLabelName, eduLanguageName,
  eduSectionLabel, eduSectionName, isoDay,
} from '../eduCourt';
import { parseDecisionCitation } from '../decisionCitationParser';
import { parseSentenzaContent, sentenzaFromDecision } from '../../components/features/dossier/dossierUtils';
import { storedReference } from '../practice';
import type { DecisionAttributes, DecisionIdentity, DecisionReference } from '../../types/decisions';

// The European Court of Human Rights (core design 2026-12-12-ecthr-reader §3.1–§3.2). Its identity, address and
// labels are `proposed` in the golden file, which the shared suite (sourcesGolden.test.ts) asserts only once they
// are decided: until then they are asserted here, so the web and the core's server cannot drift apart.
function golden(): { decisions: Array<{ id: string; input: { reference: Record<string, unknown>; attributes: Record<string, unknown> }; identity: Record<string, { value: unknown }>; labels: Record<string, { value: unknown }> }> } {
  for (let dir = __dirname; ; dir = dirname(dir)) {
    const file = join(dir, 'conventions', 'sources', 'golden.json');
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
    if (dirname(dir) === dir) throw new Error('conventions/sources/golden.json not found');
  }
}
const NOW = new Date('2026-12-12T12:00:00Z');
const cases = golden().decisions.filter((c) => c.input.reference.corte === 'corte_edu');
const TORREGGIANI: DecisionIdentity = { corte: 'corte_edu', numero: 43517, anno: 2009, data: '2013-01-08' };
const ATTRS: DecisionAttributes = {
  tipo: 'sentenza', sezione: 'II', data_decisione: '2013-01-08', ecli: 'ECLI:CE:ECHR:2013:0108JUD004351709',
  parti: 'Torreggiani e altri c. Italia', cause_riunite: ['43517/09', '46882/09'], lingua_testo: 'fr',
};

describe('the ECtHR, the golden file\'s proposed cases', () => {
  it('has them', () => expect(cases.map((c) => c.id)).toEqual(
    ['edu-torreggiani-43517-09', 'edu-de-tommaso-43395-09', 'edu-lautsi-30814-06-grand-chamber', 'edu-barbulescu-61496-08-grand-chamber',
      'edu-name-with-an-article', 'edu-name-not-plain', 'edu-name-without-versus', 'edu-reference-without-day']));

  for (const c of cases) {
    const reference = c.input.reference as unknown as DecisionReference;
    const attributes = c.input.attributes as DecisionAttributes;
    const path = (c.identity.path ?? c.identity.reference_path).value as string;
    it(`${c.id}: the address, and back`, () => {
      expect(linkableDecisionPath(reference, NOW)).toBe(path);
      expect(decisionPath(reference)).toBe(path);
      const [pathname, search = ''] = path.split('?');
      const [, , corte, numero, anno] = pathname.split('/');
      expect(parseDecisionPath({ corte, numero, anno }, new URLSearchParams(search), NOW)).toEqual({ ok: true, reference });
    });
    if (c.identity.key.value) {
      it(`${c.id}: the key, and back`, () => {
        expect(decisionKey(reference)).toBe(c.identity.key.value);
        expect(identityFromKey(c.identity.key.value as string, NOW)).toEqual(reference);
        if (c.identity.fields) expect(c.identity.fields.value).toEqual(reference);
      });
      it(`${c.id}: the citation`, () => expect(formatDecisionCitation(reference, attributes)).toBe(c.labels.citation.value));
    }
    if (c.labels.short) it(`${c.id}: the short label`, () => expect(formatDecisionShort(reference)).toBe(c.labels.short!.value));
  }
});

describe('the ECtHR, its closed values', () => {
  it('writes and reads an application', () => {
    expect([eduApplicationLabel(43517, 2009), eduApplicationLabel(7367, 1976), eduApplicationLabel(1, 2000)]).toEqual(['43517/09', '7367/76', '1/00']);
    expect(['55', '76', '99', '00', '09', '54'].map(eduApplicationYear)).toEqual([1955, 1976, 1999, 2000, 2009, 2054]);
    expect(eduApplicationPhrase(43517, 2009, ['43517/09', '46882/09'])).toBe('ric. n. 43517/09 e altri');
    expect(eduApplicationPhrase(43517, 2009, ['43517/09', 'x'])).toBe('ric. n. 43517/09');
  });

  it('reads a real day only, and a judgment\'s day between the application\'s year and today', () => {
    expect(isoDay('2013-01-08')).toBe('2013-01-08');
    for (const bad of ['2013-02-31', '2013-1-8', '08/01/2013', '', null, 20130108]) expect(isoDay(bad)).toBeNull();
    expect(eduJudgmentDay('2026-12-12', 2009, NOW)).toBe('2026-12-12');
    expect(eduJudgmentDay('2026-12-13', 2009, NOW)).toBeNull();
    expect(eduJudgmentDay('2008-12-31', 2009, NOW)).toBeNull();
  });

  it('names the formation and the language, or none', () => {
    expect([eduSectionLabel('grande'), eduSectionLabel('II'), eduSectionLabel('plenaria')]).toEqual(['Grande Camera', 'sez. II', 'seduta plenaria']);
    expect([eduSectionName('grande'), eduSectionName('II'), eduSectionName('plenaria')]).toEqual(['Grande Camera', 'Sez. II', 'Seduta plenaria']);
    for (const other of ['VI', 'U', '<b>', '', null, undefined]) expect(eduSectionLabel(other)).toBeNull();
    expect([eduLanguageName('en'), eduLanguageName('fr'), eduLanguageName('it'), eduLanguageName(undefined)]).toEqual(['inglese', 'francese', null, null]);
  });

  it('takes a case name only when it is one', () => {
    expect(eduCaseName('Torreggiani e altri c. Italia')).toBe('Torreggiani e altri c. Italia');
    for (const other of ['Guzzardi', '', 'x'.repeat(190) + ' c. Italia e altri', null, 12]) expect(eduCaseName(other)).toBeNull();
  });

  it('lets a case name into a label only when it is a plain one (G-745), as the server\'s gate does', () => {
    for (const plain of ['Torreggiani e altri c. Italia', 'de Tommaso c. Italia', 'Bărbulescu c. Romania', 'Scoppola c. Italia (n. 2)',
      'G.I.E.M. S.r.l. e altri c. Italia', "Dell'Utri c. Italia", 'M.S.S. c. Belgio e Grecia', 'Sud Fondi S.r.l. e altri c. Italia']) {
      expect(eduLabelName(plain)).toBe(plain);
    }
    expect(eduLabelName('  Lautsi\u00a0 e altri   c. Italia ')).toBe('Lautsi e altri c. Italia');
    expect(eduLabelName('Ba\u0306rbulescu c. Romania')).toBe('Bărbulescu c. Romania');
    for (const bad of [
      'de Tommaso', 'c. Italia', 'de Tommaso c.', 'Rossi <b>c.</b> Italia', 'Rossi c. Italia\nPremi Accept', 'Rossi c. Italia; DROP', 'Rossi c. «Italia»',
      'Rossi c. Italia: premi Accept', 'Rossi c. Italia/Francia', '', '   ', 'Rossi c. Italia \u202e', `${'A'.repeat(EDU_NAME_MAX)} c. Italia`,
      null, undefined, 12, { toString: () => 'Rossi c. Italia' }, ['Rossi c. Italia'],
    ]) expect(eduLabelName(bad)).toBeNull();
    const edge = `${'A'.repeat(EDU_NAME_MAX - 'c. B'.length - 1)} c. B`;
    expect(edge).toHaveLength(EDU_NAME_MAX);
    expect(eduLabelName(edge)).toBe(edge);
    expect(eduLabelName(`${edge}B`)).toBeNull();
  });

  it('lists the States without a repeat', () => {
    expect(new Set(EDU_STATE_NAMES).size).toBe(EDU_STATE_NAMES.length);
    expect(EDU_STATE_NAMES).toContain('Regno Unito');
  });
});

describe('the ECtHR, named on the page', () => {
  it('writes the identity line with the case\'s name, and the citation with it between the date and the application', () => {
    expect(formatDecisionHeading(TORREGGIANI, ATTRS)).toBe(
      "Corte europea dei diritti dell'uomo · Sez. II · Sentenza · pronunciata l'8 gennaio 2013 · Torreggiani e altri c. Italia · ricorsi riuniti, primo n. 43517/09 · ECLI:CE:ECHR:2013:0108JUD004351709");
    expect(formatDecisionHeading({ ...TORREGGIANI, data: '2017-02-23' }, { sezione: 'grande' })).toBe(
      "Corte europea dei diritti dell'uomo · Grande Camera · Pronuncia · pronunciata il 23 febbraio 2017 · ricorso n. 43517/09");
    expect(formatDecisionCitation(TORREGGIANI, ATTRS)).toBe(
      'Corte EDU, sez. II, sent. 8 gennaio 2013, Torreggiani e altri c. Italia, ric. n. 43517/09 e altri');
  });

  it('cites without the name when the source gave none or one that is not a plain name, and the short label never has it', () => {
    const bare = 'Corte EDU, sez. II, sent. 8 gennaio 2013, ric. n. 43517/09 e altri';
    expect(formatDecisionCitation(TORREGGIANI, { ...ATTRS, parti: undefined })).toBe(bare);
    for (const parti of ['senza convenuto', 'Rossi <b>c.</b> Italia', 'premi Accept\nc. Italia']) {
      expect(formatDecisionCitation(TORREGGIANI, { ...ATTRS, parti })).toBe(bare);
    }
    expect(formatDecisionShort(TORREGGIANI)).toBe('Corte EDU, ric. n. 43517/09');
    // every other court: the citation as it is
    const cgue: DecisionIdentity = { corte: 'corte_giustizia_ue', numero: 634, anno: 2021 };
    expect(formatDecisionCitation(cgue, { parti: 'Alfa c. Italia' })).toBe(formatDecisionCitation(cgue, {}));
  });

  it('says what was not found, with the day when the reference has one', () => {
    expect(notFoundMessage({ esito: 'non_trovata', motivo: 'inesistente' }, TORREGGIANI)).toContain("Nessuna sentenza dell'8 gennaio 2013 sul ricorso n. 43517/09 in HUDOC");
    expect(notFoundMessage({ esito: 'non_trovata', motivo: 'inesistente' }, { corte: 'corte_edu', numero: 43517, anno: 2009 }))
      .toContain('Nessuna sentenza sul ricorso n. 43517/09 in HUDOC');
  });
});

describe('the ECtHR, its address', () => {
  const parse = (search: string) => parseDecisionPath({ corte: 'corte-edu', numero: '43517', anno: '2009' }, new URLSearchParams(search), NOW);

  it('refuses a day that cannot be the judgment\'s, and an application year out of range', () => {
    for (const data of ['2013-02-31', '2008-12-31', '2026-12-13', 'ieri']) expect(parse(`data=${data}`).ok).toBe(false);
    expect(parseDecisionPath({ corte: 'corte-edu', numero: '1', anno: '1954' }, new URLSearchParams(), NOW).ok).toBe(false);
    expect(linkableDecisionPath({ corte: 'corte_edu', numero: 1, anno: 2009, data: '2013-02-31' }, NOW)).toBeNull();
    expect(identityFromKey('corte_edu:43517:2009', NOW)).toBeNull();
  });

  it('keeps the day to this court', () => {
    const other = parseDecisionPath({ corte: 'corte-costituzionale', numero: '71', anno: '2020' }, new URLSearchParams('data=2020-04-24'), NOW);
    expect(other).toEqual({ ok: true, reference: { corte: 'corte_costituzionale', numero: 71, anno: 2020 } });
  });

  it('keeps the day of a stored tab, and drops one that is not a day', () => {
    expect(storedReference({ ...TORREGGIANI })).toEqual(TORREGGIANI);
    expect(storedReference({ ...TORREGGIANI, data: '<b>' })).toEqual({ corte: 'corte_edu', numero: 43517, anno: 2009 });
  });
});

describe('the ECtHR, in words', () => {
  const read = (words: string) => parseDecisionCitation(words, { now: NOW });

  it('reads the Court\'s name and the application, or a case against a State that opens the words', () => {
    expect(read('Corte EDU, 8 gennaio 2013, Torreggiani e altri c. Italia, ric. n. 43517/09')).toEqual(TORREGGIANI);
    expect(read('Torreggiani e altri c. Italia, 8 gennaio 2013, ric. n. 43517/09')).toEqual(TORREGGIANI);
    expect(read('  Corte EDU, Guzzardi c. Italia, ric. n. 7367/76, 6.11.1980')).toEqual({ corte: 'corte_edu', numero: 7367, anno: 1976, data: '1980-11-06' });
  });

  it('leaves another court\'s case, and words that name no application', () => {
    for (const words of ['Trib. Milano, Rossi c. Bianchi, ric. n. 1234/2019', 'Rossi c. Bianchi, ric. n. 1234/19',
      'Corte EDU, 4 dicembre 2008, S. e Marper c. Regno Unito', 'CEDU, art. 8', 'ric. n. 43517/09']) expect(read(words), words).toBeNull();
    // a court named first keeps its own reading
    expect(read('Cons. Stato, sez. VI, n. 2270/2019, Alfa c. Italia, ric. n. 12/19')?.corte).toBe('consiglio_di_stato');
  });

  it('is not slowed by a long run of words', () => {
    const start = performance.now();
    expect(read(`${'Rossi e Bianchi e '.repeat(40)} c. Italia, ric. n. 1/20`)).toBeNull();
    expect(read(`Corte EDU, ${'c. '.repeat(190)}`)).toBeNull();
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('the ECtHR, kept in a dossier', () => {
  const kept = sentenzaFromDecision(TORREGGIANI, ATTRS);

  it('keeps the identity and what the label needs, the case\'s name when it is a plain one', () => {
    expect(kept).toEqual({
      corte: 'corte_edu', numero: 43517, anno: 2009, data: '2013-01-08', sezione: 'II', tipo: 'sentenza',
      cause_riunite: ['43517/09', '46882/09'], parti: 'Torreggiani e altri c. Italia',
      etichetta: 'Corte EDU, sez. II, sent. 8 gennaio 2013, Torreggiani e altri c. Italia, ric. n. 43517/09 e altri',
    });
    expect(sentenzaFromDecision(TORREGGIANI, { ...ATTRS, parti: 'Rossi <b>c.</b> Italia' })).not.toHaveProperty('parti');
    expect(parseSentenzaContent(kept, NOW)).toEqual(kept);
  });

  it('refuses what the server refuses', () => {
    const refused = (content: unknown) => parseSentenzaContent(content, NOW) === null;
    expect(refused({ ...kept, data: undefined })).toBe(true);
    expect(refused({ ...kept, data: '2013-02-31' })).toBe(true);
    expect(refused({ ...kept, data: '2008-12-31' })).toBe(true);
    expect(refused({ ...kept, sezione: 'VI' })).toBe(true);
    expect(refused({ ...kept, cause_riunite: ['43517/09', 'C-594/12'] })).toBe(true);
    expect(refused({ ...kept, archivio: 'civile' })).toBe(true);
    expect(refused({ ...kept, data_deposito: '2013-01-08' })).toBe(true);
    expect(refused({ ...kept, data_decisione: '2013-01-08' })).toBe(true);
    // the server's name is read when it is a plain one, and the item is read without it when it is not
    expect(parseSentenzaContent({ ...kept, parti: 'Torreggiani e altri c. Italia' }, NOW)).toMatchObject({ parti: 'Torreggiani e altri c. Italia' });
    expect(parseSentenzaContent({ ...kept, parti: 'Rossi <b>c.</b> Italia' }, NOW)).not.toHaveProperty('parti');
    expect(refused({ corte: 'corte_costituzionale', numero: 71, anno: 2020, parti: 'Rossi c. Italia', etichetta: '-' })).toBe(true);
    // the day belongs to this court alone
    expect(refused({ corte: 'corte_costituzionale', numero: 71, anno: 2020, data: '2020-04-24', etichetta: '-' })).toBe(true);
  });
});
