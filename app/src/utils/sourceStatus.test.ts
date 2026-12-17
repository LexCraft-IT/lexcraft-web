import { describe, expect, it } from 'vitest';
import type { ArticleValidity, Unconstitutionality } from '../types';
import { bannerPieces, describeVersion } from './versionDisplay';
import { rulingsShort, strikesThisArticle, struckDownBanner, withStruckDown } from './sourceStatus';

const CP_559: Unconstitutionality = {
  intero: true,
  pronunce: [
    { nota: '42', tipo: 'sentenza', numero: '126', anno: '1968', commi: [1, 2], parziale: false },
    { nota: '46', tipo: 'sentenza', numero: '147', anno: '1969', commi: [3, 4], parziale: false },
  ],
};
const DLGS23_ART3: Unconstitutionality = {
  intero: false,
  pronunce: [
    { nota: '2', tipo: 'sentenza', numero: '194', anno: '2018', commi: [1], parziale: true },
    { nota: '10', tipo: 'sentenza', numero: '128', anno: '2024', commi: [2], parziale: true },
  ],
};
const CURRENT: ArticleValidity = {
  state: 'current', valid_from: '1969-12-11', valid_to: null, version_number: 3, act_updated: null, request_in_window: null,
};
const TODAY = '2026-12-13';
const NORMA = { versione: 'vigente' };

describe('withStruckDown (F2)', () => {
  it('turns «In vigore» into «Dichiarato illegittimo» and names the judgments', () => {
    const display = withStruckDown(describeVersion(CURRENT, NORMA, undefined, TODAY), CP_559, CURRENT);
    expect(display.chip).toMatchObject({ tone: 'abrogated', label: 'Dichiarato illegittimo' });
    expect(display.chip!.title).toContain('C. cost. 126/1968, 147/1969');
    expect(display.chip!.title).toContain("In vigore dall'11 dicembre 1969");
    expect(display.banner).toMatchObject({ kind: 'struck_down', title: 'Dichiarato illegittimo dalla Corte costituzionale' });
    expect(display.banner!.body).toContain('sent. n. 126/1968 (commi 1 e 2) e sent. n. 147/1969 (commi 3 e 4)');
    expect(display.banner!.body).toContain('art. 136 Cost.');
  });

  it('keeps the chip for a part, and says which part in the banner', () => {
    const display = withStruckDown(describeVersion(CURRENT, NORMA, undefined, TODAY), DLGS23_ART3, CURRENT);
    expect(display.chip!.label).toBe("In vigore dall'11 dicembre 1969");
    expect(display.banner!.kind).toBe('struck_in_part');
    expect(display.banner!.body).toContain('sent. n. 194/2018 (comma 1, in parte) e sent. n. 128/2024 (comma 2, in parte)');
  });

  it('leaves a past text and nothing to say alone', () => {
    const historical: ArticleValidity = { ...CURRENT, state: 'historical', valid_to: '1968-12-28' };
    const past = describeVersion(historical, NORMA, undefined, TODAY);
    expect(withStruckDown(past, CP_559, historical)).toBe(past);
    const today = describeVersion(CURRENT, NORMA, undefined, TODAY);
    expect(withStruckDown(today, undefined, CURRENT)).toBe(today);
    expect(withStruckDown(today, { intero: false, pronunce: [] }, CURRENT)).toBe(today);
  });

  it('speaks with no window from the source too', () => {
    const display = withStruckDown(describeVersion(undefined, NORMA, undefined, TODAY), CP_559, undefined);
    expect(display.chip!.label).toBe('Dichiarato illegittimo');
    expect(display.chip!.title).toBe('C. cost. 126/1968, 147/1969.');
  });

  it('names a judgment with no number and a whole article', () => {
    const banner = struckDownBanner({ intero: true, pronunce: [{ nota: '1', tipo: 'ordinanza', numero: null, anno: null, commi: null, parziale: false }] });
    expect(banner.body).toContain('ordinanza (l’articolo)');
    expect(rulingsShort({ intero: true, pronunce: [{ nota: '1', tipo: 'sentenza', numero: null, anno: null, commi: null, parziale: false }] }))
      .toBe('Corte costituzionale');
  });
});

