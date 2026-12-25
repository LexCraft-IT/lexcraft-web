/**
 * Ordinal suffixes of Italian article numbering — the one copy.
 *
 * Numbering does not stop at "decies". The catalogue of reati presupposto of
 * d.lgs. 231/2001 runs 25-bis … 25-sexiesdecies and beyond, and
 * `tests/test_article_existence.py` records the spellings captured live from
 * Normattiva's article tree: "281 undecies" (c.p.c.), "669 terdecies" (c.p.c.),
 * "452 quaterdecies" (c.p.), "518 duodevicies" (c.p.), "2409 octiesdecies" and
 * "2409 noviesdecies" (c.c.), "25 undecies", "25 quinquiesdecies",
 * "25 septiesdecies", "25 undevicies" (d.lgs. 231/2001).
 *
 * Nine regexes across the frontend and the Python API each carried their own
 * copy of the alternation, and all nine stopped at "decies": "art.
 * 25-terdecies" was read as art. 25-ter — an article that exists, so the
 * truncation produced a plausible link to the wrong text rather than an error.
 * Mirrors `services/visualex/visualex_api/tools/article_suffixes.py`, as does
 * `apps/server/src/utils/articleSuffixes.ts`; change all three together (the
 * server's `tests/unit/articleSuffixes.test.ts` fails when its mirror drifts, and
 * `utils/__tests__/articleSuffixes.pins.test.ts` when this one does).
 *
 * Two spellings circulate for 15, 16, 18 and 19 ("quinquiesdecies" /
 * "quindecies", "sexiesdecies" / "sexdecies", "octiesdecies" / "duodevicies",
 * "noviesdecies" / "undevicies"); both are listed because Normattiva returns
 * both. The table covers 2 to 50 («quinquagies»), 21 to 50 in their one-word
 * forms («vicessemel»); a suffix past that needs a new entry in the core's table first.
 */
export const ARTICLE_ORDINAL_SUFFIXES = [
  // 2-10
  'bis', 'ter', 'quater', 'quinquies', 'sexies', 'septies', 'octies', 'novies', 'decies',
  // 11-20
  'undecies', 'duodecies', 'terdecies', 'quaterdecies', 'quinquiesdecies',
  'sexiesdecies', 'septiesdecies', 'octiesdecies', 'noviesdecies', 'vicies',
  // variant spellings of 9, 15, 16, 18, 19, 20 (nonies: art. 21-nonies l. 241/1990,
  // art. 25-nonies d.lgs. 231/2001, as Normattiva prints them)
  'nonies', 'quindecies', 'sexdecies', 'duodevicies', 'undevicies', 'vices',
  // second word of the compound forms ("vicies semel", 21)
  'semel',
  // 21-50, written in one word as estrai_numero_da_estensione (the core's text_op) reads them (T203)
  'vicessemel', 'vicesbis', 'vicester', 'vicesquater', 'vicesquinquies', 'vicessexies',
  'vicessepties', 'duodetricies', 'undetricies', 'tricies',
  'triciessemel', 'triciesbis', 'triciester', 'triciesquater', 'triciesquinquies',
  'triciessexies', 'triciessepties', 'duodequadragies', 'undequadragies', 'quadragies',
  'quadragiessemel', 'quadragiesbis', 'quadragiester', 'quadragiesquater',
  'quadragiesquinquies', 'quadragiessexies', 'quadragiessepties', 'duodequinquagies',
  'undequinquagies', 'quinquagies',
] as const;

/**
 * The alternation, **longest first**. In a regex alternation the first branch
 * that matches wins, so "ter" listed before "terdecies" claims the head of the
 * longer word and leaves "decies" stranded. Sorting here means an entry added
 * above can be written in any position without reintroducing that bug.
 *
 * Every pattern that embeds this must close the group with `\b`, or a suffix
 * still matches the head of an ordinary word ("art. 5 bisogna" → art. 5-bis).
 */
