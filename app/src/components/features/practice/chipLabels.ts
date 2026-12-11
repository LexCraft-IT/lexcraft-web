import type { ArticleData } from '../../../types';
import { codeName, shownAnnex } from '../dossier/dossierLayout';
import { articleNumberLabel } from '../../../utils/articleParts';
import { historicalItemLabel } from '../../../utils/versionDisplay';
import { practiceArticleKey } from '../../../utils/practice';

/** An open article's chip in the row of commands: the key it reveals, what it says and, when it needs one, its full name. */
export interface ArticleChip {
  article: ArticleData;
  key: string;
  label: string;
  /** Said in full (`title` and `aria-label`) only when the short label is not enough to tell two chips apart. */
  full?: string;
}

/** A row's chip: «2043», «All. A 1», «5 · testo al 29/12/2007». */
function plainLabel(article: ArticleData): string {
  const annex = shownAnnex(article.norma_data);
  const own = articleNumberLabel(article.norma_data);
  const number = annex ? `All. ${annex} ${own}` : own;
  const past = historicalItemLabel(article.norma_data);
  return past ? `${number} · ${past.charAt(0).toLowerCase()}${past.slice(1)}` : number;
}

const rawAnnex = (article: ArticleData) => (article.norma_data.allegato || '').trim();
const pastSuffix = (article: ArticleData) => {
  const past = historicalItemLabel(article.norma_data);
  return past ? ` · ${past.charAt(0).toLowerCase()}${past.slice(1)}` : '';
};
const numeric = (a: string, b: string) => a.localeCompare(b, 'it', { numeric: true });

/**
 * The chips of an act's open articles. A code's decree and the code itself both have an article 1 (the codice civile: the
 * decree that approves it, with no annex, and Allegato 2): where two chips share a number and differ by annex, the one
 * with none reads «Disp. 1» and the others their number, or «All. N · numero» when the colliding ones come from several
 * annexes. Only an act with such a collision is reordered: the decree first, then the annexes' articles in numeric order.
 */
export function articleChips(articles: ArticleData[]): ArticleChip[] {
  const byNumber = new Map<string, ArticleData[]>();
  for (const article of articles) {
    const group = byNumber.get(article.norma_data.numero_articolo) ?? [];
    group.push(article);
    byNumber.set(article.norma_data.numero_articolo, group);
  }
  // Only a code's chips: any other act already shows its annex («All. A 1»), and its annex is not a decree's.
  const colliding = (article: ArticleData) => {
    if (!codeName(article.norma_data.tipo_atto)) return false;
    const group = byNumber.get(article.norma_data.numero_articolo) ?? [];
    return new Set(group.map(rawAnnex)).size > 1;
  };
  const chips = articles.map((article): ArticleChip => {
    const key = practiceArticleKey(article);
    const number = article.norma_data.numero_articolo;
    if (!colliding(article)) return { article, key, label: plainLabel(article) };
    const annex = rawAnnex(article);
    if (!annex) return { article, key, label: `Disp. ${number}${pastSuffix(article)}`, full: `Articolo ${number} del dispositivo (senza allegato)${pastSuffix(article)}` };
    const annexes = new Set((byNumber.get(number) ?? []).map(rawAnnex).filter(Boolean));
    return {
      article,
      key,
      label: `${annexes.size > 1 ? `All. ${annex} · ` : ''}${number}${pastSuffix(article)}`,
      full: `Articolo ${number} dell'Allegato ${annex}${pastSuffix(article)}`,
    };
  });
  if (!chips.some((chip) => chip.full)) return chips;
  return [...chips].sort((a, b) => {
    const [x, y] = [rawAnnex(a.article), rawAnnex(b.article)];
    if (!x !== !y) return x ? 1 : -1;
    return numeric(x, y) || numeric(a.article.norma_data.numero_articolo, b.article.norma_data.numero_articolo);
  });
}
