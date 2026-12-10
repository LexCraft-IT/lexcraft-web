import type { Traccia, TracciaInLista } from '../../../../../types/tracce';

export const listedTrace = (over: Partial<TracciaInLista> = {}): TracciaInLista => ({
  id: 't1',
  titolo: 'Sessione 2008 — penale — atto',
  materia: 'DIRITTO_PENALE',
  tipoProva: 'ATTO_GIUDIZIARIO',
  sottoTipoAtto: 'appello_penale',
  origine: { etichetta: 'Ministero della giustizia, sessione 2008', sessione: 2008, daAttualizzare: true },
  ...over,
});

/** An invented text, with the line breaks and the double space a real one may have. */
export const trace = (over: Partial<Traccia> = {}): Traccia => ({
  ...listedTrace(),
  testoTraccia: 'Tizio  conviene Caio.\nIl candidato rediga l’atto.',
  condizioni: { sessione: 2026, durataOre: 7, testiAmmessi: 'i soli codici annotati con la giurisprudenza', fonte: 'D.M. 3 settembre 2026, art. 2, commi 2 e 4' },
  ...over,
});
