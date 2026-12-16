import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileSearch } from 'lucide-react';
import { PageFrame } from '../../layout/PageFrame';
import { PageTabs } from '../../ui/PageTabs';
import { EmptyState } from '../../ui/EmptyState';
import { buttonClassName } from '../../ui/buttonStyles';
import { cn } from '../../../lib/utils';
import { DocumentTemplatesPanel } from '../work/modelli';
import { DOCUMENT_ANALYSIS_PATH } from './documentsPaths';
import { DocumentsAcross } from './DocumentsAcross';

export type DocumentsView = 'pratica' | 'smistare' | 'modelli' | 'analizza';

const VIEWS: ReadonlyArray<{ id: DocumentsView; label: string }> = [
  { id: 'pratica', label: 'Per pratica' },
  { id: 'smistare', label: 'Da smistare' },
  { id: 'modelli', label: 'Modelli' },
  { id: 'analizza', label: 'Analizza un testo' },
];

const viewOf = (value: string | null): DocumentsView => VIEWS.find((view) => view.id === value)?.id ?? 'pratica';

/**
 * «Documenti» in the desktop app (rifinitura 2; G-792: «Atti sono il prodotto, documenti sono il materiale», so this page
 * is not the acts'). Four tabs: the practices, each leading to its own «Documenti»; what is still to be filed; the
 * templates; the analysis of a text (`DocumentReviewPage`, at `DOCUMENT_ANALYSIS_PATH`). «Per pratica» and «Da
 * smistare» list the files of every practice (`DocumentsAcross`), each leading to its practice's «Documenti». Online `/documents` stays the analysis (`DocumentsRoute`).
 */
export function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const view = viewOf(params.get('vista'));
  const panel = useId();
  const choose = (next: DocumentsView) => {
    const search = new URLSearchParams(params);
    if (next === 'pratica') search.delete('vista');
    else search.set('vista', next);
    setParams(search, { replace: true });
  };
  return (
    <PageFrame title="Documenti" line="Il materiale delle pratiche: carte del cliente, documenti ricevuti, modelli. Gli atti che scrivi stanno in Atti.">
      <PageTabs tabs={VIEWS} value={view} onChange={choose} label="Documenti" panelId={panel} />
      <div id={panel} role="tabpanel" aria-labelledby={`${panel}-tab-${view}`} className="pt-5">
        {view === 'pratica' && <DocumentsAcross unsorted={false} />}
        {view === 'smistare' && <DocumentsAcross unsorted />}
        {view === 'modelli' && <DocumentTemplatesPanel />}
        {view === 'analizza' && (
          <EmptyState
            variant="generic"
            align="start"
            title="Trova le norme citate in un testo"
            description="Scegli un file o incolla un atto: LexCraft riconosce le citazioni e le apre accanto. Il documento resta sul tuo computer; a LexCraft arrivano solo le citazioni trovate."
            action={(
              <Link to={DOCUMENT_ANALYSIS_PATH} className={cn(buttonClassName('secondary', 'lg'), 'gap-2')}>
                <FileSearch size={16} aria-hidden />
                Analizza un testo
              </Link>
            )}
          />
        )}
      </div>
    </PageFrame>
  );
}
