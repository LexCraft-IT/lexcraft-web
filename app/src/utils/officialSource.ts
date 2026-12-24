/**
 * Who a source is when it does not answer (24 December 2026: the administrative courts' portal refused every computer
 * of ours, and the page said «La fonte non risponde» with no name and no way on): its name in the sentence, whether it
 * is silent or refusing us and until when, and its own official search, for whoever needs the text now.
 */
interface OfficialSource {
  /** «Il portale della giustizia amministrativa», the subject of the sentence. */
  subject: string;
  plural?: boolean;
  /** The words of the link to its own site. */
  link: string;
  url: string;
}

const EU: OfficialSource = {
  subject: 'Gli indici dell’Unione europea', plural: true,
  link: 'Cerca su InfoCuria', url: 'https://curia.europa.eu/juris/recherche.jsf?language=it',
};
const HUDOC: OfficialSource = {
  subject: 'HUDOC, l’archivio della Corte europea dei diritti dell’uomo,',
  link: 'Cerca su HUDOC', url: 'https://hudoc.echr.coe.int/',
};

/** By the API's `fonte`: a decision's reader, a search, an authority. */
const SOURCES: Readonly<Record<string, OfficialSource>> = {
  cassazione: {
    subject: 'L’archivio della Cassazione',
    link: 'Cerca su SentenzeWeb', url: 'https://www.italgiure.giustizia.it/sncass/',
  },
  corte_costituzionale: {
    subject: 'I dati della Corte costituzionale', plural: true,
    link: 'Apri il sito della Corte costituzionale', url: 'https://www.cortecostituzionale.it/',
  },
  giustizia_amministrativa: {
    subject: 'Il portale della giustizia amministrativa',
    link: 'Cerca su giustizia-amministrativa.it', url: 'https://www.giustizia-amministrativa.it/it/web/guest/decisione-e-pareri',
  },
  curia: EU,
  hudoc: HUDOC,
  corte_edu: HUDOC,
  garante_privacy: {
    subject: 'Il sito del Garante privacy',
    link: 'Cerca su garanteprivacy.it', url: 'https://www.garanteprivacy.it/web/guest/home/ricerca',
  },
  consob: {
    subject: 'Il sito della CONSOB',
    link: 'Cerca su consob.it', url: 'https://www.consob.it/web/area-pubblica/bollettino/ricerca',
  },
};

/** The site to open instead, or null for a failure that is ours (`rete`, `quota`, `risposta 502`) or an unknown source. */
export function officialSearch(fonte: string): { label: string; url: string } | null {
  const source = Object.hasOwn(SOURCES, fonte) ? SOURCES[fonte] : null;
  return source && { label: source.link, url: source.url };
}

const INSTANT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;

/** «12:40», on the reader's clock, from the instant the API says a source will be asked again; null for anything else. */
export function retryTime(at: unknown): string | null {
  if (typeof at !== 'string' || !INSTANT.test(at)) return null;
  const when = new Date(at);
  return Number.isNaN(when.getTime()) ? null : when.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

/** «Il portale della giustizia amministrativa non risponde in questo momento.», or that it refuses us and until when. */
export function sourceDownMessage(fonte: string, retryAt?: unknown, suspended = false): string {
  const source = Object.hasOwn(SOURCES, fonte) ? SOURCES[fonte] : { subject: 'La fonte', plural: false };
  // The owners' switch (the core's `SOURCES_OFF`): said as it is, with the official search beside it.
  if (suspended) return `La lettura automatica è sospesa per questa fonte${Object.hasOwn(SOURCES, fonte) ? ': cerca il testo sul sito ufficiale' : ''}.`;
  const time = retryTime(retryAt);
  if (time) return `${source.subject} in questo momento ${source.plural ? 'rifiutano' : 'rifiuta'} le nostre richieste: riprova dopo le ${time}.`;
  return `${source.subject} non ${source.plural ? 'rispondono' : 'risponde'} in questo momento.`;
}
