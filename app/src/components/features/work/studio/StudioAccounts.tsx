import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { BillingMode, OrganisationAccountsInput, TaxRegime, WorkOrganisation } from '../../../../types/work';
import { Live, SubHeading } from '../WorkSettingsKit';
import { useStudioWrite } from './useStudioWrite';

type Bp = 'generalExpensesBp' | 'cpaBp' | 'vatBp' | 'withholdingBp';

/** The percentages a document starts from, each with where its default comes from (core spec 2026-12-13 §3.1). */
const PERCENTAGES: Array<{ key: Bp; label: string; source: string }> = [
  { key: 'generalExpensesBp', label: 'Spese generali', source: 'art. 2, co. 2, D.M. 55/2014: «di regola» il 15%' },
  { key: 'cpaBp', label: 'CPA', source: 'art. 11 l. 576/1980, 4% per il regolamento della Cassa Forense' },
  { key: 'vatBp', label: 'IVA', source: 'art. 16 d.P.R. 633/1972: 22%' },
  { key: 'withholdingBp', label: 'Ritenuta d’acconto', source: 'art. 25 d.P.R. 600/1973: 20%' },
];

/** A percentage in basis points as a field shows it: «15», «22,5». */
const bpText = (bp: number) => String(bp / 100).replace('.', ',');
/** What a field says as basis points; null when it is not a percentage from 0 to 100 with at most two decimals. */
function bpOf(text: string): number | null {
  // Every «%» and space goes; one decimal comma becomes a point (two would fail the pattern below).
  const clean = text.replace(/[%\s]/g, '').replace(/,/g, '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return null;
  const bp = Math.round(Number(clean) * 100);
  return bp <= 10000 ? bp : null;
}

/**
 * «Contabilità dello studio» (`PATCH /org`, core spec 2026-12-13 §2.4, §3.1): the tax regime, the percentages a
 * document starts from (a document may change its own), how a practice is billed by default, and whether hours are
 * recorded. A document already issued keeps what it was issued with. Keyed by the version: a fresh read starts it again.
 */
export function StudioAccounts({ org }: { org: WorkOrganisation }) {
  const [saved, setSaved] = useState(false);
  // Held here: a refusal is still said once the form starts again on the version read again.
  const write = useStudioWrite();
  return <AccountsForm key={org.version} org={org} saved={saved} setSaved={setSaved} write={write} />;
}

function AccountsForm({ org, saved, setSaved, write }: { org: WorkOrganisation; saved: boolean; setSaved: (saved: boolean) => void; write: ReturnType<typeof useStudioWrite> }) {
  const [regime, setRegime] = useState<TaxRegime>(org.taxRegime);
  const [billing, setBilling] = useState<BillingMode>(org.billingMode);
  const [hours, setHours] = useState(org.timeTracking);
  const [texts, setTexts] = useState<Record<Bp, string>>(() => Object.fromEntries(PERCENTAGES.map((p) => [p.key, bpText(org[p.key])])) as Record<Bp, string>);
  const values = Object.fromEntries(PERCENTAGES.map((p) => [p.key, bpOf(texts[p.key])])) as Record<Bp, number | null>;
  // A field the regime switches off (VAT and withholding in the flat-rate regime) neither blocks nor is sent.
  const off = (key: Bp) => regime === 'flat_rate' && (key === 'vatBp' || key === 'withholdingBp');
  const invalid = PERCENTAGES.some((p) => !off(p.key) && values[p.key] === null);
  const patch: OrganisationAccountsInput = {};
  if (regime !== org.taxRegime) patch.taxRegime = regime;
  if (billing !== org.billingMode) patch.billingMode = billing;
  if (hours !== org.timeTracking) patch.timeTracking = hours;
  for (const p of PERCENTAGES) if (!off(p.key) && values[p.key] !== null && values[p.key] !== org[p.key]) patch[p.key] = values[p.key] as number;
  const changed = Object.keys(patch).length > 0;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (invalid || !changed) return;
    setSaved(false);
    const result = await write.run(() => workService.updateOrgAccounts({ ...patch, version: org.version }), 'Le impostazioni non sono state salvate.');
    setSaved(result.ok);
  }

  return (
    <section className="grid gap-3" aria-labelledby="studio-accounts-h">
      <SubHeading id="studio-accounts-h" hint="Da dove partono le righe di ogni proforma e parcella. Un documento può cambiare le sue; uno emesso tiene quelle con cui è stato emesso.">
        Contabilità dello studio
      </SubHeading>
      <form onSubmit={save} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select size="lg" label="Regime fiscale" value={regime} onChange={(e) => setRegime(e.target.value as TaxRegime)}>
            <option value="ordinary">Ordinario: IVA e ritenuta</option>
            <option value="flat_rate">Forfettario: senza IVA né ritenuta (l. 190/2014)</option>
          </Select>
          <Select size="lg" label="Come si fattura di solito" value={billing} onChange={(e) => setBilling(e.target.value as BillingMode)}>
            <option value="hourly">A ore</option>
            <option value="flat">A forfait per la pratica</option>
            <option value="per_act">Per atto o per fase</option>
          </Select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {PERCENTAGES.map((p) => (
            <Input
              key={p.key}
              label={`${p.label} (%)`}
              inputMode="decimal"
              value={texts[p.key]}
              disabled={off(p.key)}
              error={!off(p.key) && values[p.key] === null ? 'Una percentuale da 0 a 100, per esempio 15 o 22,5.' : undefined}
              helperText={p.source}
              onChange={(e) => { setTexts({ ...texts, [p.key]: e.target.value }); setSaved(false); }}
            />
          ))}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={hours} onChange={(e) => { setHours(e.target.checked); setSaved(false); }} />
          Registro le ore (spento: niente «Registra un tempo»; le ore già scritte restano)
        </label>
        <div>
          <Button type="submit" size="lg" disabled={!changed || invalid} loading={write.busy}>Salva le impostazioni</Button>
        </div>
      </form>
      <Live error={write.error} note={saved ? { kind: 'ok', text: 'Impostazioni salvate.' } : null} />
    </section>
  );
}
