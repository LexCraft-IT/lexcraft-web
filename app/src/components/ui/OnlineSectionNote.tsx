import { cn } from '../../lib/utils';

/**
 * What the desktop app says where an online-only section would be (G-677): a quiet line, not an alert — no red, no
 * «Riprova», nothing to press. The text is the section's own (`ONLINE_SECTION_NOTES` in `services/api.ts`). It carries
 * no link: the app never knows the online address, and an outside link would open in the app's own window.
 */
export function OnlineSectionNote({ text, className }: { text: string; className?: string }) {
  return (
    <p role="status" className={cn('max-w-prose text-sm text-slate-600 dark:text-slate-400', className)}>
      {text}
    </p>
  );
}
