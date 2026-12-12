import { useEffect, useRef, type RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { useSearchLoading } from '../../../utils/searchLoading';

/**
 * The progress of a search streaming its articles, inside the search field's pill: a turning sign, «3 di 40» and
 * «Annulla», with a thin line along the pill's foot. It replaces the card that floated over the page's top, which sat
 * on the text being read. The words for a screen reader are the panel's (`SearchPanel`'s status); this one is for the eye
 * and the pointer. When the chip goes (the search ended, or «Annulla» was pressed) with the focus inside it, the focus
 * goes to `returnFocusTo` (the field's button) rather than being lost to the page.
 */
export function SearchLoadingChip({ returnFocusTo }: { returnFocusTo?: RefObject<HTMLElement | null> } = {}) {
  const loading = useSearchLoading();
  const running = loading !== null;
  // Whether the focus is inside the chip. A blur to nowhere is told from the chip's removal (which also blurs) by the
  // element no longer being in the document once the removal is done.
  const focusInside = useRef(false);
  useEffect(() => {
    if (running || !focusInside.current) return;
    focusInside.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) returnFocusTo?.current?.focus();
  }, [running, returnFocusTo]);
  if (!loading) return null;
  const { loaded, total, cancel } = loading;
  const share = total ? Math.min(100, (loaded / total) * 100) : null;
  return (
    <>
      <div
        data-testid="search-loading"
        className="absolute inset-y-0 right-1.5 flex items-center gap-1.5"
        onFocus={() => { focusInside.current = true; }}
        onBlur={(event) => {
          const target = event.target;
          if (event.relatedTarget) focusInside.current = false;
          else queueMicrotask(() => { if (target.isConnected) focusInside.current = false; });
        }}
      >
        <Loader2 aria-hidden size={13} className="shrink-0 animate-spin text-primary-600 motion-reduce:animate-none dark:text-primary-400" />
        <span aria-hidden className="shrink-0 text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
          {total ? `${loaded} di ${total}` : loaded}
        </span>
        <Button type="button" variant="quiet" size="sm" onClick={() => { focusInside.current = true; cancel(); }} aria-label="Annulla il caricamento degli articoli" className="h-8 min-h-0 px-2 lg:h-6">
          Annulla
        </Button>
      </div>
      {/* The line along the pill's foot: the share loaded, or a pulse while the total is not known. */}
      <div aria-hidden data-testid="search-loading-line" className="pointer-events-none absolute inset-x-4 -bottom-px h-0.5 overflow-hidden rounded-full">
        <div
          className={share === null ? 'h-full w-1/3 animate-pulse bg-primary-500' : 'h-full bg-primary-500 transition-[width] duration-(--dur-scene)'}
          style={share === null ? undefined : { width: `${share}%` }}
        />
      </div>
    </>
  );
}