describe('a judgment on another provision (F2)', () => {
  it('is named as such, never as a part of the article', () => {
    const banner = struckDownBanner({ intero: false, pronunce: [
      { nota: '3', tipo: 'sentenza', numero: '5', anno: '2020', commi: null, parziale: true, diretta: false },
    ] });
    expect(banner.body).toContain('sent. n. 5/2020 (su una disposizione collegata)');
    expect(banner.body).not.toContain('l’articolo, in parte');
    expect(banner.title).toBe('Pronunce della Corte costituzionale su norme collegate');
    expect(banner.kind).toBe('related_rulings');
    expect(banner.body).not.toMatch(/dichiarat[oa] illegittim/i);
  });

  it('in a mixed note list, only the direct ones strike the article, and the chip names only them', () => {
    const mixed: Unconstitutionality = { intero: true, pronunce: [
      ...CP_559.pronunce,
      { nota: '50', tipo: 'sentenza', numero: '5', anno: '2020', commi: null, parziale: true, diretta: false },
    ] };
    const display = withStruckDown(describeVersion(CURRENT, NORMA, undefined, TODAY), mixed, CURRENT);
    expect(display.chip!.title).toContain('C. cost. 126/1968, 147/1969.');
    expect(display.chip!.title).not.toContain('5/2020');
    expect(display.banner!.body).toContain('sent. n. 126/1968 (commi 1 e 2) e sent. n. 147/1969 (commi 3 e 4)');
    expect(display.banner!.body).toContain('anche pronunce su disposizioni collegate: sent. n. 5/2020');
    expect(strikesThisArticle(mixed)).toBe(true);
    expect(strikesThisArticle({ intero: false, pronunce: [mixed.pronunce[2]] })).toBe(false);
  });

  it('only related judgments never make the chip say «Dichiarato illegittimo», even if «intero» came true', () => {
    const related: Unconstitutionality = { intero: true, pronunce: [
      { nota: '50', tipo: 'sentenza', numero: '5', anno: '2020', commi: null, parziale: true, diretta: false },
    ] };
    const display = withStruckDown(describeVersion(CURRENT, NORMA, undefined, TODAY), related, CURRENT);
    expect(display.chip!.label).toBe("In vigore dall'11 dicembre 1969");
    expect(display.banner!.kind).toBe('related_rulings');
  });
});

describe('withStruckDown keeps the banners that matter', () => {
  it('a text asked by date with no window from the source is left alone', () => {
    const asked = describeVersion(undefined, { versione: 'vigente', data_versione: '1965-01-01' }, undefined, TODAY);
    expect(withStruckDown(asked, CP_559, undefined)).toBe(asked);
  });

  it('a part never hides an announced change; the whole article does', () => {
    const upcoming = describeVersion(CURRENT, NORMA, { change: 'amended', valid_from: '2027-01-01', version_number: 4 }, TODAY);
    expect(upcoming.banner!.kind).toBe('upcoming');
    const part: Unconstitutionality = { intero: false, pronunce: [CP_559.pronunce[0]] };
    expect(withStruckDown(upcoming, part, CURRENT).banner!.kind).toBe('upcoming');
    expect(withStruckDown(upcoming, CP_559, CURRENT).banner!.kind).toBe('struck_down');
  });
});

describe('the judgments a banner names are links (T202)', () => {
  it('each judgment with its number and year, by the words the body already writes', () => {
    const banner = struckDownBanner({ intero: false, pronunce: [
      { nota: '71', tipo: 'sentenza', numero: '253', anno: '1994', commi: null, parziale: true, diretta: false },
      { nota: '80', tipo: 'ordinanza', numero: '5', anno: '2001', commi: null, parziale: true, diretta: false },
    ] });
    expect(banner.rulings).toEqual([
      { text: 'sent. n. 253/1994', to: { corte: 'corte_costituzionale', numero: 253, anno: 1994 } },
      { text: 'ord. n. 5/2001', to: { corte: 'corte_costituzionale', numero: 5, anno: 2001 } },
    ]);
    for (const ruling of banner.rulings ?? []) expect(banner.body).toContain(ruling.text);
    expect(bannerPieces(banner.body, banner.rulings).map((p) => p.text).join('')).toBe(banner.body);
  });

  it('the direct judgments first, then the related ones, in the order the body names them', () => {
    const banner = struckDownBanner({ intero: false, pronunce: [
      { nota: '2', tipo: 'sentenza', numero: '7', anno: '2015', commi: null, parziale: true, diretta: false },
      { nota: '1', tipo: 'sentenza', numero: '126', anno: '1968', commi: [1], parziale: false },
    ] });
    const pieces = bannerPieces(banner.body, banner.rulings).filter((p) => p.ruling).map((p) => p.text);
    expect(pieces).toEqual(['sent. n. 126/1968', 'sent. n. 7/2015']);
  });

  it('two judgments with one name are two links, in order; a year the reader cannot open stays text', () => {
    const banner = struckDownBanner({ intero: false, pronunce: [
      { nota: '1', tipo: 'sentenza', numero: '3', anno: '2001', commi: null, parziale: true, diretta: false },
      { nota: '2', tipo: 'sentenza', numero: '3', anno: '2001', commi: null, parziale: true, diretta: false },
      { nota: '3', tipo: 'sentenza', numero: '4', anno: '1950', commi: null, parziale: true, diretta: false },
    ] });
    expect(banner.kind).toBe('related_rulings');
    expect(banner.rulings?.map((r) => r.text)).toEqual(['sent. n. 3/2001', 'sent. n. 3/2001']);
    const pieces = bannerPieces(banner.body, banner.rulings);
    expect(pieces.filter((p) => p.ruling)).toHaveLength(2);
    expect(pieces.map((p) => p.text).join('')).toBe(banner.body);
  });

  it('a judgment without its number or its year stays text', () => {
    const banner = struckDownBanner({ intero: true, pronunce: [
      { nota: '1', tipo: 'sentenza', numero: null, anno: null, commi: null, parziale: false },
      { nota: '2', tipo: 'sentenza', numero: '12', anno: null, commi: null, parziale: false },
    ] });
    expect(banner.rulings).toEqual([]);
    expect(bannerPieces(banner.body, banner.rulings)).toEqual([{ text: banner.body }]);
  });
});