export const ARTICLE_SUFFIX_ALTERNATION = [...ARTICLE_ORDINAL_SUFFIXES]
  .sort((a, b) => b.length - a.length)
  .join('|');

/**
 * One article's number as a citation writes it, THE one pattern: every reader of articles embeds it, with the `i` flag
 * (or on lowercase text) and no group of its own. The mirror of the core's `ARTICLE_NUMBER_SOURCE`
 * (`services/visualex/visualex_api/tools/article_suffixes.py`).
 *
 * It reads the dotted numbers whole: 648-ter.1 and 601.1 c.p., 473-bis.12 c.p.c., 25-octies.1 d.lgs. 231/2001, 190.1-bis and
 * 60-bis.4-bis TUF. Until 24 December 2026 each reader stopped at the dot: «art. 648-ter.1 c.p.» opened art. 648-ter, another
 * crime. Two figures at most after a dot: three are thousands («art. 2.043»), a second dot or a slash is a date's. Also the
 * ordinals of two words (135-septies-decies cod. consumo) or in one the table lacks (126-viciesbis TUB), and arts. 314/2-314/28 c.c.
 */
const DOTTED = '(?:\\.\\d{1,2}(?![\\d/]|\\.\\d))';
const COMPOUND =
  '(?:bis|sex|septies|octies|novies)[\\s-]decies|unvicies|duovicies' +
  '|(?:vicies|tricies|quadragies)[\\s-]?(?:semel|bis|ter|quater|quinquies|sexies|septies|octies|novies|nonies)';
// An ordinal both lists hold («viciessemel») is read by the first alone: read in two ways, every one of a list doubled the
// time (`readingTime.test.ts`).
const IN_COMPOUND = new RegExp(`^(?:${COMPOUND})$`);
const ONE_WORD = ARTICLE_SUFFIX_ALTERNATION.split('|').filter((word) => !IN_COMPOUND.test(word)).join('|');
/** One ordinal, a compound one included; the word boundary is in it. */
export const ORDINAL_SOURCE = `(?:${COMPOUND}|${ONE_WORD})\\b`;
const JOINED_ORDINAL = `\\s*(?:[-\u2010\u2011\u2013\u2014]\\s*)?${ORDINAL_SOURCE}`;
export const ARTICLE_NUMBER_SOURCE =
  `(?:314/(?:[2-9]|1\\d|2[0-8])(?![\\d/])|[1-9]\\.\\d{3}(?!\\d|\\.\\d)|\\d+${DOTTED}?)` +
  `(?:${JOINED_ORDINAL}(?:${DOTTED}(?:${JOINED_ORDINAL})?)?)?`;

const ONE_NUMBER = new RegExp(`^${ARTICLE_NUMBER_SOURCE}$`, 'i');
const RANGE = new RegExp(`^(${ARTICLE_NUMBER_SOURCE})\\s*-\\s*(${ARTICLE_NUMBER_SOURCE})$`, 'i');
const NUMBER_AND_ORDINAL = new RegExp(`(\\d)\\s*(?:-\\s*)?(${ORDINAL_SOURCE})`, 'gi');

/**
 * An article number the way the API reads it: «480 ter», «480ter» and «480 - TER» are «480-ter», «648 ter.1» is
 * «648-ter.1», «2.043» is «2043», «1 - 10» is «1-10», «473 bis.12 - 473 bis.15» is «473-bis.12-473-bis.15».
 */
export function canonicalArticleNumber(raw: string): string {
  const text = raw.trim().replace(/[\u2010\u2011\u2013\u2014]/g, '-');
  if (ONE_NUMBER.test(text)) {
    return text.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(NUMBER_AND_ORDINAL, '$1-$2').replace(/\s+/g, '-').toLowerCase();
  }
  const range = RANGE.exec(text);
  return range ? `${canonicalArticleNumber(range[1])}-${canonicalArticleNumber(range[2])}` : text.replace(/\s+/g, '');
}

