/**
 * What the source's page says about a text beyond its window of days (collaudo 13/12):
 *
 * - F2: an article the Corte costituzionale struck down. Normattiva keeps it «in vigore» and records the judgments
 *   only in its update notes; the core reads them (`illegittimita_costituzionale`). Struck down as a whole, the chip
 *   says so instead of «In vigore» and a banner names the judgments; struck in part, the banner alone.
 *
 * Everything here stands beside the text, never inside it (root CLAUDE.md, rule 23).
 */
import type { ArticleValidity, Unconstitutionality, UnconstitutionalRuling } from '../types';
import { linkableDecisionPath } from './decisionLinks';
import type { BannerRuling, VersionBanner, VersionChip, VersionDisplay } from './versionDisplay';

/** «sent. n. 126/1968», «ord. n. 5/2001», «sentenza» when the note gives no number. */
function rulingName(ruling: UnconstitutionalRuling): string {
  const kind = ruling.tipo === 'ordinanza' ? 'ord.' : 'sent.';
  if (!ruling.numero) return ruling.tipo === 'ordinanza' ? 'ordinanza' : 'sentenza';
  return `${kind} n. ${ruling.numero}${ruling.anno ? `/${ruling.anno}` : ''}`;
}

const WHOLE_NUMBER = /^[1-9]\d{0,3}$/;

/**
 * A judgment the banner can link: the Court's, with its number and its year as the note wrote them. A judgment
 * named without either («sentenza») stays text: a link must land on the decision it names (T202).
 */
function rulingLink(ruling: UnconstitutionalRuling): BannerRuling | null {
  if (!ruling.numero || !ruling.anno || !WHOLE_NUMBER.test(ruling.numero) || !/^\d{4}$/.test(ruling.anno)) return null;
  const to = { corte: 'corte_costituzionale', numero: Number(ruling.numero), anno: Number(ruling.anno) };
  // a year the reader cannot open (before 1956, ahead of today) would draw a link that goes nowhere
  return linkableDecisionPath(to) === null ? null : { text: rulingName(ruling), to };
}

/** The links of the judgments a banner names, in the order its body names them. */
function rulingLinks(judgments: UnconstitutionalRuling[]): BannerRuling[] {
  return judgments.map(rulingLink).filter((link): link is BannerRuling => link !== null);
}

/** «1», «1 e 2», «1, 2 e 3». */
function listOf(numbers: number[]): string {
  if (numbers.length < 2) return numbers.join('');
  return `${numbers.slice(0, -1).join(', ')} e ${numbers[numbers.length - 1]}`;
}

/** One judgment and what it struck: «sent. n. 126/1968 (commi 1 e 2)», «sent. n. 194/2018 (comma 1, in parte)». */
function rulingPhrase(ruling: UnconstitutionalRuling): string {
  // A judgment on another provision (the law that amended the article) is named as such, never as a part of it.
  if (ruling.diretta === false) return `${rulingName(ruling)} (su una disposizione collegata)`;
  const commi = ruling.commi ?? [];
  const what = commi.length === 0 ? 'l’articolo' : `${commi.length === 1 ? 'comma' : 'commi'} ${listOf(commi)}`;
  return `${rulingName(ruling)} (${what}${ruling.parziale ? ', in parte' : ''})`;
}

/** «C. cost. 126/1968, 147/1969»: the judgments in short, as the chip's title and the search's preview name them. */
export function rulingsShort(struck: Unconstitutionality): string {
  // Only the judgments on this article: a related provision's is not what the chip or the preview name.
  const named = struck.pronunce.filter((r) => r.diretta !== false && r.numero).map((r) => `${r.numero}${r.anno ? `/${r.anno}` : ''}`);
  return named.length ? `C. cost. ${named.join(', ')}` : 'Corte costituzionale';
}

/** «a», «a e b», «a, b e c». */
function joined(phrases: string[]): string {
  return phrases.length < 2 ? phrases.join('') : `${phrases.slice(0, -1).join(', ')} e ${phrases[phrases.length - 1]}`;
}

