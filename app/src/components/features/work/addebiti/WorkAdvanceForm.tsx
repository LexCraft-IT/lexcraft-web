import { useState, type FormEvent } from 'react';
import { workService } from '../../../../services/workService';
import { cn } from '../../../../lib/utils';
import { FormButtons, MUTED, WorkInput, WriteError } from '../WorkRegisterParts';
import { parseEuros } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';
import { useWorkRead } from '../WorkRegisterRead';

/**
 * «Registra un acconto» (core spec 2026-12-13 §4, C5): what the client pays, and whether he withholds. It makes the
 * advance's parcella, whose fee is the one that gives that net with the firm's percentages; it is completed (recipient,
 * reason, the invoice's number and day) and issued like any other, then its collection is registered on it. The final
 * document of the practice deducts it, so that general expenses, CPA and VAT are not asked twice.
 */
export function WorkAdvanceForm({ practice, onClose }: { practice: string; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [withholding, setWithholding] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const { busy, error, run } = useAddebitiWrite();
  // In the flat-rate regime there is no withholding (l. 190/2014 art. 1 co. 67): the box is not offered.
  const org = useWorkRead(() => workService.org(), 'org');
  const flat = org.data?.taxRegime === 'flat_rate';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents <= 0) {
      setInvalid('Scrivi quanto paga il cliente, per esempio 500,00.');
      return;
    }
    setInvalid(null);
    const made = await run(
      () => workService.createFeeDocument({ practice, kind: 'invoice', advance: true, advanceNetCents: cents, withholding: !flat && withholding, reason: 'Acconto' }),
      'Non riesco a preparare la parcella d’acconto. Riprova.',
    );
    if (made) onClose();
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label="Registra un acconto">
      <WorkInput label="Quanto paga il cliente, in euro" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={invalid ?? undefined} />
      {!flat && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={withholding} onChange={(e) => setWithholding(e.target.checked)} />
          Il cliente trattiene la ritenuta d’acconto (è sostituto d’imposta)
        </label>
      )}
      <p className={cn('text-xs', MUTED)}>
        Per un professionista l’acconto si fattura quando è pagato (art. 6, co. 3, d.P.R. 633/1972): nasce la parcella d’acconto, con compenso, spese
        generali, CPA e IVA calcolati perché il netto sia questo. Completala, emettila e registra l’incasso; la parcella finale la dedurrà.
      </p>
      <WriteError message={error} />
      <FormButtons busy={busy} saveLabel="Prepara la parcella d’acconto" onCancel={onClose} />
    </form>
  );
}
