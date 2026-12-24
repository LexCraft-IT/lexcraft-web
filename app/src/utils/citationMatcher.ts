/**
 * Citation Matcher - Rileva tutte le citazioni normative nel testo.
 *
 * Supporta:
 * - Articoli semplici: "art. 5", "articolo 2043"
 * - Con tipo atto: "art. 2043 c.c.", "art. 575 c.p."
 * - Citazioni complete: "legge 241/1990 art. 3", "L. 241/90", "d.lgs. 50/2016"
 * - Articoli multipli: "artt. 1 e 2 c.c.", "artt. 1, 2, 3"
 * - Con comma/lettera: "art. 5, comma 1" (ignora comma, prende articolo)
 */

import { EU_ACT_TYPES, EU_PAIR_SOURCE, buildEuHeadSource, euKindOf, hasEuMarker, isOldEuMarker, resolveEuPair } from './euCitation';
import { expandTwoDigitYear } from './dateUtils';
import { actAfterName } from './actBesideName';
import { FULL_ACT_NAMES, toApiArticleNumber } from './citationParser';
import { ARTICLE_NUMBER_SOURCE, NUMBER_GOES_ON_IN_TEXT, splitDottedParagraph } from './articleSuffixes';
import { regionalLawSpans } from './regionalLaw';
import { labelFromParams } from './sources';

// Minimal interface for norma context (subset of NormaVisitata)
interface NormaContext {
  tipo_atto: string;
  numero_atto?: string;
  data?: string;
}

export interface CitationMatch {
  text: string;           // Testo originale matchato
  startIndex: number;     // Posizione nel testo
  endIndex: number;
  parsed: ParsedCitationData;
  cacheKey: string;       // Chiave per cache
}

export interface ParsedCitationData {
  act_type: string;
  act_number?: string;
  date?: string;
  article: string;
  confidence: number;
  /** The annex a reading named («disp. att. c.p.a.»): «Analizza documento» opens the norm with it. */
  annex?: string;
  /** «art. 167 e ss.»: the list closed with «e seguenti» on this article («Analizza documento»'s label). */
  following?: boolean;
  /** The act is the one being read, given by the core's rule and not written beside the article (`utils/citationSpans.ts`). */
  fromContext?: boolean;
  /** The core's rule that gave a deduced act (`context_act`, `ivi`, `same_act`…): the preview says in a line how it was read. */
  deducedRule?: string;
}

// Mappa abbreviazioni → tipo atto normalizzato
const ABBREVIATION_TO_ACT_TYPE: Record<string, string> = {
  // Leggi
  'l': 'legge',
  'l.': 'legge',
  'legge': 'legge',
  // Decreto legge
  'dl': 'decreto legge',
  'd.l.': 'decreto legge',
  'd.l': 'decreto legge',
  'decreto legge': 'decreto legge',
  // Decreto legislativo
  'dlgs': 'decreto legislativo',
  'd.lgs': 'decreto legislativo',
  'd.lgs.': 'decreto legislativo',
  'd. lgs.': 'decreto legislativo',
  'decreto legislativo': 'decreto legislativo',
  // DPR
  'dpr': 'decreto del presidente della repubblica',
  'd.p.r.': 'decreto del presidente della repubblica',
  'd.p.r': 'decreto del presidente della repubblica',
  // Regio decreto
  'rd': 'regio decreto',
  'r.d.': 'regio decreto',
  'r.d': 'regio decreto',
  'regio decreto': 'regio decreto',
  // Gli atti UE non stanno qui: li legge il PATTERN 0 con `euCitation.ts`.
};

// Suffissi tipo atto dopo articolo (c.c., c.p., etc.)
const SUFFIX_TO_ACT_TYPE: Record<string, string> = {
  'c.c.': 'codice civile',
  'c.c': 'codice civile',
  'cc': 'codice civile',
  'cod. civ.': 'codice civile',
  'c.p.': 'codice penale',
  'c.p': 'codice penale',
  'cp': 'codice penale',
  'cod. pen.': 'codice penale',
  'c.p.a.': 'codice del processo amministrativo',
  'c.p.a': 'codice del processo amministrativo',
  'cpa': 'codice del processo amministrativo',
  'c.p.c.': 'codice di procedura civile',
  'c.p.c': 'codice di procedura civile',
  'cpc': 'codice di procedura civile',
  'c.p.p.': 'codice di procedura penale',
  'c.p.p': 'codice di procedura penale',
  'cpp': 'codice di procedura penale',
  'cost.': 'costituzione',
  'cost': 'costituzione',
  'costituzione': 'costituzione',
  'c.d.s.': 'codice della strada',
  'cds': 'codice della strada',
  'c.n.': 'codice della navigazione',
  'cn': 'codice della navigazione',
  'cod. nav.': 'codice della navigazione',
  'c. nav.': 'codice della navigazione',
  'cod. post.': 'codice postale e delle telecomunicazioni',
  'c.g.c.': 'codice di giustizia contabile',
  'c.g.c': 'codice di giustizia contabile',
  'cgc': 'codice di giustizia contabile',
  'prel.': 'preleggi',
  'disp. att.': 'disposizioni attuative',
  'tue': 'TUE',
  'tfue': 'TFUE',
  'cdfue': 'CDFUE',
};