/** The judgments on this article, and those on another provision bearing on it (`diretta: false`). */
function split(struck: Unconstitutionality): { direct: UnconstitutionalRuling[]; related: UnconstitutionalRuling[] } {
  const judgments = struck.pronunce.filter((ruling) => ruling !== null && typeof ruling === 'object');
  return {
    direct: judgments.filter((ruling) => ruling.diretta !== false),
    related: judgments.filter((ruling) => ruling.diretta === false),
  };
}

/** Whether a judgment declared this article (or part of it) unconstitutional: what the search's preview may say. */
export function strikesThisArticle(struck: Unconstitutionality): boolean {
  return split(struck).direct.length > 0;
}

export function struckDownBanner(struck: Unconstitutionality): VersionBanner {
  const { direct, related } = split(struck);
  const others = related.length
    ? ` Le note riportano anche pronunce su disposizioni collegate: ${joined(related.map(rulingPhrase))}.`
    : '';
  if (direct.length === 0) {
    // Only another provision was struck (the law that amended the article): informing, never «illegittimo».
    return {
      kind: 'related_rulings',
      title: 'Pronunce della Corte costituzionale su norme collegate',
      body: `Le note di aggiornamento riportano pronunce della Corte costituzionale su disposizioni che incidono su `
        + `questo articolo: ${joined(related.map(rulingPhrase))}. Quali, e con quale effetto, lo dicono le note in fondo al testo.`,
      actions: [],
      rulings: rulingLinks(related),
    };
  }
  const list = joined(direct.map(rulingPhrase));
  if (struck.intero) {
    return {
      kind: 'struck_down',
      title: 'Dichiarato illegittimo dalla Corte costituzionale',
      body: `La Corte costituzionale ne ha dichiarato l’illegittimità: ${list}. L’articolo ha cessato di avere `
        + `efficacia (art. 136 Cost.); Normattiva lo riporta ancora come testo in vigore.${others}`,
      note: 'Le pronunce sono nelle note di aggiornamento in fondo al testo.',
      actions: [],
      rulings: rulingLinks([...direct, ...related]),
    };
  }
  return {
    kind: 'struck_in_part',
    title: 'Dichiarato illegittimo in parte',
    body: `La Corte costituzionale ne ha dichiarato in parte l’illegittimità: ${list}. Quale parte non si applica `
      + `più lo dicono le note di aggiornamento in fondo al testo.${others}`,
    actions: [],
    rulings: rulingLinks([...direct, ...related]),
  };
}

function struckDownChip(struck: Unconstitutionality, chip: VersionChip | null): VersionChip {
  return {
    tone: 'abrogated',
    label: 'Dichiarato illegittimo',
    title: `${rulingsShort({ ...struck, pronunce: split(struck).direct })}. ${chip ? `Normattiva: «${chip.label}».` : ''}`.trim(),
  };
}

/**
 * The display of a text the Court struck down. Only the text in force is told: a text served as a past one, or asked
 * by date or as the original when the source gave no window (`readOnly`), keeps its own banner. A whole article
 * becomes «Dichiarato illegittimo» in the chip too, and its banner takes the place of «the day asked falls in the
 * text in force» or of an announced change: a void rule's later version changes nothing for the reader. Struck in
 * part, or only through a related provision, it never hides a banner the text already has (an announced change
 * stays), and the chip stays as the source says.
 */
export function withStruckDown(
  display: VersionDisplay,
  struck: Unconstitutionality | undefined,
  validity: ArticleValidity | undefined,
): VersionDisplay {
  if (!struck || !Array.isArray(struck.pronunce) || struck.pronunce.length === 0) return display;
  if (validity ? validity.state !== 'current' : display.readOnly) return display;
  const whole = struck.intero === true && strikesThisArticle(struck);
  if (display.banner && display.banner.kind !== 'current_in_window' && (!whole || display.banner.kind !== 'upcoming')) {
    return display;
  }
  return {
    ...display,
    chip: whole ? struckDownChip(struck, display.chip) : display.chip,
    banner: struckDownBanner({ ...struck, intero: whole }),
  };
}
