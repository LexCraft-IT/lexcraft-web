import { useId, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, FileSearch } from 'lucide-react';
import { PageFrame } from '../../layout/PageFrame';
import { PageTabs } from '../../ui/PageTabs';
import { EmptyState } from '../../ui/EmptyState';
import { buttonClassName } from '../../ui/buttonStyles';
import { cn } from '../../../lib/utils';
import { DocumentTemplatesPanel } from '../work/modelli';
import { ReadError, ReadSkeleton } from '../work/WorkRegisterParts';
import { useWorkRead } from '../work/WorkRegisterRead';
import { usePracticeNames } from '../work/usePracticeNames';
import { readPracticesShared } from '../work/workStore';
import { WORK_PATH } from '../work/workLabels';
import { QUADRO_HEADING } from '../work/workStyles';
import { DOCUMENT_ANALYSIS_PATH } from './documentsPaths';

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
 * templates; the analysis of a text (`DocumentReviewPage`, at `DOCUMENT_ANALYSIS_PATH`). The core lists a practice's
 * documents only inside the practice: until it lists them across practices, «Per pratica» and «Da smistare» lead into
 * each practice rather than list the files here. Online `/documents` stays the analysis (`DocumentsRoute`).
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
        {view === 'pratica' && (
          <PracticeDocuments
            line="Ogni pratica tiene i suoi documenti nella linguetta Documenti, divisi per cartella."
            action="Apri i documenti"
          />
        )}
        {view === 'smistare' && (
          <PracticeDocuments
            line="Un documento senza cartella sta in «Da smistare», nella linguetta Documenti della sua pratica. Qui arriverà l’elenco di tutte le pratiche insieme."
            action="Apri da smistare"
          />
        )}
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

/** The practices, by name, each leading to its own «Documenti». */
function PracticeDocuments({ line, action }: { line: string; action: string }) {
  const practices = useWorkRead(readPracticesShared, 'documents-practices');
  const { identity } = usePracticeNames();
  let body: ReactNode;
  if (practices.failed) body = <ReadError what="le pratiche" onRetry={practices.retry} />;
  else if (practices.loading || !practices.data) body = <ReadSkeleton rows={4} />;
  else if (practices.data.length === 0) {
    body = <EmptyState variant="dossier" align="start" title="Nessuna pratica" description="I documenti stanno nelle pratiche: aprine una e aggiungili nella sua linguetta Documenti." />;
  } else {
    const rows = practices.data
      .map((practice) => ({ code: practice.code, dossierId: practice.dossierId, name: identity(practice.code).name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'));
    body = (
      <ul className="divide-y divide-ink-200 border-y border-ink-200 dark:divide-ink-800 dark:border-ink-800" aria-label="Pratiche">
        {rows.map((row) => (
          <li key={row.code}>
            <Link
              to={WORK_PATH.practiceInDossier(row.dossierId, 'documenti')}
              className="flex min-h-11 items-center gap-3 px-1 py-2.5 hover:bg-ink-100 dark:hover:bg-ink-800/60"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-base text-ink-900 [overflow-wrap:anywhere] dark:text-ink-50">{row.name}</span>
                <span className="block text-xs text-ink-600 dark:text-ink-400">{row.code}</span>
              </span>
              <span className="hidden text-sm text-ink-600 dark:text-ink-400 sm:inline">{action}</span>
              <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-500" />
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section aria-labelledby="documents-practices-heading" className="grid gap-3">
      <h2 id="documents-practices-heading" className={QUADRO_HEADING}>Pratiche</h2>
      <p className="text-sm text-ink-600 dark:text-ink-400">{line}</p>
      {body}
    </section>
  );
}
