import { describe, expect, it } from 'vitest';
import { officialSearch, retryTime, sourceDownMessage } from './officialSource';

const at = '2026-12-24T11:40:00Z';
const here = new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

describe('a source that does not answer', () => {
  it('is named, silent or refusing', () => {
    expect(sourceDownMessage('giustizia_amministrativa')).toBe('Il portale della giustizia amministrativa non risponde in questo momento.');
    expect(sourceDownMessage('giustizia_amministrativa', at))
      .toBe(`Il portale della giustizia amministrativa in questo momento rifiuta le nostre richieste: riprova dopo le ${here}.`);
    expect(sourceDownMessage('corte_costituzionale', at)).toContain('I dati della Corte costituzionale in questo momento rifiutano');
    expect(sourceDownMessage('altra')).toBe('La fonte non risponde in questo momento.');
  });

  it('has its own search, an https page; our own failures have none', () => {
    for (const fonte of ['cassazione', 'corte_costituzionale', 'giustizia_amministrativa', 'curia', 'hudoc', 'corte_edu', 'garante_privacy', 'consob']) {
      expect(officialSearch(fonte)?.url).toMatch(/^https:\/\//);
    }
    for (const fonte of ['rete', 'quota', 'risposta 502', 'toString', '']) expect(officialSearch(fonte)).toBeNull();
  });

  it('reads the instant only when it is one', () => {
    expect(retryTime(at)).toBe(here);
    for (const bad of [undefined, null, 5, 'presto', '2026-99-99T99:99:99Z', '2026-12-24']) expect(retryTime(bad)).toBeNull();
  });
});
