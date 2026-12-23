/**
 * «La fine della beta» (G-874): what «Registrati» shows in place of its form while the server takes no sign-ups. The
 * server never says why (no seat left, too many sign-ups waiting for a confirmation, or the machine's load), so every
 * sentence here holds for all three. No email is asked: a waiting list would be a new processing of personal data.
 */
import { useLayoutEffect, useRef } from 'react';
import { Button } from '../ui/Button';
import { buttonClassName } from '../ui/buttonStyles';
import { APP_DOWNLOAD } from '../features/download/appDownload';

interface SignupClosedProps {
  /** On screen (not behind «Accedi»): the heading takes the focus, if nothing has it, when the form it had goes. */
  shown: boolean;
  onSwitch: () => void;
}

export function SignupClosed({ shown, onSwitch }: SignupClosedProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const nothingHasIt = !document.activeElement || document.activeElement === document.body;
    if (shown && nothingHasIt) heading.current?.focus();
  }, [shown]);

  return (
    <div className="space-y-5">
      <h2 ref={heading} tabIndex={-1} className="font-serif text-2xl font-medium text-slate-900 outline-none dark:text-slate-50">
        La fine della beta
      </h2>
      <p className="text-pretty text-slate-600 dark:text-slate-300">
        In questo momento non possiamo accogliere nuovi iscritti. Stiamo adeguando l’infrastruttura: ti chiediamo di
        attendere. Le iscrizioni riaprono appena possibile.
      </p>
      <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
        <p className="text-pretty text-slate-600 dark:text-slate-300">
          Nel frattempo puoi usare <strong className="font-semibold text-slate-900 dark:text-slate-100">l’app per Mac e Windows</strong>:
          funziona sul tuo computer, anche senza account.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={APP_DOWNLOAD.mac} className={buttonClassName('secondary', 'md')}>Scarica per Mac</a>
          <a href={APP_DOWNLOAD.windows} className={buttonClassName('secondary', 'md')}>Scarica per Windows</a>
        </div>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">Mac con chip Apple, Windows 10 o 11</p>
      </div>
      <p className="flex flex-wrap items-center gap-x-1 text-sm text-slate-600 dark:text-slate-400">
        Hai già un account?
        <Button type="button" variant="link" onClick={onSwitch}>
          Accedi
        </Button>
      </p>
    </div>
  );
}
