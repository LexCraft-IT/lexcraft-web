import { cn } from '../../../lib/utils';
import { reasonLabel } from './reportReasons';

/** What the author and the moderators read on a contribution hidden by moderation, with the category it was hidden under. */
export function HiddenNotice({ category, own, className }: { category: string | null; own: boolean; className?: string }) {
  const label = reasonLabel(category);
  return (
    <p className={cn('text-xs text-amber-800 dark:text-amber-300', className)}>
      Contributo nascosto dalla moderazione{label ? ` (${label.toLowerCase()})` : ''}. {own ? 'Lo vedi solo tu, con i moderatori.' : 'Lo vedono solo chi l’ha scritto e i moderatori.'}
    </p>
  );
}
