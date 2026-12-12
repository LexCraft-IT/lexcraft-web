import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseProvvedimentoContent, provvedimentoCitationOf, provvedimentoFromMeasure } from '../measureItem';
import { dossierItemFromApi, itemContentFor, serverItemFor, validateImportedDossier, dossierSuggestionPayload, computeItemCounts } from '../../components/features/dossier/dossierUtils';
import type { Dossier, DossierItem } from '../../types';
import type { DossierProvvedimentoData, MeasureDocument } from '../../types/measures';

const NOW = new Date('2026-12-12T12:00:00Z');
const GARANTE: DossierProvvedimentoData = {
  autorita: 'garante_privacy', numero: '112', data: '2023-03-30', docweb: 9870832,
  etichetta: 'Garante privacy, provv. 30 marzo 2023, n. 112 [doc. web n. 9870832]',
};
const CONSOB: DossierProvvedimentoData = {
  autorita: 'consob', tipo: 'comunicazione', numero: '13/25', data: '2025-07-04', data_pubblicazione: '2025-07-07',
  etichetta: 'Consob, comunicazione 4 luglio 2025, n. 13/25',
};

describe('parseProvvedimentoContent (the twin of the server\'s schemas/measureItem.ts)', () => {
  it('reads what the server stores, nothing added', () => {
    expect(parseProvvedimentoContent(GARANTE, NOW)).toEqual(GARANTE);
    expect(parseProvvedimentoContent(CONSOB, NOW)).toEqual(CONSOB);
    expect(parseProvvedimentoContent({ autorita: 'garante_privacy', docweb: 1712680, data: '2010-04-08', etichetta: 'x' }, NOW)).not.toBeNull();
    expect(parseProvvedimentoContent({ autorita: 'consob', genere: 'avviso', pagina: 'avviso-consob-del-9-maggio-2025-1', data: '2025-05-09', etichetta: 'x' }, NOW)).not.toBeNull();
  });

  it.each<[string, unknown]>([
    ['an unknown key (the title names persons)', { ...GARANTE, titolo: 'Ordinanza nei confronti di X' }],
    ['not an object', 'x'],
    ['an authority that is not one', { ...GARANTE, autorita: 'agcom' }],
    ['a Garante kind', { ...GARANTE, tipo: 'delibera' }],
    ['a register number with a leading zero', { ...GARANTE, numero: '0112' }],
    ['a Garante measure with neither number nor web document', { autorita: 'garante_privacy', data: '2023-03-30', etichetta: 'x' }],
    ['a CONSOB number without its kind', { ...CONSOB, tipo: undefined }],
    ['a delibera with a slash number', { ...CONSOB, tipo: 'delibera', numero: '13/25' }],
    ['a CONSOB web document', { ...CONSOB, docweb: 5 }],
    ['a day that is no day', { ...GARANTE, data: '2023-02-30' }],
    ['a day in the future', { ...GARANTE, data: '2027-01-01' }],
    ['a day before the authority began', { ...GARANTE, data: '1990-01-01' }],
    ['a publication before the act', { ...CONSOB, data_pubblicazione: '2025-07-01' }],
    ['a page that climbs', { autorita: 'consob', genere: 'avviso', pagina: 'a/../b', data: '2025-05-09', etichetta: 'x' }],
    ['a numberless CONSOB document without its genre', { autorita: 'consob', pagina: 'avviso-1', data: '2025-05-09', etichetta: 'x' }],
    ['no label', { ...GARANTE, etichetta: ' ' }],
  ])('refuses %s', (_why, content) => expect(parseProvvedimentoContent(content, NOW)).toBeNull());
});

describe('the label of an item is recomputed from its identity', () => {
  it('whatever the stored copy says, the app writes and shows the citation of the convention', () => {
    const stale = { ...GARANTE, etichetta: 'altro' };
    expect(provvedimentoCitationOf(stale)).toBe(GARANTE.etichetta);
    const item: DossierItem = { id: 'i', type: 'provvedimento', data: stale, addedAt: 'x' };
    expect(serverItemFor(item)).toEqual({ itemType: 'provvedimento', title: GARANTE.etichetta });
    expect((itemContentFor(item) as { etichetta: string }).etichetta).toBe(GARANTE.etichetta);
  });
});