// L'abbreviazione di un atto dopo "art. N" (c.c., c.p.c., c.p.a., ...), una sola
// copia per i pattern 2 e 3. Le alternative vanno dalla più lunga alla più
// corta (in JS vince la prima che combacia: "c.p." davanti a "c.p.c." leggeva
// il codice penale), e il lookahead `(?!\.?[a-zà-ÿ'’])` impedisce a un'abbreviazione
// di essere letta dentro una più lunga o dentro una parola: "c.p.a." non è
// "c.p.", "c.c.i." non è "c.c.", "costituzionale" non è "cost", "c.p. c'è" non
// è "c.p.c", "cod. navig." non è "cod. nav.". Un apostrofo blocca solo se segue una
// lettera: «art. 2043 c.c.’» (virgolette che si chiudono) resta un link. Un punto finale seguito da spazio resta valido ("art. 110 c.p.
// Il ricorso"). Le forme di tre lettere si scrivono attaccate ("c.p.c.", "cpc", "c.g.c.")
// o del tutto spaziate con tutti i punti ("c. p. c."): una lettera dopo uno
// spazio senza la sua serie di punti è la parola seguente ("c.p. c) la frode",
// "c.p. p."), mai parte dell'abbreviazione. Stesso lookahead di
// `_ACT_ABBREV_PATTERN` in citation_linker.py (che non ammette spazi interni).
const ACT_SUFFIX_PATTERN =
  '(' +
  '(?:c\\.?p\\.?c|c\\.\\s+p\\.\\s+c(?=\\.)|c\\.?p\\.?p|c\\.\\s+p\\.\\s+p(?=\\.)|c\\.?p\\.?a|c\\.\\s+p\\.\\s+a(?=\\.)|' +
  'c\\.?g\\.?c|c\\.\\s+g\\.\\s+c(?=\\.)|' +
  'c\\.?\\s*c|c\\.?\\s*p|' +
  'cost|c\\.?\\s*d\\.?\\s*s|(?:cod\\.?|c\\.)\\s*nav|c\\.?\\s*n|prel|cod\\.?\\s*civ|cod\\.?\\s*pen|cod\\.?\\s*post)' +
  "(?!\\.?[a-zà-ÿ])(?!\\.?['’][a-zà-ÿ])\\.?)";

// Preposizioni articolate che precedono "articolo" (dell'articolo, dall'articolo, etc.)
const PREPOSITION_PATTERN = "(?:dell?'|dall?'|all?'|nell?'|sull?')?";

// «artt. 473-bis.12-473-bis.15 c.p.c.»: the link opens the first article, of the act the range names. Read up to its first
// number, the range lost that act and the article went to the act being read. No spaces: «art. 5 - 10 giorni» is no range.
const RANGE_END = `(?:-${ARTICLE_NUMBER_SOURCE})?`;

// Pattern base per "articolo" con tutte le varianti
const ARTICLE_WORD_PATTERN = `${PREPOSITION_PATTERN}art(?:icol[oi])?t?\\.?`;
// Tra «art.» e il numero lo spazio può mancare («art.615ter»); dopo «art» o «articolo» senza punto no.
const ARTICLE_WORD_GAP = '(?:(?<=\\.)\\s*|\\s+)';

// Atti nominati per esteso ("codice civile", "Costituzione", "codice del
// consumo"): il vocabolario è quello della palette, una sola copia.
const FULL_ACT_NAME_MAP: Record<string, string> = Object.fromEntries(FULL_ACT_NAMES);
const FULL_ACT_NAME_SOURCE = FULL_ACT_NAMES
  .map(([name]) => name
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/'/g, "['’]")
    .replace(/\s+/g, '\\s+'))
  .join('|');

// Atti nazionali numerati (legge, L., d.lgs., decreto legislativo, ecc.),
// condiviso dal PATTERN 1 (atto prima) e dal PATTERN 1a (articolo prima)
const NATIONAL_ACT_SOURCE =
  'legge|l\\.|' +
  'decreto\\s+legge|d\\.?\\s*l\\.?|dl|' +
  'decreto\\s+legislativo|d\\.?\\s*lgs\\.?|dlgs|' +
  'd\\.?\\s*p\\.?\\s*r\\.?|dpr|' +
  'regio\\s+decreto|r\\.?\\s*d\\.?|rd';

// Ciò che, dopo un articolo senza atto, fa pensare a un codice ("c.c.", "c.g.c.", "cod. …",
// anche uno che nessun pattern sa leggere): i PATTERN 4 e 5 non danno quell'articolo alla
// norma in lettura. "cost" e "cod" valgono da soli, col punto o come "costituzion…" e
// "codic…" ("Costit." compreso): "gli artt. 5 e 6 costituiscono" e "codificano" sono parole, e
// l'elenco resta un link.
const CODE_AFTER_SOURCE =
  '\\s*(?:,\\s*)?(?:c\\.?\\s*c|c\\.?\\s*p|c\\.?\\s*g\\.?\\s*c|' +
  'cost(?:ituzion|it(?:\\.|(?![a-zà-ÿ]))|\\.|(?![a-zà-ÿ]))|prel|cod(?:ic|\\.|(?![a-zà-ÿ])))';

