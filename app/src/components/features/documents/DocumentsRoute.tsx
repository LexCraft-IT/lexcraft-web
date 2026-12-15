import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { WorkRoute } from '../work/WorkRoute';
import { DOCUMENT_ANALYSIS_PATH } from './documentsPaths';
import { DocumentReviewPage } from './DocumentReviewPage';
import { DocumentsPage } from './DocumentsPage';

export { DocumentReviewPage };

/**
 * `/documents`: in the desktop app the documents' page (four tabs, the analysis among them), behind Work's gate — with
 * no Work there the address leads to the analysis. The web never draws either (`surfaces.ts`: both absent online): the
 * analysis here is only what the app shows if its local server does not answer in time.
 */
export function DocumentsRoute() {
  return useInDesktopApp() ? <WorkRoute absentTo={DOCUMENT_ANALYSIS_PATH}><DocumentsPage /></WorkRoute> : <DocumentReviewPage />;
}
