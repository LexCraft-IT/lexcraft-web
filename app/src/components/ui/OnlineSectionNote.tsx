import { useEffect, useState } from 'react';
import { cn } from '../../lib/utils';
import { getOnlineState, openOnWeb } from '../../services/localOnline';
import { Button } from './Button';
import { useInDesktopApp } from '../../hooks/useInDesktopApp';

/**
 * What the desktop app says where an online-only section would be (G-677): a quiet line, not an alert — no red, no
 * «Riprova». The text is the section's own (`ONLINE_SECTION_NOTES` in `services/api.ts`). Where the app has an online
 * origin it offers «Apri nel browser», which asks the app to open the same page of LexCraft online in the system
 * browser (spec 2026-12-13-search-two-views §3.3; the app joins the path to its origin, which the page never learns).
 */
export function OnlineSectionNote({ text, className, webPath, actionLabel = 'Apri nel browser' }: { text: string; className?: string; webPath?: string; /** The button's words: «Vedi tutta la discussione» under the app's glosse (G-804). */ actionLabel?: string }) {
  // Asked only inside the desktop app (the web online has no app to open a browser).
  const inApp = useInDesktopApp();
  const [online, setOnline] = useState(false);
  const [asked, setAsked] = useState<'idle' | 'opened' | 'failed'>('idle');
  useEffect(() => {
    if (!inApp) return undefined;
    let live = true;
    getOnlineState().then(
      (state) => live && setOnline(state?.available === true),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [inApp]);

  const open = () => {
    // The same page online, as the address bar would write it.
    const { pathname, search, hash } = window.location;
    openOnWeb(webPath ?? `${pathname}${search}${hash}`).then(
      () => setAsked('opened'),
      () => setAsked('failed'),
    );
  };

  return (
    <div className="flex max-w-prose flex-col items-start gap-2">
      <p role="status" className={cn('text-sm text-slate-600 dark:text-slate-400', className)}>
        {text}
        {asked === 'opened' && ' Si apre nel browser.'}
        {asked === 'failed' && ' Non riesco ad aprire il browser: riprova tra poco.'}
      </p>
      {inApp && online && (
        <Button type="button" variant="secondary" size="sm" onClick={open}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
