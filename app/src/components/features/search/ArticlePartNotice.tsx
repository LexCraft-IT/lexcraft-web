import { useId } from 'react';
import { Layers } from 'lucide-react';
import type { ArticleData } from '../../../types';
import { articleNumberId, listedParts, partOf } from '../../../utils/articleParts';
import { useArticlePartsSwitch } from '../../../store/articlePartsSwitch';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { Select } from '../../ui/Select';

export interface ArticlePartNoticeProps {
  article: ArticleData;
  /** Opens another part of the same article, by its id without the annex («1~c701-800», «1» for the first). */
  onOpenPart?: (articleNumberId: string) => void;
}

/**
 * Said over the text of an article Normattiva serves in parts: which commas these are and, where the reader can open
 * another part, the list of them. Never in the text (root rule 23).
 */
export function ArticlePartNotice({ article, onOpenPart }: ArticlePartNoticeProps) {
  const selectId = useId();
  const isDesktop = useIsDesktop();
  const switchOn = useArticlePartsSwitch();
  const { norma_data: norma } = article;
  const parts = listedParts(article.parti);
  const own = partOf(norma.parte);
  if (!own && parts.length < 2) return null;

  const current = own ?? parts[0].range;
  const total = parts.length > 1
    ? ` di ${parts[parts.length - 1].to}: Normattiva divide l’articolo in ${parts.length} parti.`
    : '. Normattiva divide l’articolo in più parti.';
  const canMove = switchOn && onOpenPart && parts.some((p) => p.range === current);
  return (
    <div
      role="note"
      data-article-part=""
      className="my-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-slate-200 bg-card px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
    >
      <p className="flex min-w-0 flex-1 basis-56 items-start gap-2">
        <Layers size={16} aria-hidden className="mt-0.5 shrink-0 text-slate-500" />
        <span>Testo parziale: commi {current}{total}</span>
      </p>
      {canMove && (
        <div className="flex items-center gap-2">
          <label htmlFor={selectId} className="shrink-0">Vai ai commi</label>
          <Select
            id={selectId}
            size={isDesktop ? 'sm' : 'lg'}
            value={current}
            onChange={(e) => {
              const index = parts.findIndex((p) => p.range === e.target.value);
              if (index < 0 || e.target.value === current) return;
              // The first part is the article itself: it has no `parte`.
              onOpenPart(articleNumberId({ numero_articolo: norma.numero_articolo, parte: index === 0 ? undefined : parts[index].range }));
            }}
          >
            {parts.map((p) => <option key={p.range} value={p.range}>{p.range}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}
