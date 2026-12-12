import { describe, expect, it } from 'vitest';
import {
  chapterName, chapterPath, chosenPassage, idFromAddress, neighbourName, passageOf, passi, sectionDepth, sectionName, volumeName, volumePath,
} from '../volumeLabels';
import { provenance } from '../rassegnaFilters';
import type { RassegnaCapitoloResponse } from '../types';

describe('the names of the view «Volumi»', () => {
  it('names a volume as a passage\'s provenance line does', () => {
    expect(volumeName({ anno: 2024, archivio: 'civile', numero: 1 })).toBe('Rassegna civile 2024 · vol. 1');
    expect(volumeName({ anno: 2024, archivio: 'penale', numero: 2 }, { year: false })).toBe('Rassegna penale · vol. 2');
    // the one volume of both archives has no number
    expect(volumeName({ anno: 2019, archivio: 'misto', numero: null })).toBe('Rassegna civile e penale 2019');
  });

  it('names a chapter and a section; a «number» that is a heading takes no sign', () => {
    expect(chapterName({ nome: 'CAPITOLO I', titolo: 'LA RESPONSABILITÀ' })).toBe('CAPITOLO I · LA RESPONSABILITÀ');
    expect(chapterName({ nome: '', titolo: 'LA RESPONSABILITÀ' })).toBe('LA RESPONSABILITÀ');
    expect(sectionName({ numero: '1.1', titolo: 'Il nesso.' })).toBe('§ 1.1 Il nesso.');
    expect(sectionName({ numero: 'PREMESSA', titolo: '' })).toBe('PREMESSA');
  });

  it('names a unit beside the one read as its own page names it', () => {
    expect(neighbourName({ tipo: 'capitolo', nome: 'CAPITOLO II', titolo: 'LA RISOLUZIONE' })).toBe('CAPITOLO II · LA RISOLUZIONE');
    expect(neighbourName({ tipo: 'sezione', nome: '1', titolo: 'Una sezione sciolta.' })).toBe('§ 1 Una sezione sciolta.');
    expect(neighbourName({ tipo: 'sezione', nome: 'PREMESSA', titolo: '' })).toBe('PREMESSA');
  });

  it('reads how deep a sub-section sits from its number', () => {
    expect(['1', '1.', '1.1', '5.2.a', '5.2.1.3', 'PREMESSA', 'B) Attenuanti.'].map(sectionDepth)).toEqual([0, 0, 1, 2, 2, 0, 0]);
  });

  it('counts the passages in Italian, four digits grouped', () => {
    expect(passi(1)).toBe('1 passo');
    expect(passi(55)).toBe('55 passi');
    expect(passi(1325)).toBe('1.325 passi');
  });

  it('writes the addresses with numbers only, and reads back numbers only', () => {
    expect(volumePath(96)).toBe('/rassegne/volumi/96');
    expect(chapterPath(96, 20839)).toBe('/rassegne/volumi/96/20839');
    expect(['96', '0096', '', 'abc', '9 6', '1e3', '-1', '1234567890', undefined].map(idFromAddress))
      .toEqual([96, 96, null, null, null, null, null, null, null]);
  });

  it('takes the passage a navigation chose from its state only', () => {
    expect(chosenPassage({ passo: 'massimario|96|20839|3' })).toBe('massimario|96|20839|3');
    expect([null, undefined, 'x', {}, { passo: 3 }].map(chosenPassage)).toEqual([null, null, null, null, null]);
  });

  it('gives a passage read in its chapter the shape the search gives one, for the note saved to a practice', () => {
    const chapter: RassegnaCapitoloResponse = {
      volume: { id: 96, anno: 2024, archivio: 'civile', numero: 1, titolo: 'Massimario 2024 CIVILE Vol. 1' },
      archivio: 'civile',
      parte: { nome: 'PARTE PRIMA', titolo: 'I DIRITTI' },
      capitolo: { id: 9101, nome: 'CAPITOLO I', titolo: 'LA RESPONSABILITÀ', autori: ['Anna Rossi'] },
      sezioni: [{
        id: 9111, numero: '2', titolo: 'Il danno.', url: 'https://example.invalid/rassegne/9111',
        items: [{ id: 'massimario|96|9111|0', testo: 'Il danno è ingiusto.', articoli: [], pronunce: [] }],
      }],
      passi: 1, precedente: null, successivo: null, fonte: 'Ufficio del Massimario',
    };
    const passo = passageOf(chapter, chapter.sezioni[0], chapter.sezioni[0].items[0]);
    expect(provenance(passo)).toBe('Rassegna civile 2024 · vol. 1 › CAPITOLO I › § 2 Il danno.');
    expect(passo).toMatchObject({
      id: 'massimario|96|9111|0', testo: 'Il danno è ingiusto.', url: 'https://example.invalid/rassegne/9111',
      autori: ['Anna Rossi'], evidenziazioni: [], fonte: 'Ufficio del Massimario',
    });
    // a section read alone has no chapter and no authors
    expect(passageOf({ ...chapter, capitolo: null }, chapter.sezioni[0], chapter.sezioni[0].items[0])).toMatchObject({ capitolo: null, autori: [] });
  });
});