describe('provvedimentoFromMeasure', () => {
  const found = (over: Partial<MeasureDocument>): MeasureDocument => ({
    autorita: 'garante_privacy', identita: null, attributi: {}, testo: { testo: '' }, fonte: {}, ...over,
  });
  it('keeps the identity, the web document number and the publication day, never the title nor the kind', () => {
    expect(provvedimentoFromMeasure(found({
      identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' },
      attributi: { docweb: 9870832, titolo: 'Ordinanza nei confronti di X', tipologia: 'Prescrizioni del Garante' },
    }))).toEqual(GARANTE);
    expect(provvedimentoFromMeasure(found({
      autorita: 'consob',
      identita: { autorita: 'consob', tipo: 'comunicazione', numero: '13/25', data: '2025-07-04' },
      attributi: { data_pubblicazione: '2025-07-07', titolo: 'Comunicazione' },
    }))).toEqual(CONSOB);
  });
  it('drops a publication day the server would refuse, never the measure; offers nothing the server would refuse', () => {
    const avviso = (data_pubblicazione: string) => provvedimentoFromMeasure(found({
      autorita: 'consob',
      identita: { autorita: 'consob', genere: 'avviso', pagina: 'avviso-consob-del-9-maggio-2025-1', data: '2025-05-09' },
      attributi: { data_pubblicazione },
    }), NOW);
    expect(avviso('2025-05-08')).not.toHaveProperty('data_pubblicazione');
    expect(avviso('2025-02-30')).not.toHaveProperty('data_pubblicazione');
    expect(avviso('2025-05-12')?.data_pubblicazione).toBe('2025-05-12');
    expect(provvedimentoFromMeasure(found({
      identita: { autorita: 'garante_privacy', numero: '112', data: '2099-03-30' },
    }), NOW)).toBeNull();
  });
  it('a document with no identity is not stored', () => {
    expect(provvedimentoFromMeasure(found({}))).toBeNull();
  });
  it('what it builds the server\'s schema twin accepts', () => {
    const built = provvedimentoFromMeasure(found({
      identita: { autorita: 'garante_privacy', docweb: 1712680, data: '2010-04-08' }, attributi: { docweb: 1712680 },
    }));
    expect(built).not.toBeNull();
    expect(parseProvvedimentoContent(built, NOW)).toEqual(built);
    expect(built?.etichetta).toBe('Garante privacy, provv. 8 aprile 2010 [doc. web n. 1712680]');
  });
});

describe('a measure item through the dossier', () => {
  it('is read from the server, and a damaged one is a note that says so, never an empty one', () => {
    const api = (content: unknown) => ({ id: 'i1', item_type: 'provvedimento' as const, title: 't', content, position: 0, status: 'unread' as const, created_at: '2026-12-12T10:00:00Z' });
    expect(dossierItemFromApi(api(GARANTE))).toMatchObject({ type: 'provvedimento', data: GARANTE });
    const damaged = dossierItemFromApi(api({ ...GARANTE, titolo: 'x' }));
    expect(damaged.type).toBe('note');
    expect(damaged.data).toContain('Provvedimento non leggibile');
  });

  it('an imported one is rebuilt from closed values, with its label recomputed; a bad one is listed', () => {
    const check = validateImportedDossier({
      title: 'Pratica',
      items: [
        { id: 'a', type: 'provvedimento', data: { ...GARANTE, etichetta: 'falsa' }, addedAt: '2026-12-12T10:00:00Z' },
        { id: 'b', type: 'provvedimento', data: { ...GARANTE, titolo: 'x' } },
      ],
    });
    expect(check?.dossier.items).toHaveLength(1);
    expect(check?.dossier.items[0]).toMatchObject({ type: 'provvedimento', data: GARANTE });
    expect(check?.discarded).toEqual([{ index: 1, reason: 'provvedimento con dati non validi' }]);
  });

  it('is no decision nor note in the filter counts, and left out of a Forum proposal that the server could not read', () => {
    const items: DossierItem[] = [{ id: 'i', type: 'provvedimento', data: GARANTE, addedAt: 'x' }, { id: 'n', type: 'note', data: 'nota', addedAt: 'x' }];
    expect(computeItemCounts(items)).toEqual({ norme: 0, sentenze: 0, note: 1, important: 0 });
    const dossier = { id: 'd', title: 'D', createdAt: 'x', items } as Dossier;
    expect(dossierSuggestionPayload(dossier).entries).toEqual([{ articleRef: undefined, sentenzaRef: undefined, note: 'nota', status: undefined }]);
  });
});

// The golden file's measures are the app's own labels: an item built from each reads back to the same citation.
function findGolden(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'sources', 'golden.json');
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) throw new Error('golden.json not found');
  }
}
interface Case { id: string; input: { reference: Record<string, unknown>; attributes: { docweb?: number; data_pubblicazione?: string } }; labels: { citation: { value: string } } }
const { measures } = JSON.parse(readFileSync(findGolden(__dirname), 'utf8')) as { measures: Case[] };
describe('the golden file\'s measures as dossier items', () => {
  for (const c of measures) {
    it(`${c.id}: the item the page would add reads back and is cited as the convention says`, () => {
      const { genere, ...reference } = c.input.reference as { genere?: string; autorita: 'garante_privacy' | 'consob'; data: string };
      const found: MeasureDocument = {
        autorita: reference.autorita,
        identita: { ...(reference as object), ...(genere ? { genere } : {}) } as MeasureDocument['identita'],
        attributi: c.input.attributes, testo: { testo: '' }, fonte: {},
      };
      const item = provvedimentoFromMeasure(found);
      expect(item?.etichetta).toBe(c.labels.citation.value);
      expect(parseProvvedimentoContent(item, NOW)).toEqual(item);
    });
  }
});
