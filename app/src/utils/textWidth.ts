import { appStore } from '../store/useAppStore';

/**
 * «Larghezza del testo» on the page's root (`data-text-width`), which `index.css` reads: written before the first draw and
 * at every change, for every route, the public ones outside `Layout` too (`/norme`). Returns what stops it.
 */
export function startTextWidth(): () => void {
  const write = () => document.documentElement.setAttribute('data-text-width', appStore.getState().settings.textWidth);
  write();
  return appStore.subscribe((state, before) => {
    if (state.settings.textWidth !== before.settings.textWidth) write();
  });
}
