import type { WorkPracticeCard } from '../../../../types/work';
import { workService } from '../../../../services/workService';
import { ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { WorkAccountsSummary } from '../addebiti/WorkAccountsSummary';
import { WorkAddebitiSection } from '../addebiti';
import { WorkTempoSection } from '../tempo';
import { WorkPracticeRate } from './WorkPracticeRate';
import { WorkQuotesSection } from './WorkQuotesSection';

/**
 * The practice's tab «Contabilità» (T169, spec 2026-12-13-work-contabilita-design.md §1.2), where «Tempo e spese» and
 * «Addebiti e incassi» were two: the practice's figures once, its rate with the way to write it, the hours and
 * expenses, then the proforma, the parcelle and the collections, then the quotes («Preventivi», T199).
 */
export function WorkContabilitaSection({ card }: { card: WorkPracticeCard }) {
  const { practice } = card;
  const accounts = useWorkRead(() => workService.practiceAccounts(practice.code), `accounts-${practice.code}`);
  return (
    <div className="grid gap-6">
      <section aria-label="Conti della pratica" className="grid gap-2">
        {accounts.failed && <ReadError what="i conti della pratica" onRetry={accounts.retry} />}
        {!accounts.data && !accounts.failed && <ReadSkeleton rows={2} />}
        {accounts.data && (
          <>
            <WorkAccountsSummary accounts={accounts.data.accounts} label="Conti della pratica" />
            <WorkPracticeRate practice={practice.code} version={practice.version} accounts={accounts.data} />
          </>
        )}
      </section>
      <WorkTempoSection practice={practice.code} />
      <WorkAddebitiSection practice={practice.code} />
      <WorkQuotesSection practice={practice.code} />
    </div>
  );
}
