import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { DocumentReviewPage } from './DocumentReviewPage';
import { DocumentsPage } from './DocumentsPage';

export { DocumentReviewPage };

/**
 * `/documents`: in the desktop app the documents' page (four tabs, the analysis among them); online, where there are no
 * practices, the analysis of a text as it was.
 */
export function DocumentsRoute() {
  return useInDesktopApp() ? <DocumentsPage /> : <DocumentReviewPage />;
}
