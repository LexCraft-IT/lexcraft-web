import { describe, expect, it } from 'vitest';
import type { NormaVisitata } from '../types';
import { buildItemKey, uniqueArticleIdFromNorma } from './normaKeys';
import { readOwnNoteTarget } from './ownNoteTarget';
import { quickNormParamsOf } from './quickNormParams';
import { shortNorm } from './sources';
import { buildWireNormaKey } from './storeApiMappers';

const keyOf = (norma: NormaVisitata, section = '') => buildWireNormaKey(buildItemKey(norma), uniqueArticleIdFromNorma(norma) + section);

describe('readOwnNoteTarget', () => {
  const norms: NormaVisitata[] = [
    { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16', allegato: '2', numero_articolo: '2043' },
    { tipo_atto: 'codice civile', data: '', numero_articolo: '2043' },
    { tipo_atto: 'costituzione', data: '', numero_articolo: '3' },
    { tipo_atto: 'legge', numero_atto: '241', data: '1990-08-07', numero_articolo: '3-bis' },
    { tipo_atto: 'legge', numero_atto: '241', data: '1990', numero_articolo: '21 octies' },
    { tipo_atto: 'decreto legislativo', numero_atto: '36', data: '2023-03-31', allegato: 'II.14', numero_articolo: '5' },
    { tipo_atto: 'regolamento ue', numero_atto: '679', data: '2016', numero_articolo: '5' },
    { tipo_atto: 'legge', numero_atto: '296', data: '2006-12-27', numero_articolo: '1', parte: '701-800' },
    { tipo_atto: 'codice penale', data: '', numero_articolo: '648-ter.1' },
    { tipo_atto: 'decreto del presidente della repubblica', data: '1985-12-01', numero_articolo: '1' },
    { tipo_atto: "disposizioni per l'attuazione del codice civile e disposizioni transitorie", data: '', numero_articolo: '1' },
  ];
  it.each(norms.map((n) => [shortNorm(n), n] as const))('reads %s back to the same article', (label, norma) => {
    expect(readOwnNoteTarget(keyOf(norma))).toEqual({ kind: 'norm', label, params: quickNormParamsOf(norma) });
  });

  it('reads a type written with capitals as the same act', () => {
    expect(readOwnNoteTarget(keyOf({ tipo_atto: 'Regolamento UE', numero_atto: '679', data: '2016', numero_articolo: '5' }))).toMatchObject({ label: 'art. 5 reg. (UE) 2016/679' });
  });

  it('reads a decision', () => {
    expect(readOwnNoteTarget('cassazione:civile:20943:2022::art::')).toEqual({
      kind: 'decision', label: 'Cass. civ., n. 20943/2022', identity: { corte: 'cassazione', archivio: 'civile', numero: 20943, anno: 2022 },
    });
  });

  it('takes a note on an old section as the article\'s', () => {
    expect(readOwnNoteTarget(keyOf({ tipo_atto: 'codice civile', data: '', numero_articolo: '2043' }, '/brocardi/ratio'))).toMatchObject({ kind: 'norm', label: 'art. 2043 c.c.' });
  });

  it('opens nothing when the key names no act it knows, and still says what it can', () => {
    expect(readOwnNoteTarget('ordinanza-sindacale--12--2020--4::art::4')).toEqual({ kind: 'unknown', label: 'art. 4 ordinanza sindacale' });
    for (const key of ['', '::art::', 'legge--241--1990--3::art::4', 'legge--1--2--3--4::art::4', 'cassazione:civile:0:2022::art::']) {
      expect(readOwnNoteTarget(key).kind).toBe('unknown');
    }
  });
});