/**
 * What goes on being the number typed after `ARTICLE_NUMBER_SOURCE` has read all it knows («648-ter.100», an ordinal of no
 * table): the article read so far is not the one typed, and opening it would be worse than reading nothing. «art. 3-comma 2»
 * and «art. 1-ultimo comma» go on with a clause, not with the number.
 */
export const NUMBER_GOES_ON = /^(?:\s?[.-]?[a-z]{0,24}(?:[a-z]ies|semel|quinques)\b|[.-]\d|\.(?:bis|ter|quater)\b)/i;
/** The same in a text, where the word after a space is another word and a hyphen may open a range. */
export const NUMBER_GOES_ON_IN_TEXT = /^(?:[.\u2011-]?[a-z]{0,24}(?:[a-z]ies|semel|quinques)\b|\.\d|\.(?:bis|ter|quater)\b)/i;

/** The acts that number no article with a dot: there «art. 6.1 GDPR» and «art. 111.2 Cost.» name the paragraph. */
const DOT_IS_A_PARAGRAPH: ReadonlySet<string> = new Set([
  'tue', 'tfue', 'cdfue', 'costituzione', 'regolamento ue', 'direttiva ue', 'regolamento', 'direttiva',
]);

/** «6.1» of the GDPR → article 6, paragraph 1 («8.3-bis» → 8, 3-bis, never art. 8-bis); the list «6.1,9» → «6,9» (a list has no one paragraph); any other as it is. */
export function splitDottedParagraph(article: string, actType?: string): { article: string; paragraph?: string } {
  if (!article.includes('.') || !DOT_IS_A_PARAGRAPH.has((actType ?? '').toLowerCase())) return { article };
  const found = /^(\d+)\.(\d{1,2}(?:-[a-z]+)*)$/.exec(article);
  if (found) return { article: found[1], paragraph: found[2] };
  return { article: [...new Set(article.replace(/(\d+)\.\d{1,2}(?:-[a-z]+)*/g, '$1').split(','))].join(',') };
}

/**
 * The number each ordinal stands for: 2 for bis, 50 for quinquagies; both spellings of one number have it, «semel»
 * alone has none. The core's `ARTICLE_ORDINAL_VALUES` (article_suffixes.py), in the same order (T203).
 */
const ORDINALS_BY_VALUE: ReadonlyArray<readonly string[]> = [
  [], [], ['bis'], ['ter'], ['quater'], ['quinquies'], ['sexies'], ['septies'], ['octies'], ['novies', 'nonies'],
  ['decies'], ['undecies'], ['duodecies'], ['terdecies'], ['quaterdecies'], ['quinquiesdecies', 'quindecies'],
  ['sexiesdecies', 'sexdecies'], ['septiesdecies'], ['octiesdecies', 'duodevicies'], ['noviesdecies', 'undevicies'],
  ['vicies', 'vices'], ['vicessemel'], ['vicesbis'], ['vicester'], ['vicesquater'], ['vicesquinquies'],
  ['vicessexies'], ['vicessepties'], ['duodetricies'], ['undetricies'], ['tricies'], ['triciessemel'],
  ['triciesbis'], ['triciester'], ['triciesquater'], ['triciesquinquies'], ['triciessexies'], ['triciessepties'],
  ['duodequadragies'], ['undequadragies'], ['quadragies'], ['quadragiessemel'], ['quadragiesbis'],
  ['quadragiester'], ['quadragiesquater'], ['quadragiesquinquies'], ['quadragiessexies'], ['quadragiessepties'],
  ['duodequinquagies'], ['undequinquagies'], ['quinquagies'],
];
export const ARTICLE_ORDINAL_VALUES: Readonly<Record<string, number>> = Object.fromEntries(
  ORDINALS_BY_VALUE.flatMap((spellings, value) => spellings.map((suffix) => [suffix, value] as const)),
);
