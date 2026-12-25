/**
 * Parser per citazioni normative non strutturate.
 * Converte input come "art 3 dlgs 233/1990" in SearchParams strutturati.
 * Supporta alias personalizzati utente (es. "gdpr" → Regolamento UE 679/2016).
 */

import type { CustomAlias } from '../types';
import { EU_ACT_TYPES, EU_PAIR_SOURCE, buildEuHeadSource, euKindOf, isOldEuMarker, resolveEuPair } from './euCitation';
import { expandTwoDigitYear, parseItalianDate } from './dateUtils';
import {
  ARTICLE_NUMBER_SOURCE, ARTICLE_SUFFIX_ALTERNATION, canonicalArticleNumber, NUMBER_GOES_ON, ORDINAL_SOURCE, splitDottedParagraph,
} from './articleSuffixes';
import { formerCode } from './actBesideName';
import { citesRegionalLaw } from './regionalLaw';
import { labelFromParams } from './sources';
import { identifiesAct, isNumberedActType } from './sources/numberedActTypes';
import { ANNEX_SIGLE, CODES_TABLE } from './sources/actTypes';

export interface ParsedCitation {
  act_type?: string;
  act_number?: string;
  date?: string;
  article?: string;
  comma?: string; // il comma citato («773», «4-bis»), uno solo e con un solo articolo
  annex?: string; // l'allegato, come lo scrive la convenzione: "(Allegato A)", "(All. A)"
  confidence: number; // 0-1 quanto siamo sicuri del parsing
  fromAlias?: boolean; // true se risolto da alias utente
  aliasId?: string; // ID dell'alias usato
}

/**
 * Mappatura completa abbreviazioni → act_type
 * Basata su NORMATTIVA_SEARCH dal backend + abbreviazioni EU
 */
const ABBREVIATION_MAP: Record<string, string> = {
  // === FONTI PRIMARIE ===
  'l': 'legge',
  'l.': 'legge',
  'legge': 'legge',
  'dl': 'decreto legge',
  'd.l.': 'decreto legge',
  'd.l': 'decreto legge',
  'decreto legge': 'decreto legge',
  'dlgs': 'decreto legislativo',
  'd.lgs': 'decreto legislativo',
  'd.lgs.': 'decreto legislativo',
  'decreto legislativo': 'decreto legislativo',
  'dpr': 'decreto del presidente della repubblica',
  'd.p.r.': 'decreto del presidente della repubblica',
  'd.p.r': 'decreto del presidente della repubblica',
  'rd': 'regio decreto',
  'r.d.': 'regio decreto',
  'r.d': 'regio decreto',
  'regio decreto': 'regio decreto',
  'cost': 'costituzione',
  'cost.': 'costituzione',
  'costituzione': 'costituzione',
  // Le forme brevi della convenzione delle fonti (sources/actTypes.ts): ognuna
  // deve tornare al suo tipo. Senza queste "l. cost." era la Costituzione (il
  // "cost." dentro), "r.d.l." un decreto-legge e "d.lgs.lgt." un decreto
  // legislativo: atti veri, ma altri.
  'decreto-legge': 'decreto legge',
  'l. cost.': 'legge costituzionale',
  'l.cost.': 'legge costituzionale',
  'legge cost.': 'legge costituzionale',
  'l. costituzionale': 'legge costituzionale',
  'legge costituzionale': 'legge costituzionale',
  'r.d.l.': 'regio decreto legge',
  'regio decreto legge': 'regio decreto legge',
  'regio decreto-legge': 'regio decreto legge',
  'd.lgs.lgt.': 'decreto legislativo luogotenenziale',
  'decreto legislativo luogotenenziale': 'decreto legislativo luogotenenziale',

  // === CODICI FONDAMENTALI ===
  'cc': 'codice civile',
  'c.c.': 'codice civile',
  'c.c': 'codice civile',
  'cod. civ.': 'codice civile',
  'codice civile': 'codice civile',
  'cp': 'codice penale',
  'c.p.': 'codice penale',
  'c.p': 'codice penale',
  'cod. pen.': 'codice penale',
  'codice penale': 'codice penale',
  'cpc': 'codice di procedura civile',
  'c.p.c.': 'codice di procedura civile',
  'c.p.c': 'codice di procedura civile',
  'cod. proc. civ.': 'codice di procedura civile',
  'codice di procedura civile': 'codice di procedura civile',
  'cpp': 'codice di procedura penale',
  'c.p.p.': 'codice di procedura penale',
  'c.p.p': 'codice di procedura penale',
  'cod. proc. pen.': 'codice di procedura penale',
  'codice di procedura penale': 'codice di procedura penale',
  'prel': 'preleggi',
  'prel.': 'preleggi',
  'disp. prel.': 'preleggi',
  'preleggi': 'preleggi',

  // === CODICI SETTORIALI ===
  'cds': 'codice della strada',
  'cod. strada': 'codice della strada',
  'codice della strada': 'codice della strada',
  'cn': 'codice della navigazione',
  'cod. nav.': 'codice della navigazione',
  'codice della navigazione': 'codice della navigazione',
  'cdc': 'codice del consumo',
  'cod. consumo': 'codice del consumo',
  'codice del consumo': 'codice del consumo',
  'cad': "codice dell'amministrazione digitale",
  'cod. amm. dig.': "codice dell'amministrazione digitale",
  "codice dell'amministrazione digitale": "codice dell'amministrazione digitale",
  'ccp': 'codice dei contratti pubblici',
  'c.c.p': 'codice dei contratti pubblici',
  'cod. contr. pubb.': 'codice dei contratti pubblici',
  'codice dei contratti pubblici': 'codice dei contratti pubblici',
  'cpi': 'codice della proprietà industriale',
  'c.p.i.': 'codice della proprietà industriale',
  'cod. prop. ind.': 'codice della proprietà industriale',
  'codice della proprietà industriale': 'codice della proprietà industriale',
  'cpd': 'codice in materia di protezione dei dati personali',
  'cod. prot. dati': 'codice in materia di protezione dei dati personali',
  'codice privacy': 'codice in materia di protezione dei dati personali',
  'cbc': 'codice dei beni culturali e del paesaggio',
  'cod. beni cult.': 'codice dei beni culturali e del paesaggio',
  'codice dei beni culturali e del paesaggio': 'codice dei beni culturali e del paesaggio',
  'cap': 'codice delle assicurazioni private',
  'cod. ass. priv.': 'codice delle assicurazioni private',
  'codice delle assicurazioni private': 'codice delle assicurazioni private',
  'cce': 'codice delle comunicazioni elettroniche',
  'cod. com. elet.': 'codice delle comunicazioni elettroniche',
  'codice delle comunicazioni elettroniche': 'codice delle comunicazioni elettroniche',
  // «c.p.a.» was missing, and «c.p.» read the head of it: «art. 29 c.p.a.» was the codice penale.
  'c.p.a.': 'codice del processo amministrativo',
  'c.p.a': 'codice del processo amministrativo',
  'cpa': 'codice del processo amministrativo',
  'cod. proc. amm.': 'codice del processo amministrativo',
  'codice del processo amministrativo': 'codice del processo amministrativo',
  'cpt': 'codice del processo tributario',
  'cod. proc. trib.': 'codice del processo tributario',
  'codice del processo tributario': 'codice del processo tributario',
  'cam': 'codice antimafia',
  'cod. antimafia': 'codice antimafia',
  'codice antimafia': 'codice antimafia',
  'camb': 'norme in materia ambientale',
  'norme amb.': 'norme in materia ambientale',
  'codice ambiente': 'norme in materia ambientale',
  'norme in materia ambientale': 'norme in materia ambientale',
  'cpo': 'codice delle pari opportunità',
  'cod. pari opp.': 'codice delle pari opportunità',
  'codice delle pari opportunità': 'codice delle pari opportunità',
  'com': "codice dell'ordinamento militare",
  'cod. ord. mil.': "codice dell'ordinamento militare",
  "codice dell'ordinamento militare": "codice dell'ordinamento militare",
  'ctu': 'codice del turismo',
  'cod. turismo': 'codice del turismo',
  'codice del turismo': 'codice del turismo',
  'c.g.c.': 'codice di giustizia contabile',
  'c.g.c': 'codice di giustizia contabile',
  'cgco': 'codice di giustizia contabile',
  'cod. giust. cont.': 'codice di giustizia contabile',
  'codice di giustizia contabile': 'codice di giustizia contabile',
  'cts': 'codice del Terzo settore',
  'cod. ter. sett.': 'codice del Terzo settore',
  'codice del terzo settore': 'codice del Terzo settore',
  'cdpc': 'codice della protezione civile',
  'cod. prot. civ.': 'codice della protezione civile',
  'codice della protezione civile': 'codice della protezione civile',
  'cci': "codice della crisi d'impresa e dell'insolvenza",
  'ccii': "codice della crisi d'impresa e dell'insolvenza",
  'c.c.i.': "codice della crisi d'impresa e dell'insolvenza",
  'c.c.i.i.': "codice della crisi d'impresa e dell'insolvenza",
  'codice della crisi': "codice della crisi d'impresa e dell'insolvenza",
  'cod. crisi imp.': "codice della crisi d'impresa e dell'insolvenza",
  "codice della crisi d'impresa e dell'insolvenza": "codice della crisi d'impresa e dell'insolvenza",
  'cnd': 'codice della nautica da diporto',
  'cod. naut. diport.': 'codice della nautica da diporto',
  'codice della nautica da diporto': 'codice della nautica da diporto',
  'cpet': 'codice postale e delle telecomunicazioni',
  'cod. post.': 'codice postale e delle telecomunicazioni',
  'cod. post. telecom.': 'codice postale e delle telecomunicazioni',
  'codice postale e delle telecomunicazioni': 'codice postale e delle telecomunicazioni',

  // === DISPOSIZIONI ATTUAZIONE ===
  'disp. att. c.c.': 'disposizioni per l\'attuazione del Codice civile e disposizioni transitorie',
  'disp. att. c.p.c.': 'disposizioni per l\'attuazione del Codice di procedura civile e disposizioni transitorie',

  // === UNIONE EUROPEA ===
  'tue': 'TUE',
  'tfue': 'TFUE',
  'cdfue': 'CDFUE',
  'reg ue': 'Regolamento UE',
  'reg. ue': 'Regolamento UE',
  'regue': 'Regolamento UE',
  'regolamento ue': 'Regolamento UE',
  'dir ue': 'Direttiva UE',
  'dir. ue': 'Direttiva UE',
  'dirue': 'Direttiva UE',
  'direttiva ue': 'Direttiva UE',
};

