import { useCallback, useId, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type { ArticleData, Norma } from '../../../types';
import { useAnnexNavigation } from '../../../hooks/useAnnexNavigation';
import { filterLoadedIdsForAnnex, getUniqueArticleId } from '../../../utils/articleIds';
import { articleNumberId } from '../../../utils/articleParts';
import { structureTitle } from '../../../utils/actTree';
import { actHeading } from '../../../utils/sources';
import { besideRefFor, findPracticeArticle, practiceArticleKey, type BesideRef, type PracticeAct } from '../../../utils/practice';
import { RecitalsCommand } from '../recitals/RecitalsCommand';
import { TreeViewPanel } from '../search/TreeViewPanel';
import { ArticleNavigation } from '../workspace/ArticleNavigation';
import { ActCommandBar } from './ActCommandBar';
import { closePracticeWindow } from './practiceSwitch';

export interface WindowCommandsProps {
  practiceId: string;
  besideRef: BesideRef;
  act: PracticeAct;
  article: ArticleData;
  title: string;
  setStatusSlot: (el: HTMLElement | null) => void;
  setToolsSlot: (el: HTMLElement | null) => void;
  onViewPdf?: (urn: string) => void;
}

/**
 * A window's one row of commands (the single reading's, `ActCommandBar`): the act's article stepper, the PDF and «Chiudi la
 * finestra», with the open article's tools drawn in it. The stepper changes this window's article, in its place — the
 * other window stays as it is — and the structure it opens is this window's own. No chips «Aperti»: the windows are the
 * articles open, and a window is too narrow to share its line with them.
 */
export function WindowCommands({ practiceId, besideRef, act, article, title, setStatusSlot, setToolsSlot, onViewPdf }: WindowCommandsProps) {
  const addArticlesToPractice = useAppStore((s) => s.addArticlesToPractice);
  const replaceBeside = useAppStore((s) => s.replaceBeside);
  const [structureOpen, setStructureOpen] = useState(false);
  const structureId = useId();

  const showHere = useCallback((actId: string, articleKey: string) => {
    replaceBeside(practiceId, besideRef.id, besideRefFor({ kind: 'article', actId, articleKey }));
  }, [replaceBeside, practiceId, besideRef.id]);
  // An article the act does not hold yet lands in it (no reveal: the table is not what moves) and takes this window.
  const landHere = useCallback((norma: Norma, loaded: ArticleData[]) => {
    const { actId } = addArticlesToPractice(practiceId, norma, loaded);
    if (loaded[0]) showHere(actId, practiceArticleKey(loaded[0]));
  }, [addArticlesToPractice, practiceId, showHere]);

  const {
    treeData, treeMetadata, rubriche, abrogati, rubricheParts, currentAnnex, allArticleIds,
    loadingArticle, fetchTree, handleLoadArticle, loadedArticleIds,
  } = useAnnexNavigation({ norma: act.norma, articles: act.articles, addArticles: landHere, activeArticle: article });

  const goTo = (number: string, annex: string | null) => {
    const hit = findPracticeArticle(act, annex ? `all${annex}:${number}` : number);
    if (!hit) return false;
    showHere(act.id, practiceArticleKey(hit));
    return true;
  };
  const openArticle = (number: string, targetAnnex?: string | null) => {
    const annex = targetAnnex !== undefined ? targetAnnex : currentAnnex;
    if (!goTo(number, annex)) handleLoadArticle(number, targetAnnex);
  };
  const toggleStructure = () => {
    setStructureOpen((open) => !open);
    if (!treeData) fetchTree();
  };

  return (
    <ActCommandBar
      windowHeader
      setStatusSlot={setStatusSlot}
      setToolsSlot={setToolsSlot}
      onViewPdf={act.norma.urn && onViewPdf ? () => onViewPdf(act.norma.urn as string) : undefined}
      commands={<RecitalsCommand act={act.norma} compact="sm" />}
      end={{
        icon: <X aria-hidden />,
        label: `Chiudi la finestra ${title}`,
        title: 'Chiudi la finestra',
        // The last one brings the overview back through the passage (L-62); the focus goes to what is left.
        onClick: () => closePracticeWindow(practiceId, besideRef),
      }}
      structure={(
        <TreeViewPanel
          id={structureId}
          isOpen={structureOpen}
          onClose={() => setStructureOpen(false)}
          treeData={treeData || []}
          urn={act.norma.urn || ''}
          title={structureTitle(actHeading(act.norma))}
          quiet
          loadedArticles={loadedArticleIds}
          activeArticle={getUniqueArticleId(article)}
          onArticleSelect={(number, targetAnnex) => openArticle(number, targetAnnex)}
          annexes={treeMetadata?.annexes}
          currentAnnex={currentAnnex}
          rubriche={rubriche}
          abrogati={abrogati}
          rubricheParts={rubricheParts}
        />
      )}
    >
      <ArticleNavigation
        className="shrink-0"
        framed
        index={act.norma.urn ? { open: structureOpen, id: structureId, onToggle: toggleStructure } : undefined}
        allArticleIds={allArticleIds}
        loadedArticleIds={filterLoadedIdsForAnnex(loadedArticleIds, currentAnnex)}
        activeArticleId={articleNumberId(article.norma_data) || null}
        loadingArticleId={loadingArticle}
        onNavigate={(number) => goTo(number, currentAnnex)}
        onLoadArticle={(number) => openArticle(number)}
      />
      {loadingArticle && (
        <span role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
          <Loader2 size={12} aria-hidden className="animate-spin text-primary-600 dark:text-primary-400" />
          Caricamento…
        </span>
      )}
    </ActCommandBar>
  );
}
