import { Download, FileText } from 'lucide-react';
import { Button } from '../../ui/Button';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import type { DecisionIdentity, FoundDecision } from '../../../types/decisions';
import { hasDecisionText } from '../../../utils/decisionText';
import { useDecisionDownloads } from './useDecisionDownloads';

/**
 * The decision's two downloads as commands of their own (a host that draws them as buttons): a PDF of ours, the option
 * of the reader's marks, and the Cassazione's own PDF.
 */
export function DecisionDownloads({ answer, identity }: { answer: FoundDecision; identity: DecisionIdentity }) {
  const { message, withMarks, setWithMarks, busy, writing, downloadOurs, downloadOriginal } = useDecisionDownloads(answer, identity);
  return (
    <>
      {/* A decision found without its text has nothing to print: its PDF would be a heading. */}
      {hasDecisionText(answer.testo) && (
        <>
          <Button variant="secondary" size="sm" icon={<Download size={16} />} className={TOUCH_TARGET_RESPONSIVE} loading={writing} onClick={() => { void downloadOurs(); }}>
            Scarica PDF
          </Button>
          <label className={`inline-flex items-center gap-2 px-1 text-sm text-slate-700 dark:text-slate-300 ${TOUCH_TARGET_RESPONSIVE}`}>
            {/* bare-input: a checkbox, its words its label. */}
            <input type="checkbox" checked={withMarks} onChange={(e) => setWithMarks(e.target.checked)} />
            Con le mie evidenziazioni e note
          </label>
        </>
      )}
      {identity.corte === 'cassazione' && (
        <Button variant="secondary" size="sm" icon={<FileText size={16} />} className={TOUCH_TARGET_RESPONSIVE} disabled={busy} onClick={() => { void downloadOriginal(); }}>
          PDF originale della Corte
        </Button>
      )}
      {message && <p role="alert" className="w-full text-sm text-amber-800 dark:text-amber-200">{message}</p>}
    </>
  );
}
