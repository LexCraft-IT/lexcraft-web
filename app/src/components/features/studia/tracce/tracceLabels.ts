import type { SessioneSenzaScritto, TipoProva, Traccia, TracciaInLista } from '../../../../types/tracce';
import { MATERIA_LABEL } from '../studiaLabels';

/** The exam traces' addresses and words. */
export const TRACES_PATH = '/learn/tracce';
export const tracePath = (id: string) => `${TRACES_PATH}/${encodeURIComponent(id)}`;

/** The simulation of the written test on a trace. */
export const simulationPath = (id: string) => `${tracePath(id)}/simulazione`;

/** The scope a connected application needs to read a trace and the guide to its correction. */
export const TRACES_SCOPE = 'lingo:traces:read';

export const PROVA_LABEL: Record<TipoProva, string> = {
  PARERE_MOTIVATO: 'Parere motivato',
  ATTO_GIUDIZIARIO: 'Atto giudiziario',
};

/** The acts whose name in the bank does not read as words by itself; any other is its name with spaces. */
const ATTO_LABEL: Record<string, string> = {
  atto_citazione: 'Atto di citazione',
  atto_citazione_appello: 'Atto di citazione in appello',
  atto_non_individuato: 'Atto da individuare',
  comparsa_costituzione_appello: 'Comparsa di costituzione in appello',
  comparsa_risposta: 'Comparsa di risposta',
  gravame_tribunale_sorveglianza: 'Gravame al tribunale di sorveglianza',
  incidente_esecuzione: 'Incidente di esecuzione',
  intimazione_sfratto_morosita: 'Intimazione di sfratto per morosità',
  memoria_costituzione: 'Memoria di costituzione',
  ricorso_ottemperanza: 'Ricorso per ottemperanza',
  ricorso_tar: 'Ricorso al TAR',
};

export function attoLabel(sottoTipoAtto: string): string {
  const known = ATTO_LABEL[sottoTipoAtto];
  if (known) return known;
  const words = sottoTipoAtto.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** «Atto giudiziario: appello penale»; an opinion has no kind of its own. */
export function provaLine(trace: Pick<TracciaInLista, 'tipoProva' | 'sottoTipoAtto'>): string {
  if (trace.tipoProva === 'PARERE_MOTIVATO') return PROVA_LABEL.PARERE_MOTIVATO;
  const atto = attoLabel(trace.sottoTipoAtto);
  return `${PROVA_LABEL[trace.tipoProva]}: ${atto.charAt(0).toLowerCase()}${atto.slice(1)}`;
}

/** What to write to the connected application, with the trace's id, which its tools ask for. */
export const correctionSentence = (trace: Pick<Traccia, 'id' | 'titolo'>) =>
  `Correggi il mio elaborato sulla traccia d’esame «${trace.titolo}» di LexCraft (id ${trace.id}).`;

export interface TraceFilters {
  q: string;
  materia: string;
  prova: string;
  anno: string;
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The traces that answer every filter; the search reads what the list carries (no text), each word on its own. */
export function filterTraces(traces: TracciaInLista[], { q, materia, prova, anno }: TraceFilters): TracciaInLista[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return traces.filter((trace) => {
    if (materia && trace.materia !== materia) return false;
    if (prova && trace.tipoProva !== prova) return false;
    if (anno && String(trace.origine.sessione) !== anno) return false;
    const read = fold([trace.titolo, MATERIA_LABEL[trace.materia], provaLine(trace), trace.origine.etichetta].join(' '));
    return words.every((word) => read.includes(word));
  });
}

/**
 * The sessions, newest first: those the traces come from (`nota` null), and those with no written test, with the
 * server's note, which have no trace to choose.
 */
export function sessionsOf(traces: TracciaInLista[], senzaScritto: SessioneSenzaScritto[] = []): Array<{ sessione: number; nota: string | null }> {
  const withTraces = new Set(traces.flatMap((trace) => trace.origine.sessione ?? []));
  const empty = senzaScritto.filter((s) => !withTraces.has(s.sessione));
  return [...[...withTraces].map((sessione) => ({ sessione, nota: null })), ...empty].sort((a, b) => b.sessione - a.sessione);
}
