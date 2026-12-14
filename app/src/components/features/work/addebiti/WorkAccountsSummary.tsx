import type { WorkAccounts } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { MUTED } from '../WorkRegisterParts';
import { BADGE, BADGE_TONE } from '../workStyles';
import { hoursText, money } from './addebitiFormat';

/** The totals, each named as the core defines it (spec §6): Tempi, Spese, Da fatturare, Fatturato, Incassato, Da incassare. */
export function WorkAccountsSummary({ accounts, label }: { accounts: WorkAccounts; label: string }) {
  const cells: Array<[string, string]> = [
    ['Lavoro (ore e compensi)', money(accounts.timeCents)],
    ['Spese', money(accounts.expensesCents)],
    ['Da fatturare', money(accounts.toBillCents)],
    ['Fatturato', money(accounts.issuedCents)],
    ['Incassato', money(accounts.collectedCents)],
    ['Da incassare', money(accounts.outstandingCents)],
  ];
  return (
    <div className="grid gap-1" role="group" aria-label={label}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
        {cells.map(([name, value]) => (
          <div key={name}>
            <dt className={cn('text-xs', MUTED)}>{name}</dt>
            <dd className="text-base font-semibold tabular-nums text-ink-900 dark:text-ink-50">{value}</dd>
          </div>
        ))}
      </dl>
      {accounts.unratedMinutes > 0 && (
        <p className={cn(BADGE, BADGE_TONE.warn, 'text-sm')}>
          {hoursText(accounts.unratedMinutes)} da fatturare non hanno una tariffa: per ora valgono zero. Scrivi la tariffa sulla pratica o sul membro.
        </p>
      )}
    </div>
  );
}