// What the prose puts between an article and the act it belongs to, besides the number: «comma 2», «commi 1 e 2»,
// «secondo comma», «primo periodo», «paragrafo 2», «lettera m)». One copy, for the readers that skip it before an act
// (`commaClause`) and for the guard that refuses the bare article (`namesAnotherAct`).
const ORDINAL_SOURCE = '(?:prim[oa]|second[oa]|terz[oa]|quart[oa]|quint[oa]|sest[oa]|settim[oa]|ottav[oa]|non[oa]|decim[oa]|ultim[oa]|unic[oa])';
const ARTICLE_CLAUSE_SOURCE =
  `(?:comm[ai]|co\\.)\\s*${ARTICLE_NUMBER_SOURCE}(?:\\s*(?:,|\\be\\b)\\s*${ARTICLE_NUMBER_SOURCE})*` +
  `|${ORDINAL_SOURCE}\\s+(?:comma|periodo|capoverso)\\b` +
  '|(?:paragrafo|par\\.|§)\\s*\\d+(?:-?[a-z]+)?' +
  '|(?:lett\\.\\s*|(?:lett|lettera)\\s+)(?:[a-z]{1,2}(?:-[a-z]+)?|\\d+)\\)?(?![a-zà-ÿ\\d])';

// The acts the prose gives an article to with «del/della …»: if one follows an article no reader has taken, the article is
// not the act being read's, and a wrong link is worse than none. Beside the laws and the codes, the instruments that
// carry their own articles: conventions, protocols, charters, statutes, treaties, agreements, consolidated texts.
const OTHER_ACT_SOURCE =
  'legg[ei]|l\\.|decret[oi]|d\\.?\\s*lgs|dlgs|d\\.\\s*l\\.|d\\.?\\s*p\\.?\\s*r|dpr|d\\.\\s*m\\.|dpcm|' +
  'd\\.\\s*p\\.\\s*c\\.\\s*m|regolament[oi]|reg\\.|direttiv[ae]|dir\\.|r\\.?\\s*d\\.|rd\\b|dl\\b|' +
  'codic[ei]|costituzion[ei]|trattat[oi]|tue\\b|tfue\\b|cdfue\\b|' +
  'convenzion[ei]|protocoll[oi]|cart[ae]|statut[oi]|accord[oi]|patt[oi]|intes[ae]|concordat[oi]|' +
  'test[oi]\\s+unic[oi]|t\\.\\s*u\\.|decision[ei]|raccomandazion[ei]|risoluzion[ei]|ordinanz[ae]';

