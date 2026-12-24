import { ExternalLink, RotateCw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { cn } from '../../../lib/utils';
import { officialSearch } from '../../../utils/officialSource';

/** Under a source that did not answer: «Riprova», and the source's own search for whoever needs the text now. */
export function SourceFailureActions({ fonte, onRetry }: { fonte?: string; onRetry?: () => void }) {
  const official = fonte ? officialSearch(fonte) : null;
  if (!official && !onRetry) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RotateCw size={16} />} className={TOUCH_TARGET_RESPONSIVE} onClick={onRetry}>
          Riprova
        </Button>
      )}
      {official && (
        <a href={official.url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center gap-1.5 underline', TOUCH_TARGET_RESPONSIVE)}>
          <ExternalLink size={14} aria-hidden /> {official.label}
        </a>
      )}
    </div>
  );
}
