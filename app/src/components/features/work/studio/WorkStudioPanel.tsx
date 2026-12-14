import { useState } from 'react';
import { WorkConflictError, workService } from '../../../../services/workService';
import { Button } from '../../../ui/Button';
import { useWorkRead } from '../WorkRegisterRead';
import { SubHeading } from '../WorkSettingsKit';
import { StudioGroups } from './StudioGroups';
import { StudioMembers } from './StudioMembers';
import { StudioAccounts } from './StudioAccounts';
import { StudioOrg } from './StudioOrg';

/**
 * Impostazioni → Work → «Studio e persone»: the firm's name, its members and its groups (`workService.org`, `members`,
 * `groups`). Mounted by `WorkSettingsSection`, which already draws the heading's tab. Data only: nothing here grants or
 * refuses anything to anybody (G-667).
 */
export function WorkStudioPanel() {
  // Only the core's `members_pending` means «not prepared yet»; any other refusal is an ordinary failure with «Riprova».
  const [notReady, setNotReady] = useState<Record<string, boolean>>({});
  const watch = <T,>(name: string, read: () => Promise<T>) => () => read().then(
    (data) => { setNotReady((n) => (n[name] ? { ...n, [name]: false } : n)); return data; },
    (error: unknown) => {
      if (error instanceof WorkConflictError && error.code === 'members_pending') setNotReady((n) => ({ ...n, [name]: true }));
      throw error;
    },
  );
  const org = useWorkRead(watch('org', () => workService.org()), 'studio-org');
  const members = useWorkRead(watch('members', () => workService.members()), 'studio-members');
  const groups = useWorkRead(watch('groups', () => workService.groups()), 'studio-groups');
  const pending = Object.values(notReady).some(Boolean);

  const failed = org.failed || members.failed || groups.failed;

  return (
    <div className="grid gap-6">
      <SubHeading id="work-settings-sub" hint="Il nome dello studio, chi ci lavora e i gruppi.">Studio e persone</SubHeading>
      {pending ? (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
          I dati dello studio non sono ancora pronti su questo computer: le persone si potranno indicare appena Work li avrà preparati.
        </p>
      ) : failed ? (
        <div role="alert" className="grid justify-items-start gap-2 text-sm text-red-700 dark:text-red-300">
          <p>Non sono riuscito a leggere i dati dello studio.</p>
          <Button variant="secondary" size="lg" onClick={() => { org.retry(); members.retry(); groups.retry(); }}>Riprova</Button>
        </div>
      ) : !org.data || !members.data || !groups.data ? (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Leggo i dati dello studio…</p>
      ) : (
        <>
          <StudioOrg org={org.data} />
          <StudioAccounts org={org.data} />
          <StudioMembers org={org.data} members={members.data} />
          <StudioGroups groups={groups.data} members={members.data} />
        </>
      )}
    </div>
  );
}
