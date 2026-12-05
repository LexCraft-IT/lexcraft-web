/**
 * The draft's fake data: a trace written for this page, not an exam text. The real page reads the trace and the
 * conditions from the core (`GET /lingo/simulazioni/tracce/:id`: `testoTraccia`, `origine`, `condizioni`).
 */
export interface SimulationTrace {
  id: string;
  titolo: string;
  materia: string;
  tipoProva: string;
  testo: string;
  origine: { etichetta: string; sessione: string | null; daAttualizzare: boolean };
  condizioni: { durataOre: number; testiAmmessi: string; fonte: string };
}

export const DEMO_TRACE: SimulationTrace = {
  id: 'prova',
  titolo: 'Vendita di un immobile e vizi scoperti dopo il rogito',
  materia: 'Diritto civile',
  tipoProva: 'Parere',
  testo: [
    'Tizio acquista da Caio, con atto notarile, un appartamento al piano terra di un edificio degli anni Sessanta. Nel contratto il venditore dichiara che l’immobile è «in buono stato di manutenzione e privo di vizi».',
    'Quattro mesi dopo il rogito, alle prime piogge, compaiono estese infiltrazioni dalle pareti perimetrali. Un tecnico incaricato da Tizio accerta che dipendono da un difetto dell’impermeabilizzazione risalente a lavori eseguiti da Caio cinque anni prima, e che le pareti erano state ritinteggiate poco prima della vendita.',
    'Tizio scrive a Caio dopo venti giorni dalla relazione del tecnico, chiedendo il rimborso delle spese di ripristino. Caio risponde che la denuncia è tardiva e che, in ogni caso, l’acquirente aveva visitato più volte l’immobile.',
    'Il candidato, assunte le vesti del legale di Tizio, rediga motivato parere sui rimedi esperibili e sulle eccezioni che Caio potrà sollevare.',
  ].join('\n\n'),
  origine: { etichetta: 'Traccia di prova, scritta per questa bozza', sessione: null, daAttualizzare: false },
  condizioni: {
    durataOre: 7,
    testiAmmessi: 'i soli codici annotati con la giurisprudenza',
    fonte: 'D.M. 3 settembre 2026, art. 2, commi 2 e 4',
  },
};
