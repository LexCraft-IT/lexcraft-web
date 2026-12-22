import { useRef, useState } from 'react';
import { CircleCheck, CircleDashed, Pencil, Play, Plus, ShieldCheck } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { WorkConflictError, workService } from '../../../services/workService';
import { memberName, type CreateRuleInput, type WorkRule } from '../../../types/work';
import { WorkCode } from './WorkCode';
import { WorkRuleForm } from './WorkRuleForm';
import { DIRECTION_LABEL, POLICY_LABEL, ruleCount } from './WorkRuleLogic';
import { WorkRulePreview, WorkRuleValidate } from './WorkRulePreview';
import { useLoad, useWrite } from './WorkSettingsHooks';
import { Live, LoadState, SubHeading } from './WorkSettingsKit';
import { BADGE, BADGE_TONE } from './workStyles';

/** Who validated a rule: a member, or the catalogue's own mark. */
const validator = (rule: WorkRule): string | null => memberName(rule.validatedBy) ?? rule.validatedByText ?? null;

/** Where a rule comes from, in the core's words for the workbook: an imported one is never passed off as the catalogue's. */
const ORIGIN_LABEL: Record<string, string> = { firm: 'Dello studio', lexcraft: 'Catalogo', example: 'Esempio di studio', imported: 'Importata' };

type Dialog = { kind: 'new' } | { kind: 'edit' | 'preview' | 'validate'; rule: WorkRule };

/** «Regole dei termini»: the catalogue and the firm's rules. A validated rule may be edited (the server unvalidates it). */
export function WorkRulesPanel() {
  const { data, error, reload } = useLoad(() => workService.listRules());
  const { note, busy, run } = useWrite();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = (d: Dialog, e: React.MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget;
    setDialog(d);
  };
  const close = () => {
    setDialog(null);
    setTimeout(() => opener.current?.focus(), 0);
  };

  return (
    <section className="grid gap-3" aria-labelledby="work-settings-sub">
      <SubHeading id="work-settings-sub">Regole dei termini</SubHeading>
      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={(e) => open({ kind: 'new' }, e)}>Nuova regola</Button>
      </div>
      <LoadState data={data} error={error} reload={reload} what="le regole" />
      <Live note={note} error={null} />
      {data && data.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Nessuna regola. Creane una con «Nuova regola».</p>}
      <ul className="grid gap-0">
        {data?.map((rule) => (
          <li key={rule.code} className="grid gap-1 border-b border-slate-200 py-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <WorkCode code={rule.code} />
              <span className={`${BADGE} ${BADGE_TONE.info}`}>{ORIGIN_LABEL[rule.origin ?? ''] ?? 'Catalogo'}</span>
              {rule.validated ? (
                <span className={`${BADGE} ${BADGE_TONE.info}`}>
                  <CircleCheck size={12} aria-hidden />
                  Convalidata{validator(rule) ? ` da ${validator(rule)}` : ''}{rule.validatedAt ? ` il ${formatDateForDisplay(rule.validatedAt.slice(0, 10))}` : ''}
                </span>
              ) : (
                <span className={`${BADGE} ${BADGE_TONE.warn}`}>
                  <CircleDashed size={12} aria-hidden />
                  Non convalidata
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-ink-900 dark:text-ink-50">{rule.description}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Si conta dal giorno di origine · {ruleCount(rule)} · {DIRECTION_LABEL[rule.direction]} · Sospensione feriale: {rule.summerSuspension ? 'sì' : 'no'} ·
              Festivo: {POLICY_LABEL[rule.holidayPolicy].toLowerCase()} · Sabato come festivo: {rule.saturdayIsHoliday ? 'sì' : 'no'}
              {rule.reference ? ` · ${rule.reference}` : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="lg" icon={<Play size={14} aria-hidden />} onClick={(e) => open({ kind: 'preview', rule }, e)} aria-label={`Prova la regola ${rule.code}`}>Prova la regola</Button>
              <Button variant="secondary" size="lg" icon={<Pencil size={14} aria-hidden />} onClick={(e) => open({ kind: 'edit', rule }, e)} aria-label={`Modifica la regola ${rule.code}`}>Modifica</Button>
              {!rule.validated && (
                <Button variant="secondary" size="lg" icon={<ShieldCheck size={14} aria-hidden />} onClick={(e) => open({ kind: 'validate', rule }, e)} aria-label={`Convalida la regola ${rule.code}`}>Convalida</Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {dialog?.kind === 'new' && (
        <WorkRuleForm rule={null} busy={busy} note={note} onClose={close}
          onCreate={(input: CreateRuleInput) => run(() => workService.createRule(input), 'Regola creata. Non è convalidata: convalidala dopo averla verificata sulla norma.')}
          onUpdate={async () => false} />
      )}
      {dialog?.kind === 'edit' && (
        <WorkRuleForm rule={data?.find((r) => r.code === dialog.rule.code) ?? dialog.rule} busy={busy} note={note} onClose={close} onCreate={async () => false}
          onUpdate={(code, patch, version) => run(() => workService.updateRule(code, { ...patch, version }), 'Regola salvata.')} />
      )}
      {dialog?.kind === 'preview' && <WorkRulePreview rule={dialog.rule} onClose={close} />}
      {dialog?.kind === 'validate' && (
        <WorkRuleValidate rule={dialog.rule} busy={busy} note={note} onClose={close}
          onValidate={(rule, by) => run(async () => {
            try {
              return await workService.validateRule(rule.code, { version: rule.version, ...(by ? { validatedByMemberId: by } : {}) });
            } catch (e) {
              // The rule is no longer the one that was read: back to the list, where the fresh one and the reason are.
              if (e instanceof WorkConflictError && e.stale) close();
              throw e;
            }
          }, 'Regola convalidata.')} />
      )}
    </section>
  );
}