// Ordinati per lunghezza decrescente per matching greedy
const SORTED_ABBREVIATIONS = Object.keys(ABBREVIATION_MAP).sort((a, b) => b.length - a.length);

// Le sigle degli allegati (ANNEX_SIGLE, G-369) con il codice della tabella dei codici a cui
// l'allegato appartiene: la riga di quell'allegato, o quella dello stesso decreto (il c.p.a.
// per il suo allegato 3). La più lunga per prima; ogni punto può mancare o avere uno spazio dopo
// di sé («disp att cpa» non è il c.p.a.), e la sigla non si legge mai dentro una parola.
const ANNEX_ABBREVIATIONS = Object.entries(ANNEX_SIGLE)
  .filter(([, sigla]) => sigla.includes('.'))
  .sort((a, b) => b[1].length - a[1].length)
  .flatMap(([identity, sigla]) => {
    const cut = identity.lastIndexOf(':');
    const decree = identity.slice(0, cut);
    const annex = identity.slice(cut + 1);
    const rows = Object.entries(CODES_TABLE);
    const row = rows.find(([, urn]) => urn === identity)
      ?? rows.find(([, urn]) => /;\d+:\w+$/.test(urn) && urn.slice(0, urn.lastIndexOf(':')) === decree);
    if (!row) return [];
    const source = sigla.replace(/\.$/, '').split('.').map((part) => part.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*')).join('\\.?\\s*');
    return [{ pattern: new RegExp(`(?<![\\w.])${source}\\.?(?![\\w])`, 'i'), actType: row[0], annex }];
  });

// Atti che senza numero e anno non si aprono: nominati per esteso senza
// numero ("della legge") non sono un bersaglio, e li leggono i pattern
// numerati. La lista è una sola, quella della convenzione
// (sources/numberedActTypes.ts).
/**
 * The spellings of numbered act types the palette accepts ("legge cost.", "l. costituzionale",
 * "decreto-legge"), each with the type it resolves to: the find window's citation search
 * (citationSearch.ts) adds them to the forms of the act-type table (sources/actTypes.ts).
 */
export const NUMBERED_ACT_SPELLINGS: ReadonlyArray<readonly [string, string]> = Object.entries(ABBREVIATION_MAP)
  .filter(([, actType]) => isNumberedActType(actType));

/**
 * Atti che un testo può nominare per esteso ("del codice civile", "della
 * Costituzione", "del codice del consumo"), con il tipo a cui la palette li
 * risolve: le voci della mappa senza punti, multi-parola o di almeno otto
 * lettere ("preleggi" ha esattamente otto: la soglia tiene fuori "cost",
 * "prel", "tfue", "cdfue", "regue", non lei), esclusi gli atti numerati.
 * Dal più lungo al più corto, per il
 * matching greedy. Le usa il rilevatore in-testo (citationMatcher.ts), che
 * fino a qui conosceva solo le abbreviazioni e su "art. 5 del codice civile"
 * non metteva alcun link, o lo metteva sulla norma in lettura.
 */
export const FULL_ACT_NAMES: ReadonlyArray<readonly [string, string]> = Object.entries(ABBREVIATION_MAP)
  .filter(([name, actType]) =>
    !name.includes('.') && (name.includes(' ') || name.length >= 8) && !isNumberedActType(actType))
  .sort((a, b) => b[0].length - a[0].length);

/**
 * The names of the acts the client parser reads with no number («c.c.», «codice del consumo», «cost.»): the
 * vocabulary «Analizza documento» falls back on when the server's catalog does not answer (design
 * 2026-10-29-document-analysis §4.7). The numbered types are left out: «legge» names an act only with its number.
 */
export const CLIENT_ACT_NAMES: readonly string[] = Object.entries(ABBREVIATION_MAP)
  .filter(([name, actType]) => name.length >= 2 && !isNumberedActType(actType))
  .map(([name]) => name);

/**
 * Un articolo: numero, eventuale suffisso (bis, ter, ... terdecies) o
 * intervallo ("1-10"). La tabella dei suffissi sta in articleSuffixes.ts, ed è
 * la sola copia; il \b che la chiude impedisce che "bis" agganci la testa di
 * una parola qualsiasi ("art. 5 bisogna").
 */
const ARTICLE_SUFFIX_SOURCE = `(?:${ARTICLE_SUFFIX_ALTERNATION})\\b`;
const ARTICLE_ITEM = `${ARTICLE_NUMBER_SOURCE}(?:\\s*-\\s*${ARTICLE_NUMBER_SOURCE})?`;

/**
 * Un elenco di articoli separati da "," o "e": "artt. 1, 2 e 3". L'API
 * accetta "1,2,3" e "1-10", non "5 e 6".
 */
const ARTICLE_SEPARATOR = /\s*(?:,|\be\b)\s*/i;
const ARTICLE_PATTERN = new RegExp(
  `\\b(?:artt?\\.?|articol[oi])\\s*(${ARTICLE_ITEM}(?:${ARTICLE_SEPARATOR.source}${ARTICLE_ITEM})*)`,
  'i'
);

/**
 * Ciò che qualifica l'articolo e non è l'articolo né l'atto: «comma 1-bis», «1° comma», «II co.», «commi 1 e 2», «cpv.»,
 * «ultimo comma», «secondo periodo», «e ss.», «n. 2». Tolto una volta sola, prima di cercare articolo e atto: lasciato lì,
 * «art. 2043, 1° comma» era l'elenco degli artt. 2043 e 1, «cc 2043 comma 1 bis» il 2043-bis, «c.p.c. 360 n. 5» l'art. 5,
 * «art. 7 n. 2 l. 7 agosto 1990, n. 241» la legge n. 2. Lavora sul testo di `normalizeInput` (minuscolo, spazi singoli).
 */
const CLAUSE_WORD =
  '(?:(?:prim|second|terz|quart|quint|sest|settim|ottav|non|decim|undicesim|dodicesim|ultim|penultim|unic)[oa]\\b|(?:pen)?ult\\b\\.?|[ivx]{1,4}\\b)';
const clauseNumber = (digits: string) => `\\d{1,${digits}}(?:\\s?-?\\s?${ARTICLE_SUFFIX_SOURCE}(?:\\.\\d{1,2})?)?(?![\\d/])`;
const clauseMore = (digits: string) => `(?:\\s?(?:,|-|\\be\\b|\\bo\\b)\\s?${clauseNumber(digits)})*`;
const AFTER_ART = '(?<!\\bart(?:t?\\.?|icol[oi])\\s?)'; // «art. unico comma 2», «art. 3 comma primo»: la parola è l'articolo
/** «1 comma» (il «1° comma» normalizzato) è «comma 1»; non «art. 3 comma primo», né «61 comma 2». */
const COUNTED_COMMA = new RegExp(
  `${AFTER_ART}(?<![\\w.,/-])(\\d{1,3}) (?:comma|co)\\b\\.?(?!\\.|\\s?\\d|\\s${CLAUSE_WORD})`, 'g');
const CLAUSE = new RegExp(
  '(?<![\\w.])(?:' + [
    `(?:comm[ai]\\b|co\\.|co\\b)\\s?(?:${clauseNumber('5')}${clauseMore('5')}|${CLAUSE_WORD})`,
    `${AFTER_ART}${CLAUSE_WORD}(?:\\s?(?:,|\\be\\b)\\s?${CLAUSE_WORD})*\\s(?:comm[ai]\\b|co\\.|capovers[oi]\\b|cpv\\b\\.?|period[oi]\\b)`,
    '(?:cpv\\b\\.?|capoverso\\b)',
    'e (?:ss|segg?|seguenti|succ|successivi)\\b\\.?',
    // «c.» altrove è un codice: solo subito dopo un numero
    `(?<=(?:\\d|${ARTICLE_SUFFIX_ALTERNATION})[\\s,]*)c\\.\\s?${clauseNumber('5')}${clauseMore('5')}`,
  ].join('|') + ')', 'g');
// «n. 2», «nn. 3 e 5»: il punto di un elenco. Il numero di un atto ha l'anno con sé («n. 231/2001», «n. 309 del 1990»),
// o segue il tipo o la data («l. 7 agosto 1990, n. 241»).
const POINT = `(?:nn?\\b\\.?|num\\.|numer[oi]\\b)\\s?${clauseNumber('2')}(?:\\.\\d{1,2}(?!\\d))?${clauseMore('3')}(?!\\s?/|\\sdel(?:l['’]?)?\\s?\\d)`;
const TAKEN = '¤'; // dove stava una clausola: un «n.» che la segue è ancora dell'articolo
const POINT_AFTER = new RegExp(`(${TAKEN}|\\b(?:artt?\\.?|articol[oi])\\s?${ARTICLE_ITEM}(?:${ARTICLE_SEPARATOR.source}${ARTICLE_ITEM})*)(\\s?,?\\s?)${POINT}`, 'g');
// Solo in testa: più avanti «n. 81, art. 5» è il numero dell'atto («d.lgs. 9 aprile 2008, n. 81, art. 5»).
const POINT_BEFORE = new RegExp(`^[\\s,${TAKEN}]*${POINT}(?=[\\s,${TAKEN}]*(?:dell['’]\\s?|ex )?art)`);
// Accanto a un codice, che numero proprio non ha: «61 n. 2 c.p.», «c.p.c. 360 n. 5».
const POINT_OF_A_CODE = new RegExp(`(?<=(?:\\d|${ARTICLE_SUFFIX_ALTERNATION})[\\s.,]*\\s)(?:${POINT}|c\\.\\s?${clauseNumber('3')}${clauseMore('3')})`, 'g');

const LEFT_COMMA = new RegExp(`(?<![\\w.])c\\.\\s?${clauseNumber('3')}${clauseMore('3')}`, 'g');
const LEFT_OF_A_CODE = new RegExp(`(?<![\\w.])(?:${POINT}|c\\.\\s?${clauseNumber('3')}${clauseMore('3')})`, 'g');

function withoutArticleClauses(normalized: string): string {
  return normalized
    .replace(COUNTED_COMMA, 'comma $1')
    .replace(CLAUSE, ` ${TAKEN} `)
    .replace(/\s+/g, ' ')
    .replace(POINT_AFTER, `$1 ${TAKEN} `)
    .replace(POINT_BEFORE, ' ')
    // con la virgola che le precedeva, o l'elenco degli articoli andrebbe avanti
    .replace(new RegExp(`(?:\\s?,)?\\s?${TAKEN}(?:\\s?,(?=\\s?\\d+\\s?/))?`, 'g'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// «par. 1», «paragrafo 2», «§ 1», «lett. f)», «par. 1 lett. f)»: the paragraph and the letter of an article of the Union's
// acts («art. 6 GDPR par. 1 lett. f)»). They qualify the article and name no act: left in, the 1 read as the act's
// number («art. 6 n. 1», the GDPR lost). The search opens the article, so they are dropped, as the clause of a comma is
// (`COMMA_CLAUSE_PATTERN`) — the words to ask the server about are cleaned the same way (`readNormQuery`).
// No leading `\s*`, and no two adjacent `\s*`: a long run of spaces would be scanned from each of its positions, a quadratic time.
// The letter as the matcher reads it («f)», «aa)», «b-bis)»); «lett» is a word of its own, never the head of «letto».
const PART_LETTER = '(?:lett\\.\\s*|(?:lett|lettera)\\s+)[a-z]{1,2}(?:-[a-z]+)?(?:\\)|(?![a-z0-9.-]))';
const PART_CLAUSE = new RegExp(
  `(?<=^|[\\s,])(?:(?:par\\.?|paragrafo|§)\\s*\\d+(?:-?[a-z]+)?(?:(?:\\s*,)?\\s*${PART_LETTER})?|${PART_LETTER})(?:\\s*,(?!\\s*\\d))?`,
  'gi',
);

/** The text of a citation without the paragraph and the letter it names (`PART_CLAUSE`). */
export function withoutPartClauses(input: string): string {
  const cleaned = input.replace(PART_CLAUSE, ' ');
  if (cleaned === input) return input.trim();
  // «art. 6, par. 1, lett. f), GDPR»: the comma that led to the clause goes with it (as `normalizeInput` drops a comma before no digit).
  return cleaned.replace(/,(?!\s*\d)/g, '').replace(/\s+/g, ' ').trim();
}

// Il comma che la citazione nomina: «comma 773», «co. 4-bis», «1° comma», o «c. 773» subito dopo l'articolo («c.» altrove è
// un codice). Serve a un articolo che Normattiva divide in parti: l'API apre la parte che lo contiene (G-387). Le stesse
// forme di `nl_parser` nell'API; più commi («commi 3 e 4») non ne nominano uno.
const COMMA_NUMBER = `(\\d{1,5}(?:\\s*-?\\s*${ARTICLE_SUFFIX_SOURCE}(?:\\.\\d{1,2})?)?)(?!\\d)`;
const NAMED_COMMA = new RegExp(`\\b(?:comma|co\\.)\\s*${COMMA_NUMBER}`, 'i');
const SHORT_COMMA = new RegExp(`\\bart(?:icolo|\\.)?\\s*${ARTICLE_ITEM}\\s*,?\\s*c\\.\\s*${COMMA_NUMBER}`, 'i');
const ORDINAL_COMMA = /(?<![°º] ?(?:e|,|-) ?)\b(\d{1,3})\s*[°º]\s*comma\b/i;

export function extractComma(input: string): string | undefined {
  // Gli spazi ridotti a uno: una fila di spazi incollata costerebbe un tempo quadratico ai pattern.
  const text = input.replace(/\s+/g, ' ');
  const named = NAMED_COMMA.exec(text) ?? SHORT_COMMA.exec(text) ?? ORDINAL_COMMA.exec(text);
  return named ? toApiArticleNumber(named[1].toLowerCase()) : undefined;
}

/**
 * Date complete, da riconoscere PRIMA della coppia numero/anno: in
 * "legge 7/8/1990 n. 241" la coppia leggerebbe "8/1990" come atto n. 8.
 * La conversione la fa parseItalianDate, che questi pattern si limitano a
 * delimitare.
 */
const FULL_DATE_PATTERNS = [
  /\b\d{1,2}\s*[/-]\s*\d{1,2}\s*[/-]\s*\d{4}\b/,
  /\b\d{1,2}\s+[a-z]+\s+\d{4}\b/i,
  /\b\d{4}-\d{2}-\d{2}\b/,
];

/**
 * Pattern per numeri di articolo standalone (senza "art"); supporta range.
 */
const STANDALONE_NUMBER_PATTERN = new RegExp(`^${ARTICLE_ITEM}$`, 'i');
/**
 * Pattern per numero/anno (es. "241/1990", "679/2016"). L'anno ha due o
 * quattro cifre ("241/456" non è un atto del 456) e nessuna delle due metà
 * può far parte di una terna giorno/mese/anno ("31/13/1990" è una data
 * sbagliata, non l'atto 31 del 2013).
 */
const NUMBER_YEAR_PATTERN = /(?<![\d/])\b(\d+)\s*[/\\]\s*(\d{4}|\d{2})\b(?!\s*[/\\]\s*\d)/;

/**
 * Pattern per anno isolato (es. "1990", "2016")
 */
const YEAR_PATTERN = /\b(19\d{2}|20\d{2})\b/;

/**
 * Pattern per numero atto isolato (es. "n. 241", "n 679")
 */
const ACT_NUMBER_PATTERN = /\bn\.?\s*(\d+)\b/i;

/**
 * Citazione di un atto UE, in tutte le grafie correnti: "regolamento (ue)
 * 2016/679", "reg. ue 679/2016", "regolamento (ce) n. 1/2003", "direttiva
 * 2002/58/ce". Il marcatore è facoltativo: chi digita "regolamento 2016/679"
 * nella palette non può intendere altro. Gruppi: testa, prima metà, seconda
 * metà, marcatore finale.
 */
const EU_CITATION_PATTERN = new RegExp(
  `\\b${buildEuHeadSource()}${EU_PAIR_SOURCE}\\b`,
  'i'
);

/**
 * L'allegato, come lo scrive la convenzione ("(Allegato A)", "(All. A)"): una
 * lettera, un numero romano o un numero. Si legge dall'input originale perché
 * l'URN ne conserva le maiuscole ("…;81:A"); una lettera si scrive maiuscola.
 */
const ANNEX_PATTERN = /(\(\s*)?\b(?:allegato|all\.)\s*([a-z]|[ivxlc]{1,7}|\d+)\b\s*\)?/i;
// Una parola dopo una lettera minuscola senza parentesi: in "allegato a d.lgs.
// 81/2008" la "a" è una preposizione, non l'allegato A.
const WORD_AHEAD = /^\s*\p{L}/u;

function extractAnnex(input: string): { annex: string | undefined; remaining: string } {
  const match = ANNEX_PATTERN.exec(input);
  if (!match) return { annex: undefined, remaining: input };
  const [whole, parenthesis, value] = match;
  const end = match.index + whole.length;
  if (!parenthesis && value.length === 1 && value === value.toLowerCase() && /\D/.test(value)
      && WORD_AHEAD.test(input.slice(end))) {
    return { annex: undefined, remaining: input };
  }
  return {
    annex: /^\d+$/.test(value) ? value : value.toUpperCase(),
    remaining: `${input.slice(0, match.index)} ${input.slice(end)}`,
  };
}

/**
 * Normalizza l'input rimuovendo punteggiatura extra e spazi multipli
 */
const COMMA_BEFORE_SUFFIX = new RegExp(`(\\d)\\s*,\\s*(?:${ARTICLE_SUFFIX_ALTERNATION})\\b`, 'gi');

// «648-ter 1 c.p.», «648 ter1 cp»: il punto lasciato fuori, solo davanti alla sigla di un codice (come nell'API).
const DOT_LEFT_OUT = new RegExp(
  `(\\d\\s?-?\\s?(?:${ARTICLE_SUFFIX_ALTERNATION}))\\s?(\\d{1,2})(?=\\s(?:c\\.?\\s?[cpnd]|cod)(?:[\\s.a-z]|$))`, 'g');

function normalizeInput(input: string): string {
  return input
    .toLowerCase()
    // «1° e 2° comma», «2° c.»: contati con il segno, sono commi (senza, la cifra andava all'elenco degli articoli).
    // L'articolo può avere il segno anche lui: «art. 1°, 2° comma» è l'art. 1.
    .replace(/(?<!\bart(?:t?\.?|icol[oi]) ?)(?<!\d)((?:\d{1,3} ?[°º] ?(?:e|,|-) ?)+)(\d{1,3}) ?[°º] ?(?:commi|comma|co\.|co\b|c\.(?![a-z]))/g,
      (_whole, before: string, last: string) => `commi ${before.match(/\d+/g)!.join(' e ')} e ${last} `)
    .replace(/(\d{1,3}) ?[°º] ?(?:c\.(?![a-z])|(?:capoverso|cpv|periodo)\b\.?)/g, '$1 comma ')
    // "1° settembre 1993": il primo del mese, come lo scrivono le citazioni.
    // Senza, il giorno cadeva e restava solo l'anno.
    .replace(/(\d)\s*[°º]\s*/g, '$1 ')
    // "(UE)" è la grafia ufficiale del marcatore, non rumore: senza questo
    // passaggio "regolamento (ue)" non combaciava con nessuna abbreviazione.
    .replace(/[()[\]]+/g, ' ')
    // Il trattino che non va a capo («615‑ter») e quello lungo incollato da un programma di videoscrittura («615 – ter»)
    // sono un trattino.
    .replace(/[\u2010\u2011\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    // La virgola resta solo davanti a una cifra, dove separa gli articoli di
    // un elenco ("artt. 1, 2 e 3"); altrove è punteggiatura ("d.lgs.
    // 196/2003, art. 7").
    // «art. 2, bis» non è l'art. 2-bis: la virgola separa le due parole, e il suffisso staccato cade (T203).
    .replace(COMMA_BEFORE_SUFFIX, '$1 ')
    .replace(/,(?!\s*\d)/g, ' ')
    .replace(/[;:]+/g, ' ')
    .replace(DOT_LEFT_OUT, '$1.$2')
    .trim();
}

/**
 * Risultato estrazione tipo atto (può includere info da alias)
 */
interface ActTypeExtraction {
  actType: string | undefined;
  /** The annex an annex's sigla names («disp. att. c.p.a.» is the c.p.a.'s decree at annex 3). */
  annex?: string;
  actNumber?: string;
  date?: string;
  remaining: string;
  fromAlias?: boolean;
  aliasId?: string;
}

/**
 * Estrae il tipo di atto dall'input, controllando prima gli alias utente
 */
function extractActType(normalized: string, customAliases: CustomAlias[] = []): ActTypeExtraction {
  // Prima controlla gli alias utente (hanno priorità)
  // Ordina per lunghezza trigger decrescente per match più specifico
  const sortedAliases = [...customAliases].sort((a, b) => b.trigger.length - a.trigger.length);

  for (const alias of sortedAliases) {
    // Il trigger passa dalla stessa normalizzazione dell'input, altrimenti
    // uno scritto con parentesi non combacerebbe mai; poi un trigger con "+"
    // o "*" non deve far saltare il parser a ogni tasto: si escapa tutto, e
    // solo il punto resta facoltativo.
    const triggerSource = normalizeInput(alias.trigger)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\\\./g, '\\.?');
    const regex = new RegExp(`\\b${triggerSource}\\b`, 'i');

    if (regex.test(normalized) && alias.searchParams) {
      const remaining = normalized.replace(regex, ' ').replace(/\s+/g, ' ').trim();

      // Reference alias: espande a act_type + numero + data
      return {
        actType: alias.searchParams.act_type,
        actNumber: alias.searchParams.act_number,
        date: alias.searchParams.date,
        remaining,
        fromAlias: true,
        aliasId: alias.id
      };
    }
  }

  // Poi gli atti UE, che portano con sé numero e anno nel loro ordine
  const eu = extractEuCitation(normalized);
  if (eu) return eu;

  // Poi le sigle di un allegato del decreto di un codice (G-369): il codice e l'allegato insieme,
  // prima delle abbreviazioni di sistema, che leggerebbero «c.p.a.» dentro «disp. att. c.p.a.»
  for (const { pattern, actType, annex } of ANNEX_ABBREVIATIONS) {
    if (pattern.test(normalized)) {
      return { actType, annex, remaining: normalized.replace(pattern, ' ').replace(/\s+/g, ' ').trim() };
    }
  }

  // Poi controlla le abbreviazioni di sistema
  for (const abbr of SORTED_ABBREVIATIONS) {
    // Mai la testa di una sigla più lunga: «art. 2 c.c.i.i.» era il codice civile, «art. 7 c.p.i.» il codice penale.
    // «L.n. 241/1990» non è una sigla più lunga: è la legge con il suo numero.
    const regex = new RegExp(`\\b${abbr.replace(/\./g, '\\.?')}\\b(?!\\.?(?!${isNumberedActType(ABBREVIATION_MAP[abbr]) ? 'n' : '[nc]'}\\.\\s?\\d)[a-z]\\.)`, 'i');
    const named = regex.exec(normalized);
    if (named) {
      const actType = ABBREVIATION_MAP[abbr];
      const remaining = normalized.replace(regex, ' ').replace(/\s+/g, ' ').trim();
      return { actType, remaining };
    }
  }

  return { actType: undefined, remaining: normalized };
}

/**
 * Riconosce una citazione UE e ne risolve numero e anno, che nella coppia
 * "2024/2847" stanno nell'ordine europeo (anno/numero) e non in quello
 * italiano: lasciata al pattern numero/anno, la stessa coppia diventava il
 * regolamento n. 2024 dell'anno 2847.
 */
function extractEuCitation(normalized: string): ActTypeExtraction | null {
  const match = normalized.match(EU_CITATION_PATTERN);
  if (!match) return null;

  const [, head, first, second, trailingMarker] = match;
  const kind = euKindOf(head);
  const pair = resolveEuPair(first, second, {
    kind, trailingMarker: Boolean(trailingMarker), oldMarker: isOldEuMarker(head),
  });
  if (!pair) return null;

  const { actNumber, year } = pair;
  const remaining = normalized.replace(match[0], ' ').replace(/\s+/g, ' ').trim();

  return { actType: EU_ACT_TYPES[kind], actNumber, date: year, remaining };
}

/**
 * An article number the way the API reads it: "480 ter", "480ter" and
 * "480 - ter" all become "480-ter" (parse_article_input rejects "480ter"),
 * "1 - 10" becomes "1-10". Every citation source must go through here, so
 * the matcher and the palette parser cannot drift apart again.
 */
export function toApiArticleNumber(raw: string): string {
  return canonicalArticleNumber(raw);
}

/**
 * Estrae il numero dell'articolo dall'input
 */
function extractArticle(input: string): { article: string | undefined; remaining: string; unread?: true } {
  const match = input.match(ARTICLE_PATTERN);
  if (match) {
    // Un numero letto solo in parte («648-ter.100») non è l'articolo delle sue prime cifre.
    if (NUMBER_GOES_ON.test(input.slice((match.index ?? 0) + match[0].length))) return { article: undefined, remaining: input, unread: true };
    // Nelle forme dell'API: "2 bis" → "2-bis", "1 - 10" → "1-10", "5 e 6" → "5,6".
    const article = match[1]
      .split(ARTICLE_SEPARATOR)
      .map(toApiArticleNumber)
      .join(',');
    const remaining = (input.slice(0, match.index) + ' ' + input.slice((match.index ?? 0) + match[0].length)).replace(/\s+/g, ' ').trim();
    return { article, remaining };
  }
  return { article: undefined, remaining: input };
}

/**
 * Estrae una data completa (g/m/aaaa, "7 agosto 1990", ISO) e la restituisce
 * in forma ISO; il resto dell'input resta per numero e anno.
 */
function isPlausibleIsoDate(iso: string): boolean {
  const match = iso.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function extractFullDate(input: string): { date: string | undefined; remaining: string } {
  for (const pattern of FULL_DATE_PATTERNS) {
    const everywhere = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    for (const match of input.matchAll(everywhere)) {
      const iso = parseItalianDate(match[0]);
      // Un mese sconosciuto ("7 pippo 1990") o impossibile ("31/13/1990")
      // non è una data: si va avanti, sullo stesso pattern prima.
      if (!isPlausibleIsoDate(iso)) continue;
      const start = match.index ?? 0;
      const remaining = `${input.slice(0, start)} ${input.slice(start + match[0].length)}`.replace(/\s+/g, ' ').trim();
      return { date: iso, remaining };
    }
  }
  return { date: undefined, remaining: input };
}

/**
 * Estrae numero atto e anno dall'input
 */
function extractNumberAndYear(input: string): { actNumber: string | undefined; date: string | undefined; remaining: string } {
  let actNumber: string | undefined;
  let date: string | undefined;
  let remaining = input;

  // Pattern numero/anno (es. "241/1990")
  const numYearMatch = input.match(NUMBER_YEAR_PATTERN);
  if (numYearMatch) {
    actNumber = numYearMatch[1];
    date = expandTwoDigitYear(numYearMatch[2]);
    remaining = remaining.replace(NUMBER_YEAR_PATTERN, ' ').replace(/\s+/g, ' ').trim();
    return { actNumber, date, remaining };
  }

  // Cerca anno isolato
  const yearMatch = remaining.match(YEAR_PATTERN);
  if (yearMatch) {
    date = yearMatch[1];
    remaining = remaining.replace(YEAR_PATTERN, ' ').replace(/\s+/g, ' ').trim();
  }

  // Cerca numero atto isolato
  const numMatch = remaining.match(ACT_NUMBER_PATTERN);
  if (numMatch) {
    actNumber = numMatch[1];
    remaining = remaining.replace(ACT_NUMBER_PATTERN, ' ').replace(/\s+/g, ' ').trim();
  }

  // Se non abbiamo trovato numero con "n.", cerca numero isolato
  if (!actNumber) {
    const isolatedNumMatch = remaining.match(/\b(\d{1,4})\b/);
    if (isolatedNumMatch && isolatedNumMatch[1].length <= 4) {
      // Evita di prendere l'anno come numero atto
      if (!date || isolatedNumMatch[1] !== date) {
        actNumber = isolatedNumMatch[1];
        remaining = remaining.replace(new RegExp(`\\b${isolatedNumMatch[1]}\\b`), ' ').replace(/\s+/g, ' ').trim();
      }
    }
  }

  return { actNumber, date, remaining };
}

/**
 * Tenta di estrarre articolo standalone (solo numero) quando il tipo atto è noto
 */
function extractStandaloneArticle(input: string, hasActType: boolean): string | undefined {
  if (!hasActType) return undefined;

  // Se l'input contiene solo numeri (eventualmente range o bis/ter), è probabilmente un articolo
  return STANDALONE_NUMBER_PATTERN.test(input) ? toApiArticleNumber(input) : undefined;
}

/**
 * Calcola il confidence score del parsing
 */
function calculateConfidence(parsed: ParsedCitation): number {
  let score = 0;

  if (parsed.act_type) score += 0.4;
  if (parsed.article) score += 0.3;
  if (parsed.act_number) score += 0.15;
  if (parsed.date) score += 0.15;

  return score;
}

/**
 * Parser principale: converte una citazione testuale in dati strutturati
 * @param input - La stringa da parsare (es. "art 5 gdpr", "art 2043 cc")
 * @param customAliases - Array opzionale di alias personalizzati utente
 */
export function parseLegalCitation(input: string, customAliases: CustomAlias[] = []): ParsedCitation | null {
  if (!input || input.trim().length < 2) {
    return null;
  }
  // A regional law shares the State's words: never read as a State law or a regulation of the Union (G-577).
  if (citesRegionalLaw(input)) return null;

  const { annex, remaining: withoutAnnex } = extractAnnex(withoutPartClauses(input));
  // I nomi che l'utente ha dato ai suoi atti («co», «nn», «legge n. 24») non sono mai una clausola: messi da parte e rimessi.
  const own: string[] = [];
  let words = normalizeInput(withoutAnnex);
  for (const alias of [...customAliases].sort((a, b) => b.trigger.length - a.trigger.length)) {
    const trigger = normalizeInput(alias.trigger).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (trigger) words = words.replace(new RegExp(`(?<![\\w.§])${trigger}(?![\\w§])`), (found) => `§${'x'.repeat(own.push(found))}§`);
  }
  const normalized = withoutArticleClauses(words).replace(/§(x+)§/g, (_mark, x: string) => own[x.length - 1]);

  // Step 1: Estrai tipo atto (controlla prima alias utente, poi sistema)
  const actTypeResult = extractActType(normalized, customAliases);
  const { actType, remaining: afterActType, fromAlias, aliasId } = actTypeResult;
  const shownAnnex = annex ?? actTypeResult.annex;

  // Step 2: Estrai articolo
  const read = extractArticle(afterActType);
  if (read.unread) return null;
  let { article, remaining: afterArticle } = read;

  // Step 3: Estrai numero e anno (ma se da alias reference, usa quelli dell'alias)
  let actNumber = actTypeResult.actNumber;
  let date = actTypeResult.date;

  // Tolto l'articolo, il punto che lo seguiva dopo la sigla («art. 2043 c.c. n. 2») non è il numero di un codice.
  // Non per la Costituzione: con un numero può essere una legge costituzionale, e si rifiuta (sotto).
  if (article && actType && !isNumberedActType(actType)) afterArticle = afterArticle.replace(actType === 'costituzione' ? LEFT_COMMA : LEFT_OF_A_CODE, ' ').replace(/\s+/g, ' ').trim();

  // Un atto senza numero né data propri (un codice, la Costituzione) e accanto solo un numero con il suo suffisso: è
  // l'articolo («615 ter c.p.», «615-ter c.p.», «cp 615 ter»), prima che la ricerca di numero e anno ne prenda le cifre
  // e lasci cadere il suffisso (T203: «2059 bis c.c.» era l'art. 2059).
  if (!article && actType && !actNumber && !date && !isNumberedActType(actType)) {
    // Il punto che la sigla lascia dietro di sé («c.p.» → «615 ter .») non conta.
    // «ex 2043 c.c.», «2043 del c.c.»: le parole che legano il numero all'atto non contano, come il punto di un elenco.
    afterArticle = afterArticle.replace(POINT_OF_A_CODE, ' ').replace(/(?<![\w.])(?:ex|del|della|dello|dei|delle|dell['’]?)(?![\w.])/g, ' ').replace(/\s+/g, ' ').trim();
    article = extractStandaloneArticle(afterArticle.replace(/^[\s.,]+|[\s.,]+$/g, ''), true);
    if (article) afterArticle = '';
  }

  // Se non abbiamo numero/data dall'alias, estrai dall'input: prima una
  // data completa, poi numero e anno da ciò che resta
  if (!actNumber && !date) {
    const fullDate = extractFullDate(afterArticle);
    const numYearResult = extractNumberAndYear(fullDate.remaining);
    actNumber = numYearResult.actNumber;
    date = fullDate.date ?? numYearResult.date;
    afterArticle = numYearResult.remaining;
  }

  // Step 4: Se non abbiamo trovato articolo ma abbiamo tipo atto, cerca articolo standalone
  if (!article && actType) {
    article = extractStandaloneArticle(afterArticle, true);
  }

  // An act with no number of its own (a code, the Constitution) followed by a bare number: the number can only be the
  // article («cc 2043», «2043 cc», «cp 575»), never a year or an act number (the owners' walkthrough, 12 December
  // 2026: «se io inverto cc e 2043 non lo piglia»). Only one number, and none an alias gave.
  if (actType && !article && !fromAlias && !isNumberedActType(actType) && Boolean(actNumber) !== Boolean(date)) {
    const lone = (actNumber ?? date ?? '').trim();
    if (/^\d{1,5}$/.test(lone)) {
      // «648-ter.1 e 648-ter c.p.», «601.1 e 602 c.p.»: the digits are the head of a longer number, not the article.
      // The same for an ordinal of no table («126-undequinvicies»).
      const at = new RegExp(`(?<!\\d)${lone}(?!\\d)`).exec(normalized);
      const after = at ? normalized.slice(at.index + lone.length) : '';
      const tail = at !== null && new RegExp(`(?:\\d|${ARTICLE_SUFFIX_ALTERNATION})[.-]$`).test(normalized.slice(0, at.index));
      const goesOn = tail || NUMBER_GOES_ON.test(after) || new RegExp(`^(?:\\.\\d|\\s?-?\\s?${ORDINAL_SOURCE})`, 'i').test(after);
      article = goesOn ? undefined : lone;
      actNumber = undefined;
      date = undefined;
    }
  }

  // Se non abbiamo estratto nulla di significativo, ritorna null
  if (!actType && !article) {
    return null;
  }

  // La Costituzione non ha numero né data: con l'uno o l'altra è un altro atto
  // che le tabelle non conoscono ("l cost 1/2012"), e si rifiuta invece di
  // indovinare.
  if (actType === 'costituzione' && (actNumber || date)) {
    return null;
  }

  // Un elenco o un intervallo di articoli non ha un comma solo.
  const single = article && !/,|-\d/.test(article);
  const split = article ? splitDottedParagraph(article, actType) : undefined;
  if (split) article = split.article;
  const comma = single ? extractComma(input) ?? split?.paragraph : undefined;

  const parsed: ParsedCitation = {
    act_type: actType,
    act_number: actNumber,
    date: date,
    article: article,
    ...(shownAnnex ? { annex: shownAnnex } : {}),
    ...(comma ? { comma } : {}),
    confidence: 0,
    fromAlias,
    aliasId,
  };

  // «codice dei contratti pubblici 50/2016», «… 2016»: il numero, o l'anno, dice quale dei codici che hanno avuto quel nome.
  const former = !fromAlias && !shownAnnex && actType ? formerCode(actType, actNumber, date) : null;
  if (former) Object.assign(parsed, former);

  parsed.confidence = calculateConfidence(parsed);

  return parsed;
}

/** Longer words are no citation, as for the server. */
const LONGEST_CITATION = 500;
// Le parole che legano articolo e atto, e non nominano niente.
const LINKING_WORDS = /(?<![\wà-ù])(?:artt?|articol[oi]|ex|v|vd|vedi|cfr|di|d|del|dell|della|dello|dei|degli|delle|dall?|dalla|dall|all?|alla|il|la|l|lo|le|i|gli|e|n|nn|num|numero|cit|ss|segg?|lett|lettera|co|comma)(?![\wà-ù])/g;
const DAY_IN_FULL = '\\d{1,2}(?:\\s[a-z]+\\s|\\s?[/.-]\\s?\\d{1,2}\\s?[/.-]\\s?)(?:\\d{4}|\\d{2})(?!\\d)';
// Each dot left out, or all of them followed by a space («c. p. c.»), never one alone: «61 c.p. c. 1» is no c.p.c.
const spelled = (abbr: string) => {
  const parts = abbr.replace(/\.$/, '').split(/\.(?! )/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\. /g, '\\.? ?'));
  const end = abbr.endsWith('.') ? '\\.?' : '';
  return parts.length > 1 ? `${parts.join('\\. ')}\\.|${parts.join('\\.?')}${end}` : `${parts[0]}${end}`;
};
const NUMBERED_ACT = new RegExp(
  `(?<![\\w.])(?:${SORTED_ABBREVIATIONS.filter((abbr) => isNumberedActType(ABBREVIATION_MAP[abbr]) && !/\bue$/.test(abbr)).map(spelled).join('|')})(?![a-zà-ù])\\.?\\s?(?:del(?:l['’])?\\s)?` +
  `(?:(?:${DAY_IN_FULL}|\\d{4}),?\\s?(?:n|num|numero)\\.?[°º]?\\s?\\d{1,5}|(?:(?:n|num|numero)\\.?[°º]?\\s?)?\\d{1,5}(?:\\s?/\\s?\\d{2,4}|,?\\s(?:del(?:l['’])?\\s)?(?:${DAY_IN_FULL}|\\d{4}))?)(?!\\d)`, 'g');
// «24/2017 legge»: the number before the kind.
const NUMBER_THEN_KIND = /(?<![\w/])\d{1,5} ?\/ ?\d{4} (?:legge|l\.|d\.?lgs\.?|d\.?p\.?r\.?|d\.?l\.?|r\.?d\.?)(?![\w.]| ?(?:n\.? ?)?\d)/g;
const NAMED_ACT = new RegExp(
  `(?<![\\w.])(?:${[...new Set([...SORTED_ABBREVIATIONS.filter((abbr) => !isNumberedActType(ABBREVIATION_MAP[abbr])), ...Object.keys(CODES_TABLE).map((name) => name.toLowerCase())])]
    .sort((a, b) => b.length - a.length).map(spelled).join('|')})(?![\\wà-ù])`, 'g');
const EU_ACTS = new RegExp(EU_CITATION_PATTERN.source, EU_CITATION_PATTERN.flags.includes('g') ? EU_CITATION_PATTERN.flags : `${EU_CITATION_PATTERN.flags}g`);
const ARTICLES = new RegExp(ARTICLE_PATTERN.source, 'gi');
const POINT_ITEM = `\\d{1,2}(?: ?-? ?${ARTICLE_SUFFIX_SOURCE}|\\.\\d{1,2})?`;
const POINT_LEFT = new RegExp(`(?<!\\w)(?:nn?|num|numer[oi]|co?)(?![a-z])\\.? ?${POINT_ITEM}(?: ?(?:,|-|e) ?${POINT_ITEM})*(?![\\d/]| ?\\/| del )`, 'g');

/**
 * How many citations the words hold, and no more: which they are, and what may open alone beside another act, is the
 * server's to say (`query_readings.py`), so the two never disagree.
 * - `one`: an article and an act, and no word this parser does not know;
 * - `several`: two articles or two acts;
 * - `unsure`: words left over, which may name an act the browser has not got («art. 5 TUEL (l. 56/2014)»).
 */
export function citationsTyped(input: string, customAliases: CustomAlias[] = []): 'one' | 'several' | 'unsure' {
  if (input.length > LONGEST_CITATION) return 'several';
  let acts = 0;
  let words = normalizeInput(extractAnnex(withoutPartClauses(input)).remaining);
  const count = (pattern: RegExp) => { words = words.replace(pattern, () => { acts += 1; return ' ¦ '; }); };
  for (const alias of [...customAliases].sort((a, b) => b.trigger.length - a.trigger.length)) {
    const trigger = normalizeInput(alias.trigger).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (trigger) count(new RegExp(`(?<![\\w.¦])${trigger}(?![\\w¦])`, 'g'));
  }
  const typed = words;
  words = withoutArticleClauses(words);
  count(EU_ACTS);
  count(/\b(?:regolamento|reg\.?|direttiva|dir\.?) ?(?:ue|cee|ce) \d{4} n\.? ?\d{1,4}(?![\d/])/g);
  for (const { pattern } of ANNEX_ABBREVIATIONS) count(new RegExp(pattern.source, 'gi'));
  // A version typed with the name («codice appalti 2016») goes with it.
  words = words.replace(/(codice (?:degli |dei )?(?:appalti|contratti(?: pubblici)?))(?: del)? (?:n\.? ?)?(?:(?:50|163|36) ?\/ ?)?20(?:06|16|23)\b/g, '$1');
  count(NUMBER_THEN_KIND);
  count(NUMBERED_ACT);
  count(NAMED_ACT);
  let articles = 0;
  words = words.replace(ARTICLES, () => { articles += 1; return ' '; });
  if (articles === 0) words = words.replace(new RegExp(`(?<![\\w/.])${ARTICLE_ITEM}(?:${ARTICLE_SEPARATOR.source}${ARTICLE_ITEM})*(?![\\w/])`, 'i'), ' ');
  if (acts > 1 || articles > 1) return 'several';
  // «artt. 61 n. 2 e 575 c.p.»: the second article, which the clause's own list took with it.
  if (/\b(?:artt|articoli)\b/.test(typed) && /\b(?:n|co|c|comma)\b\.? ?\d{1,3}(?:[ -]?[a-z]{3,})? ?(?:,|\be\b) ?\d{2,}/.test(typed)) return 'unsure';
  if (/\bart(?:t\.?|icoli)\s[^;]{0,60}\b(?:n|co|c|comma)\b\.?\s?\d{1,4}[^,;]{0,20},\s?e\s\d/i.test(input)) return 'unsure';
  // «art. 2043 c.c. n. 2»: a point of the article.
  words = words.replace(POINT_LEFT, ' ');
  return /[\p{L}\d]/u.test(words.replace(LINKING_WORDS, ' ')) ? 'unsure' : 'one';
}

/**
 * The reading can be searched: it names an act (`identifiesAct`, the convention's numbered types: a code needs
 * nothing more, a numbered type its number and date) and an article.
 */
export function isSearchReady(parsed: ParsedCitation | null): boolean {
  return Boolean(parsed?.article) && identifiesAct(parsed);
}

/** The palette's preview of what it read: the short label of the source convention. */
export function formatParsedCitation(parsed: ParsedCitation): string {
  return labelFromParams(parsed);
}

/**
 * Converte il parsing in SearchParams
 */
export function toSearchParams(parsed: ParsedCitation): {
  act_type: string;
  act_number: string;
  date: string;
  article: string;
  annex?: string;
} {
  return {
    act_type: parsed.act_type || '',
    act_number: parsed.act_number || '',
    date: parsed.date || '',
    article: parsed.article || '',
    ...(parsed.annex ? { annex: parsed.annex } : {}),
  };
}

/**
 * Riferimento ad articolo estratto da un testo (es. nota a piè di pagina)
 */
export interface ArticleRef {
  numero: string;
  tipoAtto: string;
  confidence: number;
}

/**
 * Pattern per estrarre riferimenti ad articoli dal testo.
 * Supporta formati come:
 * - "art. 2043"
 * - "articolo 123"
 * - "artt. 1-5"
 * - "art. 2043 c.c."
 * - "art. 123-bis"
 */
const ARTICLE_REF_PATTERN = new RegExp(
  `\\b(?:art(?:icol[oi])?t?\\.?\\s*)(${ARTICLE_ITEM})` +
  `\\s*(?:e\\s+(?:ss\\.?|seg(?:uenti)?\\.?)|(?:c\\.?\\s*c\\.?|c\\.?\\s*p\\.?|c\\.?\\s*p\\.?\\s*c\\.?|c\\.?\\s*p\\.?\\s*p\\.?|cost\\.?|costituzione))?`,
  'gi'
);

/**
 * Pattern per rilevare il tipo di atto dopo il numero articolo
 */
const ACT_TYPE_SUFFIX_MAP: Record<string, string> = {
  'c.c.': 'codice civile',
  'c.c': 'codice civile',
  'cc': 'codice civile',
  'c.p.': 'codice penale',
  'c.p': 'codice penale',
  'cp': 'codice penale',
  'c.p.c.': 'codice di procedura civile',
  'c.p.c': 'codice di procedura civile',
  'cpc': 'codice di procedura civile',
  'c.p.p.': 'codice di procedura penale',
  'c.p.p': 'codice di procedura penale',
  'cpp': 'codice di procedura penale',
  'cost.': 'costituzione',
  'cost': 'costituzione',
  'costituzione': 'costituzione',
};

/**
 * Estrae riferimenti ad articoli da un testo (es. nota a piè di pagina).
 * Utilizzato per creare link cliccabili verso altri articoli citati.
 *
 * @param text - Il testo da analizzare
 * @param defaultActType - Tipo di atto di default se non specificato (es. "codice civile")
 * @returns Array di riferimenti trovati con numero articolo e tipo atto
 */
export function extractArticleRefs(text: string, defaultActType = 'codice civile'): ArticleRef[] {
  if (!text || typeof text !== 'string') return [];

  const refs: ArticleRef[] = [];
  const seenArticles = new Set<string>();

  let match;
  while ((match = ARTICLE_REF_PATTERN.exec(text)) !== null) {
    const fullMatch = match[0].toLowerCase();
    const articleNum = toApiArticleNumber(match[1]);

    // Evita duplicati
    if (seenArticles.has(articleNum)) continue;
    seenArticles.add(articleNum);

    // Determina il tipo di atto
    let tipoAtto = defaultActType;
    let confidence = 0.5;

    // Cerca suffisso tipo atto nel match
    for (const [suffix, actType] of Object.entries(ACT_TYPE_SUFFIX_MAP)) {
      if (fullMatch.includes(suffix)) {
        tipoAtto = actType;
        confidence = 0.9;
        break;
      }
    }

    refs.push({
      numero: articleNum,
      tipoAtto,
      confidence,
    });
  }

  return refs;
}