// «ha disposto (con l'art. 5, comma 2) che …»: the formula of Normattiva's update notes. The article is the amending
// act's, named before it, never the act being read's. Its own words run to a bracket that is not an enumerator's
// («lettera c)»), at most this far: a bracket that never closes keeps silent on what follows, up to there.
const NOTE_FORMULA = /\(\s{0,3}con\s{1,3}(?:l['’]\s{0,3}|gli\s{1,3})art/gi;
const NOTE_FORMULA_MAX = 300;
const ENUMERATOR_BRACKET = /(?:\blett(?:era|ere|\.)?\s*|[,;e]\s+)[a-z]{1,2}(?:-[a-z]+)?$|(?:\bn(?:umer[oi]|\.)|\bpunt[oi])\s*\d+$/i;

/** The spans of those formulas in `text`. */
function noteFormulas(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  for (const m of text.matchAll(NOTE_FORMULA)) {
    const start = m.index ?? 0;
    if (spans.length && start < spans[spans.length - 1][1]) continue;
    const limit = Math.min(text.length, start + NOTE_FORMULA_MAX);
    let depth = 0;
    let end = limit;
    for (let i = start; i < limit; i++) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')' && !ENUMERATOR_BRACKET.test(text.slice(Math.max(start, i - 30), i))) {
        depth -= 1;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    spans.push([start, end]);
  }
  return spans;
}

/**
 * Normalizza il tipo atto
 */
function normalizeActType(input: string): string {
  const normalized = input.toLowerCase().replace(/\s+/g, ' ').trim();

  // Prima cerca match esatto
  if (ABBREVIATION_TO_ACT_TYPE[normalized]) {
    return ABBREVIATION_TO_ACT_TYPE[normalized];
  }
  if (SUFFIX_TO_ACT_TYPE[normalized]) {
    return SUFFIX_TO_ACT_TYPE[normalized];
  }

  // Poi senza spazi e senza punti: "cod nav", "cod.nav" e "c. g. c." sono le forme
  // della tabella. Nessuna forma, così ridotta, è quella di un altro atto.
  const bare = (form: string) => form.replace(/[\s.]/g, '');
  const bareInput = bare(normalized);
  for (const [abbr, actType] of Object.entries(ABBREVIATION_TO_ACT_TYPE)) {
    if (bare(abbr) === bareInput) {
      return actType;
    }
  }
  for (const [suffix, actType] of Object.entries(SUFFIX_TO_ACT_TYPE)) {
    if (bare(suffix) === bareInput) {
      return actType;
    }
  }

  return normalized;
}

/**
 * Genera una chiave di cache univoca per la citazione
 */
export function generateCacheKey(parsed: ParsedCitationData): string {
  const parts = [
    parsed.act_type.toLowerCase().replace(/\s+/g, '-'),
    parsed.article,
  ];
  if (parsed.act_number) parts.push(parsed.act_number);
  if (parsed.date) parts.push(parsed.date);
  return parts.join('::');
}

/**
 * Estrae tutte le citazioni normative dal testo.
 */
export function extractCitations(text: string, defaultNorma?: NormaContext): CitationMatch[] {
  if (!text || typeof text !== 'string') return [];

  // Rimuovi tag HTML per il matching (ma mantieni posizioni)
  const cleanText = text.replace(/<[^>]+>/g, (match) => ' '.repeat(match.length));

  const matches: CitationMatch[] = [];
  // Un carattere per posizione, 1 se una citazione (o un intervallo rinunciato) lo copre: il
  // controllo costa quanto l'intervallo, non quante citazioni ci sono già (con migliaia di
  // citazioni la scansione di tutte era quadratica).
  const used = new Uint8Array(cleanText.length);
  const markUsed = (start: number, end: number): void => {
    used.fill(1, start, end);
  };

  // Helper per verificare se una posizione è già usata
  const isOverlapping = (start: number, end: number): boolean => {
    for (let i = Math.max(0, start); i < end && i < used.length; i++) {
      if (used[i]) return true;
    }
    return false;
  };
  // A regional law is never a State law's citation (G-577): its words are taken before any pattern reads them.
  for (const [start, end] of regionalLawSpans(cleanText)) markUsed(start, end);

  // Helper per aggiungere un match
  const addMatch = (
    matchText: string,
    startIndex: number,
    endIndex: number,
    parsed: ParsedCitationData
  ) => {
    if (isOverlapping(startIndex, endIndex)) return;
    // «art. 6.1 GDPR»: article 6, its first paragraph.
    if (parsed.article) parsed = { ...parsed, article: splitDottedParagraph(parsed.article, parsed.act_type).article };

    matches.push({
      text: matchText,
      startIndex,
      endIndex,
      parsed,
      cacheKey: generateCacheKey(parsed),
    });
    markUsed(startIndex, endIndex);
  };

  // A number read only in part («art. 648-ter.100») is no link: never the article its first figures name.
  for (const m of cleanText.matchAll(new RegExp(`${ARTICLE_WORD_PATTERN}${ARTICLE_WORD_GAP}${ARTICLE_NUMBER_SOURCE}`, 'gi'))) {
    if (NUMBER_GOES_ON_IN_TEXT.test(cleanText.slice(m.index + m[0].length, m.index + m[0].length + 40))) markUsed(m.index, m.index + m[0].length);
  }

  // ============================================
  // PATTERN 0: Atti UE, che leggono la coppia nel loro ordine
  // Es: "regolamento (UE) 2016/679, art. 5", "direttiva 2002/58/CE art. 5",
  //     "reg. ue 679/2016 art. 5", "art. 5 del regolamento (UE) 2016/679",
  //     "articoli 8 e 9 del regolamento (UE) 2016/679"
  // Prima del pattern italiano, così è questo a rivendicare l'intervallo:
  // letto come numero/anno, "2016/679" diventava il regolamento n. 2016.
  // Il marcatore è obbligatorio per i regolamenti: in un testo normativo un
  // "regolamento n. 5/2020" senza (UE) è di regola un regolamento interno.
  // Un elenco produce un link per numero, tutti verso l'atto UE: lasciato al
  // PATTERN 4 finiva sulla norma corrente, cioè sull'atto sbagliato.
  // ============================================
  const euHead = buildEuHeadSource();
  // Un articolo: numero, intervallo ("1-10") o suffisso ("2-bis")
  const articleItem = `${ARTICLE_NUMBER_SOURCE}(?:\\s*-\\s*${ARTICLE_NUMBER_SOURCE})?`;
  const articleList = `${articleItem}(?:\\s*(?:,|\\be\\b)\\s*${articleItem})*`;
  // "comma 1", "commi 1 e 2", "co. 3", "secondo comma", "primo periodo", "paragrafo 2", "lett. b)": qualifica
  // l'articolo, mai l'atto; la virgola di chiusura è punteggiatura normale
  const commaClause = `(?:\\s*(?:,\\s*)?(?:${ARTICLE_CLAUSE_SOURCE}))*`;
  // Parole d'atto che la prosa lega a un articolo con "del/della": se seguono
  // un articolo che nessun pattern ha saputo agganciare, quell'articolo NON è
  // della norma in lettura, e un link sbagliato è peggio di nessun link.
  // Residui che il PATTERN 4/5 lascia davanti a "del": la ")" di "lett. b)",
  // virgole, clausole di comma, lettera o numero.
  const tailResidue =
    // «…, lettera» is taken with the article, and leaves its letter: « r), della legge …».
    // the suffix of a comma number the pattern left («comma 2-bis»): the number was taken up to its hyphen
    '(?:^\\s*[a-z]{1,2}(?:-[a-z]+)?\\)|^-[a-z]{2,}\\b)?(?:\\s*[,)]|\\s*(?:' + ARTICLE_CLAUSE_SOURCE +
    '|(?:numero|n\\.)\\s*[a-z0-9]+\\)?))*';
  const namesAnotherAct = (tail: string) => new RegExp(
    `^${tailResidue}\\s*(?:delle|dello|della|degli|dei|del|dell['’])\\s*(?:${OTHER_ACT_SOURCE})(?![a-zà-ÿ])`,
    'i'
  ).test(tail);

  // «art. 3, primo comma, Cost.», «art. 5, quinto comma, cod. proc. civ.»: a code after a clause the pattern left behind.
  const codeAfterRegex = new RegExp(`^${tailResidue}${CODE_AFTER_SOURCE}`, 'i');
  const codeAfterClause = (tail: string) => codeAfterRegex.test(tail);

  // La virgola prima dell'atto e almeno uno spazio, in un solo modo (`\\s*,?\\s+` darebbe
  // un tempo quadratico su una lunga fila di spazi).
  const commaGap = '(?:\\s*,)?\\s+';

  const addArticleList = (
    whole: string, wholeStart: number, listText: string, listStart: number,
    base: { act_type: string; act_number?: string; date?: string }
  ) => {
    const numbers = Array.from(listText.matchAll(new RegExp(articleItem, 'gi')));
    if (numbers.length <= 1) {
      addMatch(whole, wholeStart, wholeStart + whole.length, {
        ...base, article: toApiArticleNumber(listText), confidence: 0.95,
      });
      return;
    }
    for (const n of numbers) {
      const start = listStart + (n.index ?? 0);
      addMatch(n[0], start, start + n[0].length, {
        ...base, article: toApiArticleNumber(n[0]), confidence: 0.95,
      });
    }
  };

  const euBase = (head: string, first: string, second: string, trailingMarker: string | undefined) => {
    const kind = euKindOf(head);
    // Il marcatore è obbligatorio per i regolamenti, nella testa o in coda
    // alla coppia ("regolamento 1049/2001/CE"): in un testo normativo un
    // "regolamento n. 5/2020" senza (UE) è di regola un regolamento interno.
    const markers = `${head} ${trailingMarker ?? ''}`;
    if (kind === 'regolamento' && !hasEuMarker(markers)) return null;
    const pair = resolveEuPair(first, second, {
      kind, trailingMarker: Boolean(trailingMarker), oldMarker: isOldEuMarker(markers),
    });
    return pair ? { act_type: EU_ACT_TYPES[kind], act_number: pair.actNumber, date: pair.year } : null;
  };

  // La preposizione è facoltativa: "art. 5 direttiva (UE) 2016/680" e
  // "art. 7 d.lgs. 196/2003" sono la scorciatoia corrente nella prosa.
  const preposition = "(?:(?:delle|dello|della|degli|dei|del|dell['’])\\s*)?";

  // 0a: "art. 5 del regolamento (UE) 2016/679", "articoli 8 e 9 del …"
  // Gruppi: 1 prefisso articolo, 2 elenco, 3-5 testa/coppia UE, 6 marcatore finale.
  const euArticleFirstRegex = new RegExp(
    `(${ARTICLE_WORD_PATTERN}\\s*)(${articleList})${commaClause}${commaGap}${preposition}` +
    `${euHead}${EU_PAIR_SOURCE}`,
    'gi'
  );

  let match;
  while ((match = euArticleFirstRegex.exec(cleanText)) !== null) {
    const [, prefix, listText, head, first, second, trailingMarker] = match;
    const base = euBase(head, first, second, trailingMarker);
    if (!base) continue;
    addArticleList(match[0], match.index, listText, match.index + prefix.length, base);
  }

  // 0b: "regolamento (UE) 2016/679, art. 5", "regolamento (UE) 2016/679, articoli 8 e 9"
  const euCitationRegex = new RegExp(
    `\\b${euHead}${EU_PAIR_SOURCE}` +
    `(?:\\s*(?:,\\s*)?${ARTICLE_WORD_PATTERN}\\s*(${articleList}))?`,
    'gi'
  );

  while ((match = euCitationRegex.exec(cleanText)) !== null) {
    const [, head, first, second, trailingMarker, listText] = match;

    // Senza articolo niente anteprima, come per il pattern italiano
    if (!listText) continue;
    if (isOverlapping(match.index, match.index + match[0].length)) continue;

    const base = euBase(head, first, second, trailingMarker);
    if (!base) continue;
    addArticleList(match[0], match.index, listText, match.index + match[0].length - listText.length, base);
  }

  // ============================================
  // PATTERN 1a: Articolo PRIMA di un atto nazionale numerato
  // Es: "art. 7 del d.lgs. 196/2003", "artt. 1, 2 e 3 del d.lgs. 196/2003",
  //     "art. 5, comma 1, della legge 241/1990", "art. 7 d.lgs. 196/2003"
  // È la forma corrente nella prosa: lasciata al PATTERN 5, l'articolo
  // finiva sulla norma in lettura, cioè su un atto sbagliato, in silenzio.
  // Gruppi: 1 prefisso, 2 elenco, 3 tipo atto, 4 numero, 5 anno.
  // ============================================
  const nationalArticleFirstRegex = new RegExp(
    `(${ARTICLE_WORD_PATTERN}\\s*)(${articleList})${commaClause}${commaGap}${preposition}` +
    `(${NATIONAL_ACT_SOURCE})\\s+(?:n\\.?\\s*)?(\\d+)\\s*[/\\\\]\\s*(\\d{4}|\\d{2})\\b`,
    'gi'
  );

  while ((match = nationalArticleFirstRegex.exec(cleanText)) !== null) {
    if (isOverlapping(match.index, match.index + match[0].length)) continue;
    const [, prefix, listText, actTypeMatch, actNumber, year] = match;
    addArticleList(match[0], match.index, listText, match.index + prefix.length, {
      act_type: normalizeActType(actTypeMatch),
      act_number: actNumber,
      date: expandTwoDigitYear(year),
    });
  }

  // ============================================
  // PATTERN 1b: Articolo prima di un atto nominato per esteso
  // Es: "art. 5 del codice civile", "art. 117 della Costituzione",
  //     "artt. 2043 e 2059 del codice civile", "art. 3 del codice del consumo"
  // Gruppi: 1 prefisso, 2 elenco, 3 nome dell'atto.
  // ============================================
  const namedActRegex = new RegExp(
    // Un nome non è il prefisso di uno più lungo: "codice penale militare di
    // pace" non è il codice penale.
    `(${ARTICLE_WORD_PATTERN}\\s*)(${articleList})${commaClause}${commaGap}${preposition}(${FULL_ACT_NAME_SOURCE})(?![a-zà-ù])(?!\\s+milita(?:re|ri)\\b)`,
    'gi'
  );

  while ((match = namedActRegex.exec(cleanText)) !== null) {
    if (isOverlapping(match.index, match.index + match[0].length)) continue;
    const [, prefix, listText, name] = match;
    const actType = FULL_ACT_NAME_MAP[name.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ')];
    if (!actType) continue;
    const named = actAfterName(cleanText, match.index + match[0].length, actType);
    if (named === 'contradicted') { markUsed(match.index, match.index + match[0].length); continue; }
    addArticleList(match[0], match.index, listText, match.index + prefix.length, named ?? { act_type: actType });
  }

  // ============================================
  // PATTERN 1: Citazioni complete con numero/anno
  // Es: "legge 241/1990", "L. 241/90", "d.lgs. 50/2016 art. 3"
  // ============================================
  const fullCitationRegex = new RegExp(
    // Tipo atto (legge, L., d.lgs., decreto legislativo, etc.)
    `(${NATIONAL_ACT_SOURCE})` +
    // Spazio e numero/anno (l'anno ha due o quattro cifre)
    '\\s+(?:n\\.?\\s*)?(\\d+)\\s*[/\\\\]\\s*(\\d{4}|\\d{2})\\b' +
    // Articolo opzionale
    `(?:\\s*(?:,\\s*)?${ARTICLE_WORD_PATTERN}\\s*(${ARTICLE_NUMBER_SOURCE}))?`,
    'gi'
  );

  while ((match = fullCitationRegex.exec(cleanText)) !== null) {
    const actTypeMatch = match[1];
    const actNumber = match[2];
    const year = expandTwoDigitYear(match[3]);
    const article = match[4];

    // Se non c'è articolo, skip (non possiamo fare preview di tutta la legge)
    if (!article) continue;

    addMatch(match[0], match.index, match.index + match[0].length, {
      act_type: normalizeActType(actTypeMatch),
      act_number: actNumber,
      date: year,
      article: toApiArticleNumber(article),
      confidence: 0.95,
    });
  }

  // ============================================
  // PATTERN 2: Articoli multipli con suffisso
  // Es: "artt. 1 e 2 c.c.", "artt. 1, 2, 3 c.p."
  // ============================================
  const multiArticleRegex = new RegExp(
    `${PREPOSITION_PATTERN}artt?\\.?\\s+` +
    '(' + ARTICLE_NUMBER_SOURCE + ')' + RANGE_END +  // Primo articolo
    '(?:\\s*[,e]\\s*' + ARTICLE_NUMBER_SOURCE + ')*' +  // Altri articoli
    '\\s+' +
    // Suffisso tipo atto
    ACT_SUFFIX_PATTERN,
    'gi'
  );

  while ((match = multiArticleRegex.exec(cleanText)) !== null) {
    if (isOverlapping(match.index, match.index + match[0].length)) continue;

    const firstArticle = match[1];
    const actTypeSuffix = match[2];
    const actType = normalizeActType(actTypeSuffix);

    const named = actAfterName(cleanText, match.index + match[0].length, actType);
    if (named === 'contradicted') { markUsed(match.index, match.index + match[0].length); continue; }
    // Aggiungi solo il primo articolo (gli altri sono correlati)
    addMatch(match[0], match.index, match.index + match[0].length, {
      ...(named ?? { act_type: actType }),
      article: toApiArticleNumber(firstArticle),
      confidence: 0.85,
    });
  }

  // ============================================
  // PATTERN 3: Articolo singolo con suffisso tipo atto
  // Es: "art. 2043 c.c.", "articolo 575 c.p.", "art. 5, comma 1, c.c."
  // ============================================
  const articleWithSuffixRegex = new RegExp(
    `${ARTICLE_WORD_PATTERN}${ARTICLE_WORD_GAP}` +
    '(' + ARTICLE_NUMBER_SOURCE + ')' + RANGE_END +
    // Ignora comma/lettera opzionali
    '(?:\\s*(?:,\\s*)?(?:comma|co\\.|lett\\.?)\\s*[\\d\\w]+)*' +
    // Separatore e suffisso tipo atto
    '\\s*(?:,\\s*)?' +
    ACT_SUFFIX_PATTERN,
    'gi'
  );

  while ((match = articleWithSuffixRegex.exec(cleanText)) !== null) {
    if (isOverlapping(match.index, match.index + match[0].length)) continue;

    const article = match[1];
    const actTypeSuffix = match[2];

    const actType = normalizeActType(actTypeSuffix);
    const named = actAfterName(cleanText, match.index + match[0].length, actType);
    if (named === 'contradicted') { markUsed(match.index, match.index + match[0].length); continue; }
    addMatch(match[0], match.index, match.index + match[0].length, {
      ...(named ?? { act_type: actType }),
      article: toApiArticleNumber(article),
      confidence: 0.9,
    });
  }

  // The bare articles go to the act being read: not those of an update note's formula. The patterns above, which read an
  // act beside the article, are already done.
  if (defaultNorma?.tipo_atto) for (const [start, end] of noteFormulas(cleanText)) markUsed(start, end);

  // ============================================
  // PATTERN 4: Articoli multipli senza suffisso (usa norma corrente)
  // Es: "articoli 8 e 9", "artt. 1, 2 e 3", "degli articoli 8 e 9"
  // Crea match separati per ogni numero di articolo
  // ============================================
  if (defaultNorma?.tipo_atto) {
    const multiArticleNoSuffixRegex = new RegExp(
      `(${PREPOSITION_PATTERN}(?:artt?\\.?|articol[oi])\\s+)` +  // Gruppo 1: prefisso
      // Cattura tutto il gruppo di numeri: "8 e 9" o "1, 2 e 3", per intero (come nel
      // PATTERN 5: "artt. 8 e 19 cod. xyz" non diventa "8 e 1")
      '(?=(' + ARTICLE_NUMBER_SOURCE + '(?:\\s*[,e]\\s*' + ARTICLE_NUMBER_SOURCE + ')+))\\2',  // Gruppo 2: numeri
      'gi'
    );
    const codeAfter = new RegExp(`^${CODE_AFTER_SOURCE}`, 'i');

    while ((match = multiArticleNoSuffixRegex.exec(cleanText)) !== null) {
      const fullMatchStart = match.index;
      const fullMatchEnd = match.index + match[0].length;

      // Verifica che l'intero range non sia già usato
      if (isOverlapping(fullMatchStart, fullMatchEnd)) continue;
      const tail = cleanText.slice(fullMatchEnd, fullMatchEnd + 120);
      if (codeAfter.test(tail) || codeAfterClause(tail) || namesAnotherAct(tail)) {
        // Rinunciato: l'intervallo va marcato, o il PATTERN 5 riprende il
        // primo articolo dell'elenco e lo dà alla norma in lettura.
        markUsed(fullMatchStart, fullMatchEnd);
        continue;
      }

      const prefix = match[1];  // "articoli " o "degli articoli "
      const articlesGroup = match[2];  // "8 e 9"

      // Trova la posizione di ogni numero all'interno del testo originale
      const numberRegex = new RegExp(`(${ARTICLE_NUMBER_SOURCE})`, 'gi');
      let numMatch;

      // La posizione base è dopo il prefisso
      const numbersStartIndex = fullMatchStart + prefix.length;

      while ((numMatch = numberRegex.exec(articlesGroup)) !== null) {
        const articleNum = numMatch[1];
        const numStartInGroup = numMatch.index;
        const numEndInGroup = numMatch.index + numMatch[0].length;

        // Calcola posizione assoluta nel testo
        const absStart = numbersStartIndex + numStartInGroup;
        const absEnd = numbersStartIndex + numEndInGroup;

        // Verifica che questo specifico numero non sia già coperto
        if (!isOverlapping(absStart, absEnd)) {
          addMatch(articleNum, absStart, absEnd, {
            act_type: defaultNorma.tipo_atto,
            act_number: defaultNorma.numero_atto,
            date: defaultNorma.data,
            article: toApiArticleNumber(articleNum),
            confidence: 0.75,
          });
        }
      }
    }
  }

  // ============================================
  // PATTERN 5: Articolo semplice (usa norma corrente come default)
  // Es: "art. 5", "articolo 123", "art. 5, comma 1"
  // ============================================
  if (defaultNorma?.tipo_atto) {
    const simpleArticleRegex = new RegExp(
      `${ARTICLE_WORD_PATTERN}${ARTICLE_WORD_GAP}` +
      // Il numero e il suffisso sono presi per intero (un lookahead e il suo riferimento
      // fanno un gruppo atomico): davanti a un atto che il lookahead qui sotto esclude,
      // "art. 69 cod. nav." tornava indietro di una cifra, e "art. 6" finiva sulla norma
      // in lettura; "art. 5-bis" lasciava il suffisso e diventava "art. 5".
      '(?=((' + ARTICLE_NUMBER_SOURCE + ')' + RANGE_END + '))\\1' +
      // Ignora comma/lettera opzionali (ma non catturare suffisso tipo atto), anche
      // queste per intero: "art. 69, comma 2, cod. xyz" non torna a "art. 69"
      '(?=((?:\\s*(?:,\\s*)?(?:comma|co\\.|lett\\.?)\\s*[\\d\\w]+)*))\\3' +
      // Negative lookahead per non matchare se c'è un suffisso tipo atto dopo
      `(?!${CODE_AFTER_SOURCE})`,
      'gi'
    );

    while ((match = simpleArticleRegex.exec(cleanText)) !== null) {
      if (isOverlapping(match.index, match.index + match[0].length)) continue;
      const end = match.index + match[0].length;
      const tail = cleanText.slice(end, end + 120);
      if (namesAnotherAct(tail) || codeAfterClause(tail)) continue;

      const article = match[2];

      addMatch(match[0], match.index, match.index + match[0].length, {
        act_type: defaultNorma.tipo_atto,
        act_number: defaultNorma.numero_atto,
        date: defaultNorma.data,
        article: toApiArticleNumber(article),
        confidence: 0.7,
      });
    }
  }

  // Ordina per posizione
  return matches.sort((a, b) => a.startIndex - b.startIndex);
}

/**
 * Vero se `to` (il relatedTarget di un mouseleave) sta ancora dentro la
 * stessa citazione di `from`: una citazione avvolta per segmenti è fatta di
 * più span con lo stesso data-cache-key, e passare da uno all'altro non è
 * uscire dalla citazione. Senza questa guardia l'anteprima si chiudeva
 * proprio sulle citazioni che l'avvolgimento per segmenti aveva sistemato.
 */
export function isSameCitationTarget(from: Element, to: EventTarget | null): boolean {
  const candidate = to as Element | null;
  if (!candidate || typeof candidate.closest !== 'function') return false;
  const target = candidate.closest('.citation-hover');
  if (!target) return false;
  return target.getAttribute('data-cache-key') === from.getAttribute('data-cache-key');
}

/**
 * Serializza i dati della citazione per l'attributo data-citation
 */
export function serializeCitation(parsed: ParsedCitationData): string {
  return JSON.stringify(parsed);
}

/**
 * Deserializza i dati della citazione dall'attributo data-citation
 */
export function deserializeCitation(data: string): ParsedCitationData | null {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/** A detected citation, as its link names it: the short label of the source convention. */
export function formatCitationLabel(parsed: ParsedCitationData): string {
  return labelFromParams(parsed);
}

/** Where `renderArticleHtml` opens the update notes. The text is escaped, so no text spells it. */
const NOTES_OPEN = '<div class="vlx-updates">';

/** The article's own words in its rendered text: what comes before the update notes (all of it, where there are none). */
export function htmlBeforeNotes(html: string): string {
  const at = html.indexOf(NOTES_OPEN);
  return at < 0 ? html : html.slice(0, at);
}

/** `wrapCitationsInHtml` up to the update notes, whose citations the renderer has already drawn (`citationMarks`). */
export function wrapCitationsBeforeNotes(html: string, defaultNorma?: NormaContext): string {
  const at = html.indexOf(NOTES_OPEN);
  return at < 0 ? html : wrapCitationsInHtml(html.slice(0, at), defaultNorma) + html.slice(at);
}

/**
 * Applica il wrapping delle citazioni al testo HTML.
 * Restituisce il testo con le citazioni wrappate in span.
 */
export function wrapCitationsInHtml(
  html: string,
  defaultNorma?: NormaContext
): string {
  const citations = extractCitations(html, defaultNorma);

  if (citations.length === 0) return html;

  // Processa dal fondo per non invalidare gli indici
  let result = html;
  for (let i = citations.length - 1; i >= 0; i--) {
    const citation = citations[i];
    const serialized = serializeCitation(citation.parsed);
    const escaped = serialized.replace(/"/g, '&quot;');
    const open = `<span class="citation-hover" data-citation="${escaped}" data-cache-key="${citation.cacheKey}">`;

    const before = result.substring(0, citation.startIndex);
    const after = result.substring(citation.endIndex);
    const matchHtml = result.substring(citation.startIndex, citation.endIndex);

    // La citazione può attraversare un tag (un link lasciato nel testo, il
    // <mark> di un'evidenziazione): uno span aperto dentro un elemento e
    // chiuso fuori non è HTML. Si avvolge quindi ogni segmento di testo per
    // conto suo e i tag si lasciano dove stanno.
    const wrapped = matchHtml.replace(/<[^>]*>|[^<]+/g, piece =>
      piece.startsWith('<') ? piece : `${open}${piece}</span>`
    );

    result = before + wrapped + after;
  }

  return result;
}
