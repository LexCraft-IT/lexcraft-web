import { useId, useState } from 'react';
import { Bot } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AI_LABEL, AI_LABEL_WHY, type AiLabelKind } from './aiLabelWords';

const CHIP = 'inline-flex items-center gap-1 rounded-sm bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300';

/** «Generata con l'IA» where nothing can be pressed: inside a tile that is a link, on a list's row. The explanation on hover. */
export function AiMark({ kind = 'scheda', className }: { kind?: AiLabelKind; className?: string }) {
  return (
    <span className={cn(CHIP, className)} title={AI_LABEL_WHY[kind]}>
      <Bot size={12} aria-hidden className="shrink-0" />
      {AI_LABEL[kind]}
    </span>
  );
}

/**
 * «Generata con l'IA», said by the server (`generataConIa`, `aiGenerated`) and never by the text: pressed, it says in
 * the page what it means. It stays after the validation. Its own block, so the sentence opens under the chip.
 */
export function AiLabel({ kind = 'scheda', className }: { kind?: AiLabelKind; className?: string }) {
  const [open, setOpen] = useState(false);
  const why = useId();
  return (
    <div className={cn('min-w-0', className)}>
      {/* bare-button: a chip that explains itself, its target taller than its look. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? why : undefined}
        onClick={() => setOpen((value) => !value)}
        className="-my-2 inline-flex min-h-[44px] items-center rounded-sm md:-my-1 md:min-h-8"
      >
        <span className={cn(CHIP, 'transition-colors hover:bg-slate-200 dark:hover:bg-slate-700')}>
          <Bot size={12} aria-hidden className="shrink-0" />
          {AI_LABEL[kind]}
        </span>
      </button>
      {open && <p id={why} className="mt-2 max-w-measure text-sm text-slate-600 dark:text-slate-300">{AI_LABEL_WHY[kind]}</p>}
    </div>
  );
}
